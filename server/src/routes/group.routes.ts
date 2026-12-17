import { Router, Response } from 'express';
import { authenticate, optionalAuth, AuthenticatedRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { z } from 'zod';
import prisma from '../lib/prisma';
import bcrypt from 'bcryptjs';
import appCache, { bumpUserVersionAsync, getGroupVersionAsync, getUserVersionAsync } from '../lib/cache';
import { checkAndSetVersionETag } from '../lib/httpCache';
import { parseGroupMeta } from '../lib/groupMeta';
import { validateUuidParam } from '../lib/validators';
import { computeUserLedgerBalances } from '../lib/balances';

export { parseGroupMeta };

export const groupRouter = Router();
groupRouter.param('id', validateUuidParam('id'));

// Helper to provide comprehensive group rules & guidelines
function getGroupRules(type: string, isApprovalRequired: boolean, isPasswordProtected: boolean, currency: string): string[] {
  const rules = [
    'Fair & transparent ledger: all expenses and splits are recorded in real-time.',
    `All financial accounting is calculated in base currency (${currency}).`,
    'Settlements can be paid directly via UPI or logged in-app with instant balance reconciliation.',
  ];

  if (type === 'TRIP') {
    rules.unshift('Trip expenses are split equally among active travelers unless customized.');
    rules.push('Attach bills or keep original receipts for food, cabs, and accommodation.');
  } else if (type === 'HOME') {
    rules.unshift('Shared rent, utilities, and household supplies logged on a unified monthly ledger.');
    rules.push('Notify group members before committing to large unexpected shared purchases.');
  } else if (type === 'OFFICE' || type === 'PROJECT') {
    rules.unshift('Project and team outing expenses require clear descriptions and itemized receipts.');
  } else if (type === 'COUPLE') {
    rules.unshift('Shared partner finances with customizable split ratios.');
  }

  if (isApprovalRequired) {
    rules.push('Member admission requires approval by the group admin to maintain privacy.');
  }
  if (isPasswordProtected) {
    rules.push('A valid group passcode is required to complete joining.');
  }

  return rules;
}

// Robust helper to check member & admin permissions for group operations
async function getRequesterRole(groupId: string, reqUser: { id: string; email?: string; supabaseId?: string }): Promise<{ isMember: boolean; isAdmin: boolean; membership: any }> {
  const userIds = [reqUser.id, reqUser.supabaseId].filter(Boolean) as string[];
  const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  const isSysAdmin = Boolean(reqUser.email && ADMIN_EMAILS.length > 0 && ADMIN_EMAILS.includes(reqUser.email.toLowerCase()));

  const membership = await prisma.groupMember.findFirst({
    where: {
      groupId,
      OR: [
        { userId: { in: userIds } },
        ...(reqUser.email ? [{ user: { email: reqUser.email } }] : []),
        ...(reqUser.supabaseId ? [{ user: { supabaseId: reqUser.supabaseId } }] : []),
      ],
    },
    include: { user: true },
  });

  const isAdmin = isSysAdmin || membership?.role === 'ADMIN';
  return { isMember: Boolean(membership) || isSysAdmin, isAdmin, membership };
}

// GET /api/groups/public/:id — Public info for invite link preview (open to unauthenticated & authenticated users)
groupRouter.get('/public/:id', optionalAuth, async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, avatarUrl: true } },
          },
        },
        _count: {
          select: { expenses: true },
        },
      },
    });

    if (!group) {
      res.status(404).json({ success: false, error: 'Group not found.' });
      return;
    }

    const meta = parseGroupMeta(group.description);
    const admin = group.members.find((m) => m.role === 'ADMIN') || group.members[0];
    const isMember = req.user?.id ? group.members.some((m) => m.userId === req.user?.id) : false;

    // Detect mutual friends (Instagram-style) if viewer is authenticated
    const mutualFriends: { id: string; name: string; avatarUrl: string | null }[] = [];
    if (req.user?.id) {
      const friendships = await prisma.friendship.findMany({
        where: {
          status: 'ACCEPTED',
          OR: [{ userId: req.user.id }, { friendId: req.user.id }],
        },
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
          friend: { select: { id: true, name: true, avatarUrl: true } },
        },
      });

      const friendMap = new Map<string, { id: string; name: string; avatarUrl: string | null }>();
      for (const f of friendships) {
        const other = f.userId === req.user.id ? f.friend : f.user;
        if (other && other.id !== req.user.id) {
          friendMap.set(other.id, other);
        }
      }

      for (const m of group.members) {
        if (m.userId !== req.user.id && friendMap.has(m.userId)) {
          mutualFriends.push(friendMap.get(m.userId)!);
        }
      }
    }

    // Member preview list (up to 8 members)
    const membersPreview = group.members.slice(0, 8).map((m) => ({
      id: m.user.id,
      name: m.user.name,
      avatarUrl: m.user.avatarUrl,
      role: m.role,
      joinedAt: m.joinedAt,
    }));

    const rules = getGroupRules(group.type, meta.requireAdminApproval, meta.isPasswordProtected, group.currency);

    res.json({
      success: true,
      data: {
        id: group.id,
        name: group.name,
        description: meta.description || '',
        type: group.type,
        currency: group.currency,
        createdAt: group.createdAt,
        memberCount: group.members.length,
        expenseCount: group._count.expenses,
        admin: {
          name: admin?.user?.name || 'Group Admin',
          avatarUrl: admin?.user?.avatarUrl || null,
        },
        adminName: admin?.user?.name || 'Group Admin',
        isPasswordProtected: meta.isPasswordProtected,
        requireAdminApproval: meta.requireAdminApproval,
        isMember,
        mutualFriends,
        members: membersPreview,
        rules,
      },
    });
  } catch (error: any) {
    console.error('Public group info error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch group info.' });
  }
});

groupRouter.use(authenticate);

// Security and group configuration metadata helpers
async function encodeGroupMeta(
  description?: string | null,
  password?: string | null,
  requireAdminApproval?: boolean | null,
  onlyAdminInvite?: boolean | null,
  onlyAdminEdit?: boolean | null,
  simplifyDebts?: boolean | null,
  requireSettlementConfirmation?: boolean | null
): Promise<string | undefined> {
  const clean = (description || '').replace(/\s*<!--fs_meta:.*?-->\s*/g, '').trim();
  const hasSettings =
    password !== undefined ||
    requireAdminApproval !== undefined ||
    onlyAdminInvite !== undefined ||
    onlyAdminEdit !== undefined ||
    simplifyDebts !== undefined ||
    requireSettlementConfirmation !== undefined;

  if (!hasSettings && !password && !requireAdminApproval) return clean || undefined;

  const hashedPwd = password ? (password.startsWith('$2') ? password : await bcrypt.hash(password, 10)) : null;
  const meta: any = {
    pwd: hashedPwd,
    approval: Boolean(requireAdminApproval),
    onlyAdminInvite: Boolean(onlyAdminInvite),
    onlyAdminEdit: Boolean(onlyAdminEdit),
    simplifyDebts: simplifyDebts !== false,
    requireSettlementConfirmation: Boolean(requireSettlementConfirmation),
  };
  return `${clean}\n<!--fs_meta:${JSON.stringify(meta)}-->`;
}

// POST /api/groups — Create a new group
const createGroupSchema = z.object({
  name: z.string().trim().min(1, 'Group name is required').max(100, 'Group name cannot exceed 100 characters'),
  description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional(),
  type: z.enum(['HOME', 'TRIP', 'COUPLE', 'OFFICE', 'FRIENDS', 'FAMILY', 'PROJECT', 'OTHER']).optional(),
  currency: z.string().trim().length(3).default('INR'),
  memberIds: z.array(z.string().uuid()).optional(),
  password: z.string().max(50).optional(),
  requireAdminApproval: z.boolean().optional(),
});

groupRouter.post(
  '/',
  validate({ body: createGroupSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { name, description, type, currency, memberIds, password, requireAdminApproval } = req.body;
      const finalDescription = await encodeGroupMeta(description, password, requireAdminApproval);

      const group = await prisma.group.create({
        data: {
          name,
          description: finalDescription,
          type: type || 'OTHER',
          currency: currency || 'INR',
          members: {
            create: [
              { userId: req.user!.id, role: 'ADMIN' },
              ...(memberIds || []).map((id: string) => ({ userId: id, role: 'MEMBER' as const })),
            ],
          },
        },
        include: {
          members: { include: { user: { select: { id: true, name: true, email: true, avatarUrl: true, username: true } } } },
        },
      });

      // Create activity
      await prisma.activity.create({
        data: {
          userId: req.user!.id,
          groupId: group.id,
          type: 'GROUP_CREATED',
          message: `created group "${name}"`,
        },
      });

      await bumpUserVersionAsync([req.user!.id, ...(memberIds || [])]);

      const meta = parseGroupMeta(group.description);
      res.status(201).json({
        success: true,
        data: {
          ...group,
          description: meta.description,
          isPasswordProtected: meta.isPasswordProtected,
          requireAdminApproval: meta.requireAdminApproval,
        },
      });
    } catch (error: any) {
      console.error('Create group error:', error);
      res.status(500).json({ success: false, error: 'Failed to create group.' });
    }
  }
);

// In-flight groups request deduplication map to prevent connection pool exhaustion
const inFlightGroups = new Map<string, Promise<any>>();

// GET /api/groups — Get all groups for current user (with high-level financial stance)
groupRouter.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    if (await checkAndSetVersionETag(req, res, userId, 'groups-list')) return;
    const ver = await getUserVersionAsync(userId);
    const cacheKey = `groups:list:${userId}:v${ver}`;
    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    if (inFlightGroups.has(userId)) {
      const data = await inFlightGroups.get(userId);
      res.json({ success: true, data });
      return;
    }

    const computePromise = (async () => {
      const userIds = [req.user!.id, req.user!.supabaseId].filter(Boolean) as string[];
      const groups = await prisma.group.findMany({
        where: {
          members: { some: { userId: { in: userIds } } },
          isActive: true,
        },
        include: {
          members: {
            include: {
              user: { select: { id: true, name: true, email: true, avatarUrl: true, username: true } },
            },
          },
          _count: { select: { expenses: true } },
        },
        orderBy: { updatedAt: 'desc' },
      });

      const groupIds = groups.map((g) => g.id);

      if (groupIds.length === 0) {
        return [];
      }

      // Parallel resilient execution of all group aggregates in a single batch
      const [groupTotals, userPaidTotals, userShares, settlements] = await Promise.all([
        prisma.expense.groupBy({
          by: ['groupId'],
          where: {
            groupId: { in: groupIds },
            isDeleted: false,
          },
          _sum: { amount: true },
        }),
        prisma.expense.groupBy({
          by: ['groupId'],
          where: {
            groupId: { in: groupIds },
            paidById: { in: userIds },
            isDeleted: false,
          },
          _sum: { amount: true },
        }),
        prisma.expenseShare.findMany({
          where: {
            userId: { in: userIds },
            expense: {
              groupId: { in: groupIds },
              isDeleted: false,
            },
          },
          select: {
            amount: true,
            expense: { select: { groupId: true } },
          },
        }),
        prisma.settlement.findMany({
          where: {
            groupId: { in: groupIds },
            status: 'CONFIRMED',
            OR: [
              { payerId: { in: userIds } },
              { payeeId: { in: userIds } },
            ],
          },
          select: {
            groupId: true,
            amount: true,
            payerId: true,
            payeeId: true,
          },
        }),
      ]);

      const totalSpentMap: Record<string, number> = {};
      for (const item of groupTotals) {
        if (item.groupId) {
          totalSpentMap[item.groupId] = Number(item._sum.amount || 0);
        }
      }

      const userPaidMap: Record<string, number> = {};
      for (const item of userPaidTotals) {
        if (item.groupId) {
          userPaidMap[item.groupId] = Number(item._sum.amount || 0);
        }
      }

      const userShareMap: Record<string, number> = {};
      for (const s of userShares) {
        if (s.expense?.groupId) {
          userShareMap[s.expense.groupId] = (userShareMap[s.expense.groupId] || 0) + Number(s.amount);
        }
      }

      const settlementDeltaMap: Record<string, number> = {};
      for (const st of settlements) {
        if (!st.groupId) continue;
        const amt = Number(st.amount);
        const isPayer = userIds.includes(st.payerId);
        const isPayee = userIds.includes(st.payeeId);
        if (isPayer) settlementDeltaMap[st.groupId] = (settlementDeltaMap[st.groupId] || 0) + amt;
        if (isPayee) settlementDeltaMap[st.groupId] = (settlementDeltaMap[st.groupId] || 0) - amt;
      }

      const mapped = groups.map((g) => {
        const meta = parseGroupMeta(g.description);
        const totalSpent = Math.round((totalSpentMap[g.id] || 0) * 100) / 100;
        const userPaid = userPaidMap[g.id] || 0;
        const userShare = userShareMap[g.id] || 0;
        const stDelta = settlementDeltaMap[g.id] || 0;
        const userNetBalance = Math.round((userPaid - userShare + stDelta) * 100) / 100;

        return {
          ...g,
          totalSpent,
          userNetBalance,
          expensesCount: g._count.expenses,
          description: meta.description,
          isPasswordProtected: meta.isPasswordProtected,
          requireAdminApproval: meta.requireAdminApproval,
        };
      });

      return mapped;
    })();

    inFlightGroups.set(userId, computePromise);

    let mapped;
    try {
      mapped = await computePromise;
    } finally {
      inFlightGroups.delete(userId);
    }

    appCache.set(cacheKey, mapped, 30000);
    res.json({ success: true, data: mapped });
  } catch (error: any) {
    console.error('Get groups error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch groups.' });
  }
});

// GET /api/groups/:id/expenses — Paginated expenses for a group
groupRouter.get('/:id/expenses', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { isMember } = await getRequesterRole(id, req.user!);
    if (!isMember) {
      res.status(403).json({ success: false, error: 'Not a member of this group.' });
      return;
    }

    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limitQuery = req.query.limit as string;
    const isAll = limitQuery === 'all';
    const limit = isAll ? 5000 : Math.min(250, Math.max(1, parseInt(limitQuery) || 50));
    const skip = isAll ? 0 : (page - 1) * limit;

    const [expenses, total] = await Promise.all([
      prisma.expense.findMany({
        where: { groupId: id, isDeleted: false },
        include: {
          paidBy: { select: { id: true, name: true, avatarUrl: true, username: true, supabaseId: true } },
          shares: { include: { user: { select: { id: true, name: true, avatarUrl: true, username: true, supabaseId: true } } } },
        },
        orderBy: { date: 'desc' },
        skip,
        take: limit,
      }),
      prisma.expense.count({
        where: { groupId: id, isDeleted: false },
      }),
    ]);

    res.json({
      success: true,
      data: {
        expenses,
        total,
        page,
        limit,
        totalPages: Math.ceil(total / (isAll ? total || 1 : limit)),
        hasMore: skip + expenses.length < total,
      },
    });
  } catch (error: any) {
    console.error('Get group expenses error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch group expenses.' });
  }
});

// GET /api/groups/:id — Get group details
groupRouter.get('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limitQuery = req.query.limit as string;
    const isAll = limitQuery === 'all';
    const limit = isAll ? 5000 : Math.min(250, Math.max(1, parseInt(limitQuery) || 50));
    const skip = isAll ? 0 : (page - 1) * limit;

    const gVer = await getGroupVersionAsync(id);
    const cacheKey = `group:${id}:${req.user!.id}:p${page}:l${limitQuery || 50}:gv${gVer}`;
    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const userIds = [req.user!.id, req.user!.supabaseId].filter(Boolean) as string[];

    const [group, totalExpensesCount] = await Promise.all([
      prisma.group.findFirst({
        where: {
          id,
          members: {
            some: {
              OR: [
                { userId: { in: userIds } },
                ...(req.user!.email ? [{ user: { email: req.user!.email } }] : []),
                ...(req.user!.supabaseId ? [{ user: { supabaseId: req.user!.supabaseId } }] : []),
              ],
            },
          },
        },
        include: {
          members: {
            include: {
              user: { select: { id: true, name: true, email: true, avatarUrl: true, username: true, supabaseId: true } },
            },
          },
          expenses: {
            where: { isDeleted: false },
            include: {
              paidBy: { select: { id: true, name: true, avatarUrl: true, username: true, supabaseId: true } },
              shares: { include: { user: { select: { id: true, name: true, avatarUrl: true, username: true, supabaseId: true } } } },
            },
            orderBy: { date: 'desc' },
            skip,
            take: limit,
          },
        },
      }),
      prisma.expense.count({
        where: { groupId: id, isDeleted: false },
      }),
    ]);

    if (!group) {
      res.status(404).json({ success: false, error: 'Group not found.' });
      return;
    }

    const meta = parseGroupMeta(group.description);
    const data = {
      ...group,
      totalExpensesCount,
      page,
      limit,
      hasMore: skip + (group.expenses?.length || 0) < totalExpensesCount,
      description: meta.description,
      isPasswordProtected: meta.isPasswordProtected,
      requireAdminApproval: meta.requireAdminApproval,
      onlyAdminInvite: meta.onlyAdminInvite,
      onlyAdminEdit: meta.onlyAdminEdit,
      simplifyDebts: meta.simplifyDebts,
      requireSettlementConfirmation: meta.requireSettlementConfirmation,
    };

    appCache.set(cacheKey, data, 20000);
    res.json({
      success: true,
      data,
    });
  } catch (error: any) {
    console.error('Get group error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch group details.' });
  }
});

// PUT /api/groups/:id — Update group details & configuration (Admin only)
const updateGroupSchema = z.object({
  name: z.string().trim().min(1, 'Group name cannot be empty').max(100, 'Group name cannot exceed 100 characters').optional(),
  description: z.string().trim().max(500, 'Description cannot exceed 500 characters').optional(),
  type: z.enum(['HOME', 'TRIP', 'COUPLE', 'OFFICE', 'FRIENDS', 'FAMILY', 'PROJECT', 'OTHER']).optional(),
  currency: z.string().trim().length(3).optional(),
  password: z.string().max(50).nullable().optional(),
  requireAdminApproval: z.boolean().optional(),
  onlyAdminInvite: z.boolean().optional(),
  onlyAdminEdit: z.boolean().optional(),
  simplifyDebts: z.boolean().optional(),
  requireSettlementConfirmation: z.boolean().optional(),
});

groupRouter.put(
  '/:id',
  validate({ body: updateGroupSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const { isMember, isAdmin } = await getRequesterRole(id, req.user!);

      if (!isMember) {
        res.status(404).json({ success: false, error: 'Group not found or you are not a member.' });
        return;
      }

      if (!isAdmin) {
        res.status(403).json({ success: false, error: 'Only group administrators can modify group settings.' });
        return;
      }

      const existingGroup = await prisma.group.findUnique({ where: { id } });
      if (!existingGroup) {
        res.status(404).json({ success: false, error: 'Group not found.' });
        return;
      }

      const existingMeta = parseGroupMeta(existingGroup.description);
      const newDesc = req.body.description !== undefined ? req.body.description : existingMeta.description;
      const newApproval = req.body.requireAdminApproval !== undefined ? req.body.requireAdminApproval : existingMeta.requireAdminApproval;
      const newOnlyAdminInvite = req.body.onlyAdminInvite !== undefined ? req.body.onlyAdminInvite : existingMeta.onlyAdminInvite;
      const newOnlyAdminEdit = req.body.onlyAdminEdit !== undefined ? req.body.onlyAdminEdit : existingMeta.onlyAdminEdit;
      const newSimplifyDebts = req.body.simplifyDebts !== undefined ? req.body.simplifyDebts : existingMeta.simplifyDebts;
      const newRequireSettlementConfirmation = req.body.requireSettlementConfirmation !== undefined ? req.body.requireSettlementConfirmation : existingMeta.requireSettlementConfirmation;

      let pwdToEncode: string | null = null;
      if (req.body.password === null || req.body.password === '') {
        pwdToEncode = null;
      } else if (req.body.password) {
        pwdToEncode = req.body.password;
      } else if (existingMeta.isPasswordProtected && existingMeta.password) {
        pwdToEncode = existingMeta.password;
      }

      const finalDescription = await encodeGroupMeta(
        newDesc,
        pwdToEncode,
        newApproval,
        newOnlyAdminInvite,
        newOnlyAdminEdit,
        newSimplifyDebts,
        newRequireSettlementConfirmation
      );

      const updateData: any = {};
      if (req.body.name) updateData.name = req.body.name.trim();
      if (finalDescription !== undefined) updateData.description = finalDescription;
      if (req.body.type) updateData.type = req.body.type;
      if (req.body.currency) updateData.currency = req.body.currency.trim().toUpperCase();

      const updated = await prisma.group.update({
        where: { id },
        data: updateData,
        include: {
          members: {
            include: {
              user: { select: { id: true, name: true, email: true, avatarUrl: true } },
            },
          },
        },
      });

      await prisma.activity.create({
        data: {
          userId: req.user!.id,
          groupId: id,
          type: 'GROUP_CREATED',
          message: `updated group settings and preferences`,
        },
      });

      await bumpUserVersionAsync(
        updated.members ? updated.members.map((m: any) => m.userId) : [req.user!.id],
        id
      );

      const meta = parseGroupMeta(updated.description);
      res.json({
        success: true,
        data: {
          ...updated,
          description: meta.description,
          isPasswordProtected: meta.isPasswordProtected,
          requireAdminApproval: meta.requireAdminApproval,
          onlyAdminInvite: meta.onlyAdminInvite,
          onlyAdminEdit: meta.onlyAdminEdit,
          simplifyDebts: meta.simplifyDebts,
          requireSettlementConfirmation: meta.requireSettlementConfirmation,
        },
      });
    } catch (error: any) {
      console.error('Update group error:', error);
      res.status(500).json({ success: false, error: 'Failed to update group.' });
    }
  }
);

// DELETE /api/groups/:id — Soft-delete / archive group (Admin only)
groupRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { isMember, isAdmin } = await getRequesterRole(id, req.user!);

    if (!isMember) {
      res.status(404).json({ success: false, error: 'Group not found or you are not a member.' });
      return;
    }

    if (!isAdmin) {
      res.status(403).json({ success: false, error: 'Only group administrators can delete or archive this group.' });
      return;
    }

    await prisma.group.update({
      where: { id },
      data: { isActive: false },
    });

    await prisma.activity.create({
      data: {
        userId: req.user!.id,
        groupId: id,
        type: 'GROUP_MEMBER_REMOVED',
        message: `deleted/archived group`,
      },
    });

    await bumpUserVersionAsync([req.user!.id], id);

    res.json({ success: true, message: 'Group deleted successfully.' });
  } catch (error: any) {
    console.error('Delete group error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete group.' });
  }
});

// POST /api/groups/:id/leave — Member leaves group (safeguards sole admin)
groupRouter.post('/:id/leave', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userIds = [req.user!.id, req.user!.supabaseId].filter(Boolean);

    const membership = await prisma.groupMember.findFirst({
      where: { groupId: id, userId: { in: userIds } },
    });

    if (!membership) {
      res.status(404).json({ success: false, error: 'You are not a member of this group.' });
      return;
    }

    // Check if user is the sole remaining admin in a multi-member group
    if (membership.role === 'ADMIN') {
      const [adminCount, totalMembers] = await Promise.all([
        prisma.groupMember.count({ where: { groupId: id, role: 'ADMIN' } }),
        prisma.groupMember.count({ where: { groupId: id } }),
      ]);

      if (adminCount <= 1 && totalMembers > 1) {
        res.status(400).json({
          success: false,
          error: 'You are the only admin in this group. Please make another member Admin before leaving.',
        });
        return;
      }

      // If user is the only member left in the group, archive the group on leave
      if (totalMembers <= 1) {
        await prisma.group.update({
          where: { id },
          data: { isActive: false },
        });
      }
    }

    await prisma.groupMember.delete({
      where: { id: membership.id },
    });

    await prisma.activity.create({
      data: {
        userId: req.user!.id,
        groupId: id,
        type: 'GROUP_MEMBER_REMOVED',
        message: 'left the group',
      },
    });

    await bumpUserVersionAsync([req.user!.id], id);

    res.json({ success: true, message: 'You have left the group successfully.' });
  } catch (error: any) {
    console.error('Leave group error:', error);
    res.status(500).json({ success: false, error: 'Failed to leave group.' });
  }
});

// GET /api/groups/:id/export — Export group transaction history & ledger
groupRouter.get('/:id/export', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userIds = [req.user!.id, req.user!.supabaseId].filter(Boolean);

    const membership = await prisma.groupMember.findFirst({
      where: { groupId: id, userId: { in: userIds } },
    });

    if (!membership) {
      res.status(403).json({ success: false, error: 'Not a member of this group.' });
      return;
    }

    const [group, expenses, settlements] = await Promise.all([
      prisma.group.findUnique({
        where: { id },
        include: {
          members: { include: { user: { select: { id: true, name: true, email: true } } } },
        },
      }),
      prisma.expense.findMany({
        where: { groupId: id, isDeleted: false },
        include: {
          paidBy: { select: { id: true, name: true } },
          shares: { include: { user: { select: { id: true, name: true } } } },
        },
        orderBy: { date: 'asc' },
      }),
      prisma.settlement.findMany({
        where: { groupId: id, status: 'CONFIRMED' },
        include: {
          payer: { select: { id: true, name: true } },
          payee: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    if (!group) {
      res.status(404).json({ success: false, error: 'Group not found.' });
      return;
    }

    res.json({
      success: true,
      data: {
        group: {
          id: group.id,
          name: group.name,
          currency: group.currency,
          memberCount: group.members.length,
          members: group.members.map((m) => ({ id: m.user.id, name: m.user.name, email: m.user.email, role: m.role })),
        },
        expenses: expenses.map((e) => ({
          id: e.id,
          description: e.description,
          amount: Number(e.amount),
          date: e.date,
          category: e.category,
          paidBy: e.paidBy.name,
          splitType: e.splitType,
          shares: e.shares.map((s) => ({ user: s.user.name, amount: Number(s.amount) })),
        })),
        settlements: settlements.map((s) => ({
          id: s.id,
          amount: Number(s.amount),
          payer: s.payer.name,
          payee: s.payee.name,
          date: s.createdAt,
        })),
      },
    });
  } catch (error: any) {
    console.error('Export group error:', error);
    res.status(500).json({ success: false, error: 'Failed to export group data.' });
  }
});

// GET /api/groups/:id/invite — Generate shareable group invite link
groupRouter.get('/:id/invite', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userIds = [req.user!.id, req.user!.supabaseId].filter(Boolean);
    const group = await prisma.group.findFirst({
      where: {
        id,
        members: { some: { userId: { in: userIds } } },
      },
    });

    if (!group) {
      res.status(404).json({ success: false, error: 'Group not found.' });
      return;
    }

    const meta = parseGroupMeta(group.description);
    if (meta.onlyAdminInvite) {
      const membership = await prisma.groupMember.findFirst({
        where: { groupId: id, userId: { in: userIds } },
      });
      if (membership?.role !== 'ADMIN') {
        res.status(403).json({
          success: false,
          error: 'Only group administrators can view or share the invite link for this group.',
        });
        return;
      }
    }

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';
    const inviteUrl = `${clientUrl}/groups/join/${id}`;

    res.json({
      success: true,
      data: {
        inviteUrl,
        code: id.slice(0, 8).toUpperCase(),
        isPasswordProtected: meta.isPasswordProtected,
        requireAdminApproval: meta.requireAdminApproval,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: 'Failed to generate invite link.' });
  }
});

const joinGroupSchema = z.object({
  passcode: z.string().trim().max(50, 'Passcode cannot exceed 50 characters').optional(),
});

// POST /api/groups/:id/join — Join group via invite link (checks password and admin approval)
groupRouter.post(
  '/:id/join',
  validate({ body: joinGroupSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const userId = req.user!.id;
      const { passcode } = req.body || {};

    const group = await prisma.group.findUnique({
      where: { id },
      include: {
        members: { include: { user: { select: { id: true, name: true } } } },
      },
    });

    if (!group || !group.isActive) {
      res.status(404).json({ success: false, error: 'Group not found or invite expired.' });
      return;
    }

    // Check if already a member
    const existing = group.members.find((m) => m.userId === userId);
    if (existing) {
      res.json({ success: true, message: 'You are already a member of this group.', data: { status: 'ALREADY_MEMBER', groupId: id } });
      return;
    }

    const meta = parseGroupMeta(group.description);

    // Verify passcode if protected (bcrypt comparison)
    if (meta.isPasswordProtected && meta.password) {
      if (!passcode || !(await bcrypt.compare(passcode.trim(), meta.password))) {
        res.status(403).json({ success: false, error: 'Invalid group password. Please enter the correct passcode.' });
        return;
      }
    }

    // If admin approval is required, send request notification instead of immediate join
    if (meta.requireAdminApproval) {
      const adminMember = group.members.find((m) => m.role === 'ADMIN');
      const requester = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });

      if (adminMember) {
        await prisma.notification.create({
          data: {
            userId: adminMember.userId,
            type: 'GROUP_INVITE',
            title: 'Group Join Request',
            message: `${requester?.name || 'A user'} requested to join "${group.name}".`,
            data: { groupId: id, requesterId: userId, url: `/groups/${id}?tab=members` },
          },
        });
      }

      res.json({
        success: true,
        data: {
          status: 'PENDING_APPROVAL',
          message: 'Join request sent! An admin must approve before you can enter.',
        },
      });
      return;
    }

    // Direct join
    const member = await prisma.groupMember.create({
      data: { groupId: id, userId, role: 'MEMBER' },
      include: { user: { select: { id: true, name: true, email: true, avatarUrl: true, username: true } } },
    });

    await prisma.activity.create({
      data: {
        userId,
        groupId: id,
        type: 'GROUP_MEMBER_ADDED',
        message: `joined the group via invite link`,
      },
    });

    await bumpUserVersionAsync([userId], id);

    res.json({
      success: true,
      data: {
        status: 'JOINED',
        message: 'Successfully joined the group!',
        member,
      },
    });
  } catch (error: any) {
    console.error('Join group error:', error);
    res.status(500).json({ success: false, error: 'Failed to join group.' });
  }
});

// POST /api/groups/:id/members — Add member to group (by userId, email, or phone)
const addMemberSchema = z.object({
  userId: z.string().uuid('Invalid user ID').optional(),
  email: z.string().email('Invalid email address').optional(),
  phone: z.string().min(5, 'Invalid phone number').optional(),
}).refine((data) => data.userId || data.email || data.phone, {
  message: 'Please provide userId, email, or phone number',
});

groupRouter.post(
  '/:id/members',
  validate({ body: addMemberSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const { userId, email, phone } = req.body;

      // Verify requester is group member
      const { isMember, isAdmin, membership } = await getRequesterRole(id, req.user!);

      if (!isMember) {
        res.status(403).json({ success: false, error: 'You are not a member of this group.' });
        return;
      }

      // Check group policy: onlyAdminInvite
      const groupRecord = await prisma.group.findUnique({
        where: { id },
        select: { name: true, description: true },
      });
      if (groupRecord) {
        const meta = parseGroupMeta(groupRecord.description);
        if (meta.onlyAdminInvite && !isAdmin) {
          res.status(403).json({
            success: false,
            error: 'Only group administrators are authorized to invite or add members to this group.',
          });
          return;
        }
      }

      let targetUserId = userId;

      if (!targetUserId && email) {
        let u = await prisma.user.findFirst({
          where: { email: { equals: email.trim(), mode: 'insensitive' } },
        });
        if (!u) {
          u = await prisma.user.create({
            data: {
              email: email.trim().toLowerCase(),
              name: email.split('@')[0],
              isActive: false,
            },
          });
        }
        targetUserId = u.id;
      } else if (!targetUserId && phone) {
        let u = await prisma.user.findFirst({
          where: { phone: phone.trim() },
        });
        if (!u) {
          const cleanPhone = phone.trim().replace(/\D/g, '');
          u = await prisma.user.create({
            data: {
              email: `${cleanPhone}@invited.fairshare.local`,
              name: `Friend (${phone.trim()})`,
              phone: phone.trim(),
              isActive: false,
            },
          });
        }
        targetUserId = u.id;
      }

      // Check if already a member
      const existingMember = await prisma.groupMember.findUnique({
        where: { groupId_userId: { groupId: id, userId: targetUserId } },
      });

      if (existingMember) {
        res.status(409).json({ success: false, error: 'User is already a member of this group.' });
        return;
      }

      const member = await prisma.groupMember.create({
        data: { groupId: id, userId: targetUserId, role: 'MEMBER' },
        include: { user: { select: { id: true, name: true, email: true, avatarUrl: true, username: true } } },
      });

      // Activity log
      await prisma.activity.create({
        data: {
          userId: req.user!.id,
          groupId: id,
          type: 'GROUP_MEMBER_ADDED',
          message: `added ${member.user.name} to the group`,
        },
      });

      // Notify added user
      await prisma.notification.create({
        data: {
          userId: targetUserId,
          type: 'GROUP_JOINED',
          title: 'Added to Group',
          message: `You were added to group "${groupRecord?.name || 'Group'}" by ${req.user!.email}.`,
          data: { groupId: id, url: `/groups/${id}` },
        },
      }).catch(() => {});

      await bumpUserVersionAsync([req.user!.id, targetUserId], id);

      res.status(201).json({ success: true, data: member });
    } catch (error: any) {
      console.error('Add member error:', error);
      res.status(500).json({ success: false, error: 'Failed to add member.' });
    }
  }
);

// DELETE /api/groups/:id/members/:userId — Remove member from group
groupRouter.delete('/:id/members/:userId', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const userId = req.params.userId as string;

    const { isMember, isAdmin, membership } = await getRequesterRole(id, req.user!);

    if (!isMember) {
      res.status(403).json({ success: false, error: 'Not a member of this group.' });
      return;
    }

    const isSelf = (membership && (membership.userId === userId || membership.user?.id === userId)) || req.user!.id === userId || req.user!.supabaseId === userId;
    if (!isSelf && !isAdmin) {
      res.status(403).json({ success: false, error: 'Only admins can remove other members.' });
      return;
    }

    // Prevent leaving or removing the sole admin of a multi-member group
    const groupMembers = await prisma.groupMember.findMany({
      where: { groupId: id },
      select: { userId: true, role: true, user: { select: { supabaseId: true } } },
    });
    const targetMember = groupMembers.find(
      (m) => m.userId === userId || m.user?.supabaseId === userId
    );
    if (targetMember && targetMember.role === 'ADMIN' && groupMembers.length > 1) {
      const adminCount = groupMembers.filter((m) => m.role === 'ADMIN').length;
      if (adminCount <= 1) {
        res.status(400).json({
          success: false,
          error: 'Promote another member to Admin before leaving or removing the sole admin.',
        });
        return;
      }
    }

    await prisma.groupMember.deleteMany({
      where: {
        groupId: id,
        OR: [
          { userId },
          { user: { id: userId } },
          { user: { supabaseId: userId } },
        ],
      },
    });

    await bumpUserVersionAsync([req.user!.id, userId], id);

    res.json({ success: true, message: 'Member removed successfully.' });
  } catch (error: any) {
    console.error('Remove member error:', error);
    res.status(500).json({ success: false, error: 'Failed to remove member.' });
  }
});

// PATCH /api/groups/:id/members/:userId/role — Update member role (WhatsApp-style multiple admins)
groupRouter.patch(
  '/:id/members/:userId/role',
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const targetUserId = req.params.userId as string;
      const { role } = req.body;

      if (!['ADMIN', 'MEMBER'].includes(role)) {
        res.status(400).json({ success: false, error: 'Invalid role. Must be ADMIN or MEMBER.' });
        return;
      }

      // Verify requester is group ADMIN
      const { isMember, isAdmin } = await getRequesterRole(id, req.user!);

      if (!isMember || !isAdmin) {
        res.status(403).json({ success: false, error: 'Only group admins can manage member roles.' });
        return;
      }

      const targetMembership = await prisma.groupMember.findFirst({
        where: {
          groupId: id,
          OR: [
            { userId: targetUserId },
            { user: { id: targetUserId } },
            { user: { supabaseId: targetUserId } },
            { id: targetUserId },
          ],
        },
        include: { user: { select: { id: true, name: true } } },
      });

      if (!targetMembership) {
        res.status(404).json({ success: false, error: 'Member not found in this group.' });
        return;
      }

      // If demoting an admin, ensure at least one other admin remains
      if (role === 'MEMBER' && targetMembership.role === 'ADMIN') {
        const adminCount = await prisma.groupMember.count({
          where: { groupId: id, role: 'ADMIN' },
        });
        if (adminCount <= 1) {
          res.status(400).json({
            success: false,
            error: 'Cannot demote the only remaining admin. Make another member admin first.',
          });
          return;
        }
      }

      const updated = await prisma.groupMember.update({
        where: { id: targetMembership.id },
        data: { role },
        include: { user: { select: { id: true, name: true, email: true, avatarUrl: true, username: true, supabaseId: true } } },
      });

      // Activity log
      await prisma.activity.create({
        data: {
          userId: req.user!.id,
          groupId: id,
          type: 'GROUP_MEMBER_ADDED',
          message: role === 'ADMIN'
            ? `made ${targetMembership.user.name} a group admin`
            : `dismissed ${targetMembership.user.name} as admin`,
        },
      });

      await bumpUserVersionAsync([req.user!.id, targetMembership.userId], id);
      res.json({ success: true, data: updated });
    } catch (error: any) {
      console.error('Update member role error:', error);
      res.status(500).json({ success: false, error: 'Failed to update member role.' });
    }
  }
);

// GET /api/groups/:id/balances — Get simplified balances for a group (cached & optimized)
groupRouter.get('/:id/balances', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;

    // Verify membership BEFORE reading shared group cache (prevents IDOR)
    const userIds = [req.user!.id, req.user!.supabaseId].filter(Boolean);
    const membership = await prisma.groupMember.findFirst({
      where: { groupId: id, userId: { in: userIds } },
    });

    if (!membership) {
      res.status(403).json({ success: false, error: 'Not a member of this group.' });
      return;
    }

    const gVer = await getGroupVersionAsync(id);
    const cacheKey = `group:${id}:balances:gv${gVer}`;
    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      const globalLedger = await computeUserLedgerBalances(req.user!.id);
      res.json({
        success: true,
        data: {
          ...cached,
          scope: 'GROUP',
          globalNetBalanceForUser: globalLedger.netBalance,
        },
      });
      return;
    }

    // Concurrently fetch aggregate database sums, members, group config, and requester's global net balance (sub-50ms)
    const [paidSums, shareSums, payerSettlementSums, payeeSettlementSums, members, groupRecord, globalLedger] = await Promise.all([
      prisma.expense.groupBy({
        by: ['paidById'],
        where: { groupId: id, isDeleted: false },
        _sum: { amount: true },
      }),
      prisma.expenseShare.groupBy({
        by: ['userId'],
        where: { expense: { groupId: id, isDeleted: false } },
        _sum: { amount: true },
      }),
      prisma.settlement.groupBy({
        by: ['payerId'],
        where: { groupId: id, status: 'CONFIRMED' },
        _sum: { amount: true },
      }),
      prisma.settlement.groupBy({
        by: ['payeeId'],
        where: { groupId: id, status: 'CONFIRMED' },
        _sum: { amount: true },
      }),
      prisma.groupMember.findMany({
        where: { groupId: id },
        include: { user: { select: { id: true, name: true, avatarUrl: true, username: true } } },
      }),
      prisma.group.findUnique({
        where: { id },
        select: { description: true },
      }),
      computeUserLedgerBalances(req.user!.id),
    ]);

    // Calculate net balances mathematically in O(M) time where M is members (typically 2-20)
    const balanceMap: Record<string, number> = {};

    for (const item of paidSums) {
      balanceMap[item.paidById] = (balanceMap[item.paidById] || 0) + Number(item._sum.amount || 0);
    }

    for (const item of shareSums) {
      balanceMap[item.userId] = (balanceMap[item.userId] || 0) - Number(item._sum.amount || 0);
    }

    for (const item of payerSettlementSums) {
      balanceMap[item.payerId] = (balanceMap[item.payerId] || 0) + Number(item._sum.amount || 0);
    }

    for (const item of payeeSettlementSums) {
      balanceMap[item.payeeId] = (balanceMap[item.payeeId] || 0) - Number(item._sum.amount || 0);
    }

    const balances = members.map((member) => ({
      user: member.user,
      balance: Math.round((balanceMap[member.userId] || 0) * 100) / 100,
    }));

    // Respect group's simplifyDebts toggle
    const meta = parseGroupMeta(groupRecord?.description);
    const simplifyDebtsEnabled = meta.simplifyDebts !== false;
    const simplifiedDebts = simplifyDebtsEnabled ? simplifyDebts(balances) : [];
    const sharedData = { balances, simplifiedDebts, simplifyDebtsEnabled, scope: 'GROUP' as const };

    appCache.set(cacheKey, sharedData, 20000);
    res.json({
      success: true,
      data: {
        ...sharedData,
        globalNetBalanceForUser: globalLedger.netBalance,
      },
    });
  } catch (error: any) {
    console.error('Get balances error:', error);
    res.status(500).json({ success: false, error: 'Failed to calculate balances.' });
  }
});

/**
 * Debt simplification algorithm — minimizes the number of transactions
 * needed to settle all debts within a group.
 */
function simplifyDebts(
  balances: Array<{ user: { id: string; name: string; avatarUrl: string | null }; balance: number }>
): Array<{ from: { id: string; name: string }; to: { id: string; name: string }; amount: number }> {
  const debts: Array<{ from: { id: string; name: string }; to: { id: string; name: string }; amount: number }> = [];

  // Separate into debtors (negative balance) and creditors (positive balance)
  const debtors = balances
    .filter((b) => b.balance < -0.01)
    .map((b) => ({ ...b.user, amount: Math.abs(b.balance) }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.balance > 0.01)
    .map((b) => ({ ...b.user, amount: b.balance }))
    .sort((a, b) => b.amount - a.amount);

  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.amount, creditor.amount);

    if (transferAmount > 0.01) {
      debts.push({
        from: { id: debtor.id, name: debtor.name },
        to: { id: creditor.id, name: creditor.name },
        amount: Math.round(transferAmount * 100) / 100,
      });
    }

    debtor.amount -= transferAmount;
    creditor.amount -= transferAmount;

    if (debtor.amount < 0.01) i++;
    if (creditor.amount < 0.01) j++;
  }

  return debts;
}
