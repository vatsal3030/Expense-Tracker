import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest, evictUserAuthCache } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { z } from 'zod';
import prisma from '../lib/prisma';
import supabaseAdmin from '../lib/supabase';
import appCache, { bumpUserVersionAsync } from '../lib/cache';
import { checkAndSetVersionETag } from '../lib/httpCache';
import { isValidIanaTimeZone } from '../lib/validators';

export const userRouter = Router();

// All user routes require authentication
userRouter.use(authenticate);

// GET /api/users/profile — Get current user's full profile (Cached + ETag)
userRouter.get('/profile', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    if (await checkAndSetVersionETag(req, res, userId, 'profile')) return;

    const cacheKey = `user:profile:${userId}`;
    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        _count: {
          select: {
            groupMembers: true,
            expensesPaid: true,
            friendsInitiated: { where: { status: 'ACCEPTED' } },
            friendsReceived: { where: { status: 'ACCEPTED' } },
          },
        },
      },
    });

    if (!user) {
      res.status(404).json({ success: false, error: 'User not found.' });
      return;
    }

    const ADMIN_EMAILS = (process.env.ADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);

    const isAdmin = Boolean(user.email && ADMIN_EMAILS.includes(user.email.toLowerCase()));

    const profilePayload = {
      ...user,
      isAdmin,
      totalFriends: user._count.friendsInitiated + user._count.friendsReceived,
      totalGroups: user._count.groupMembers,
      totalExpenses: user._count.expensesPaid,
    };

    appCache.set(cacheKey, profilePayload, 60000);

    res.json({
      success: true,
      data: profilePayload,
    });
  } catch (error: any) {
    console.error('Get profile error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch profile.' });
  }
});

const RESERVED_USERNAMES = new Set([
  'admin', 'administrator', 'root', 'support', 'help', 'fairshare',
  'api', 'auth', 'system', 'null', 'undefined', 'mod', 'staff',
  'official', 'team', 'security', 'billing', 'terms', 'privacy',
  'settings', 'dashboard', 'expenses', 'groups', 'friends', 'reports', 'notifications'
]);

// GET /api/users/check-username?username=xyz — Check username format & availability
userRouter.get('/check-username', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const raw = (req.query.username as string)?.trim().toLowerCase();

    if (!raw) {
      res.status(400).json({ success: false, error: 'Username query parameter is required.' });
      return;
    }

    if (raw.length < 3 || raw.length > 30) {
      res.json({
        success: true,
        data: {
          available: false,
          isCurrent: false,
          message: 'Username must be between 3 and 30 characters.',
        },
      });
      return;
    }

    if (!/^[a-zA-Z0-9_]+$/.test(raw)) {
      res.json({
        success: true,
        data: {
          available: false,
          isCurrent: false,
          message: 'Username can only contain letters, numbers, and underscores.',
        },
      });
      return;
    }

    if (RESERVED_USERNAMES.has(raw)) {
      res.json({
        success: true,
        data: {
          available: false,
          isCurrent: false,
          message: 'This username is reserved by the platform.',
        },
      });
      return;
    }

    // Check if the current user already has this username
    const currentUser = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { username: true },
    });

    if (currentUser?.username?.toLowerCase() === raw) {
      res.json({
        success: true,
        data: {
          available: true,
          isCurrent: true,
          message: 'This is your current username.',
        },
      });
      return;
    }

    // Check if another user has this username
    const existing = await prisma.user.findFirst({
      where: {
        username: { equals: raw, mode: 'insensitive' },
        id: { not: req.user!.id },
      },
    });

    if (existing) {
      res.json({
        success: true,
        data: {
          available: false,
          isCurrent: false,
          message: 'Username is already taken by another user.',
        },
      });
      return;
    }

    res.json({
      success: true,
      data: {
        available: true,
        isCurrent: false,
        message: 'Username is available!',
      },
    });
  } catch (error: any) {
    console.error('Check username error:', error);
    res.status(500).json({ success: false, error: 'Failed to verify username.' });
  }
});

// PUT /api/users/profile — Update user profile
const avatarSchema = z
  .string()
  .trim()
  .max(512)
  .refine(
    (val) => /^https?:\/\/.+/i.test(val) || /^preset:[a-z0-9-]{2,40}$/i.test(val),
    'Avatar must be an http(s) URL or cartoon preset ID'
  )
  .nullable()
  .optional();

const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  username: z.string().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores').optional(),
  phone: z.string().max(20).nullable().optional(),
  defaultCurrency: z.string().length(3).optional(),
  timezone: z.string().trim().refine(isValidIanaTimeZone, 'Invalid IANA timezone').optional(),
  avatarUrl: avatarSchema,
  preferences: z
    .record(z.string(), z.any())
    .refine((val) => JSON.stringify(val).length <= 16384, 'Preferences payload exceeds 16KB limit')
    .optional(),
});

userRouter.put(
  '/profile',
  validate({ body: updateProfileSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user!.id;
      const { preferences, ...profileFields } = req.body;
      const dataToUpdate: any = { ...profileFields };

      if (dataToUpdate.username) {
        const normalized = dataToUpdate.username.trim().toLowerCase();
        if (RESERVED_USERNAMES.has(normalized)) {
          res.status(400).json({ success: false, error: 'This username is reserved.' });
          return;
        }

        const existing = await prisma.user.findFirst({
          where: {
            username: { equals: normalized, mode: 'insensitive' },
            id: { not: userId },
          },
        });

        if (existing) {
          res.status(409).json({ success: false, error: 'Username is already taken.' });
          return;
        }

        dataToUpdate.username = normalized;
      }

      const updated = await prisma.user.update({
        where: { id: userId },
        data: dataToUpdate,
      });

      let savedPreferences = preferences ?? null;
      if (preferences && updated.supabaseId) {
        try {
          const { data: existingAuth } = await supabaseAdmin.auth.admin.getUserById(updated.supabaseId);
          const existingMeta = (existingAuth?.user?.user_metadata as Record<string, any>) || {};
          const mergedPrefs = {
            ...(existingMeta.owino_preferences || {}),
            ...preferences,
          };
          await supabaseAdmin.auth.admin.updateUserById(updated.supabaseId, {
            user_metadata: {
              ...existingMeta,
              owino_preferences: mergedPrefs,
            },
          });
          savedPreferences = mergedPrefs;
        } catch {
          // Non-fatal fallback if auth metadata store is unreachable
        }
      }

      evictUserAuthCache(updated.supabaseId);
      await appCache.delAsync(
        `user:profile:${userId}`,
        `auth:me:${userId}`,
        `user:onboarding:${userId}`
      );
      await bumpUserVersionAsync(userId);

      res.json({
        success: true,
        data: { ...updated, preferences: savedPreferences },
        message: 'Profile updated successfully.',
      });
    } catch (error: any) {
      console.error('Update profile error:', error);
      res.status(500).json({ success: false, error: 'Failed to update profile.' });
    }
  }
);

// GET /api/users/onboarding — Retrieve DPDP consent & first-time onboarding survey status
userRouter.get('/onboarding', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const cacheKey = `user:onboarding:${userId}`;
    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const [dbUser, financialProfile] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { id: true, supabaseId: true, defaultCurrency: true, createdAt: true },
      }),
      prisma.userFinancialProfile.findUnique({ where: { userId } }),
    ]);

    let authMetadata: Record<string, any> = {};
    if (dbUser?.supabaseId) {
      try {
        const { data } = await supabaseAdmin.auth.admin.getUserById(dbUser.supabaseId);
        authMetadata = (data?.user?.user_metadata as Record<string, any>) || {};
      } catch {
        // Resilient fallback if Supabase admin call times out
      }
    }

    const dpdpConsent = authMetadata.dpdp_consent || null;
    const survey = authMetadata.owino_onboarding || null;

    const payload = {
      dpdpConsentAgreed: Boolean(dpdpConsent?.agreed),
      dpdpConsent,
      onboardingCompleted: Boolean(survey?.completed || survey?.skipped),
      onboardingSkipped: Boolean(survey?.skipped),
      survey: survey || null,
      hasFinancialProfile: Boolean(financialProfile),
      defaultCurrency: dbUser?.defaultCurrency || 'INR',
    };

    appCache.set(cacheKey, payload, 120000);
    res.json({ success: true, data: payload });
  } catch (error: any) {
    console.error('Get onboarding status error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch onboarding status.' });
  }
});

// POST /api/users/consent — Record statutory DPDP Act 2023 consent artifact
const consentSchema = z.object({
  agreed: z.literal(true),
  version: z.string().trim().max(32).default('2026.2'),
  provider: z.string().trim().max(32).default('email'),
  essentialLedger: z.boolean().default(true),
  analyticsInsights: z.boolean().default(true),
  upiDeepLinks: z.boolean().default(true),
});

userRouter.post(
  '/consent',
  validate({ body: consentSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user!.id;
      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { supabaseId: true },
      });

      const consentRecord = {
        ...req.body,
        agreedAt: new Date().toISOString(),
        act: 'DPDP_ACT_2023_IN',
      };

      if (dbUser?.supabaseId) {
        const { data: existingAuth } = await supabaseAdmin.auth.admin.getUserById(dbUser.supabaseId);
        const existingMeta = (existingAuth?.user?.user_metadata as Record<string, any>) || {};
        await supabaseAdmin.auth.admin.updateUserById(dbUser.supabaseId, {
          user_metadata: {
            ...existingMeta,
            dpdp_consent: consentRecord,
          },
        });
      }

      await appCache.delAsync(`user:onboarding:${userId}`, `user:profile:${userId}`, `auth:me:${userId}`);
      await bumpUserVersionAsync(userId);
      res.json({ success: true, data: consentRecord });
    } catch (error: any) {
      console.error('Record DPDP consent error:', error);
      res.status(500).json({ success: false, error: 'Failed to record consent.' });
    }
  }
);

// POST /api/users/onboarding — Save optional first-time survey & seed initial setup preferences
const onboardingSchema = z.object({
  completed: z.boolean().default(true),
  skipped: z.boolean().default(false),
  primaryUseCase: z.enum(['ROOMMATES', 'TRIPS', 'SOLO', 'COUPLES', 'TEAMS']).optional(),
  monthlyBudgetTarget: z.number().positive().max(100000000).optional(),
  savingsGoalRate: z.number().int().min(0).max(90).optional(),
  budgetTone: z.enum(['GENTLE', 'STRAIGHT', 'ROAST']).optional(),
  preferredSplitType: z.enum(['EQUAL', 'EXACT', 'PERCENTAGE', 'SHARES']).optional(),
  upiVpa: z.string().trim().max(120).optional(),
  defaultCurrency: z.string().trim().length(3).optional(),
});

userRouter.post(
  '/onboarding',
  validate({ body: onboardingSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user!.id;
      const {
        completed,
        skipped,
        primaryUseCase,
        monthlyBudgetTarget,
        savingsGoalRate,
        budgetTone,
        preferredSplitType,
        upiVpa,
        defaultCurrency,
      } = req.body;

      const onboardingRecord = {
        completed: Boolean(completed),
        skipped: Boolean(skipped),
        primaryUseCase: primaryUseCase || 'ROOMMATES',
        preferredSplitType: preferredSplitType || 'EQUAL',
        upiVpa: upiVpa?.trim() || null,
        updatedAt: new Date().toISOString(),
      };

      const dbUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { supabaseId: true, defaultCurrency: true },
      });

      const ops: Promise<any>[] = [];

      if (defaultCurrency && defaultCurrency !== dbUser?.defaultCurrency) {
        ops.push(
          prisma.user.update({
            where: { id: userId },
            data: { defaultCurrency },
          })
        );
      }

      if (monthlyBudgetTarget) {
        ops.push(
          prisma.userFinancialProfile.upsert({
            where: { userId },
            create: {
              userId,
              monthlyIncome: monthlyBudgetTarget,
              savingsGoalRate: savingsGoalRate ?? 20,
              budgetTone: budgetTone || 'GENTLE',
            },
            update: {
              monthlyIncome: monthlyBudgetTarget,
              ...(savingsGoalRate !== undefined ? { savingsGoalRate } : {}),
              ...(budgetTone ? { budgetTone } : {}),
            },
          })
        );
      }

      await Promise.all(ops);

      if (dbUser?.supabaseId) {
        try {
          const { data: existingAuth } = await supabaseAdmin.auth.admin.getUserById(dbUser.supabaseId);
          const existingMeta = (existingAuth?.user?.user_metadata as Record<string, any>) || {};
          await supabaseAdmin.auth.admin.updateUserById(dbUser.supabaseId, {
            user_metadata: {
              ...existingMeta,
              owino_onboarding: onboardingRecord,
            },
          });
        } catch {
          // Graceful fallback if auth metadata call fails
        }
      }

      evictUserAuthCache(dbUser?.supabaseId);
      await appCache.delAsync(
        `user:onboarding:${userId}`,
        `user:profile:${userId}`,
        `auth:me:${userId}`,
        `finance:profile:${userId}`
      );
      await bumpUserVersionAsync(userId);

      res.json({ success: true, data: onboardingRecord });
    } catch (error: any) {
      console.error('Save onboarding error:', error);
      res.status(500).json({ success: false, error: 'Failed to save onboarding preferences.' });
    }
  }
);

// GET /api/users/search?q=query — Search users by name, email, or phone
userRouter.get('/search', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const query = (req.query.q as string)?.trim();
    const currentUserId = req.user!.id;

    if (!query || query.length < 2) {
      res.status(400).json({ success: false, error: 'Search query must be at least 2 characters.' });
      return;
    }

    const cleanDigits = query.replace(/\D/g, '');

    const users = await prisma.user.findMany({
      where: {
        AND: [
          { id: { not: currentUserId } },
          {
            OR: [
              { email: { contains: query, mode: 'insensitive' } },
              { name: { contains: query, mode: 'insensitive' } },
              ...(cleanDigits.length >= 3 ? [{ phone: { contains: cleanDigits } }] : []),
            ],
          },
        ],
      },
      select: {
        id: true,
        email: true,
        name: true,
        avatarUrl: true,
        phone: true,
      },
      take: 12,
    });

    if (users.length === 0) {
      res.json({ success: true, data: [] });
      return;
    }

    const userIds = users.map((u) => u.id);
    const friendships = await prisma.friendship.findMany({
      where: {
        OR: [
          { userId: currentUserId, friendId: { in: userIds } },
          { userId: { in: userIds }, friendId: currentUserId },
        ],
      },
    });

    const enrichedUsers = users.map((u) => {
      const f = friendships.find(
        (rel) =>
          (rel.userId === currentUserId && rel.friendId === u.id) ||
          (rel.userId === u.id && rel.friendId === currentUserId)
      );

      let friendshipStatus: 'NONE' | 'FRIENDS' | 'REQUEST_SENT' | 'REQUEST_RECEIVED' = 'NONE';
      let friendshipId: string | null = null;

      if (f) {
        friendshipId = f.id;
        if (f.status === 'ACCEPTED') {
          friendshipStatus = 'FRIENDS';
        } else if (f.userId === currentUserId) {
          friendshipStatus = 'REQUEST_SENT';
        } else {
          friendshipStatus = 'REQUEST_RECEIVED';
        }
      }

      // Privacy protection: mask email for strangers unless searching exact email or already friends
      const isExactSearch = u.email.toLowerCase() === query.toLowerCase().trim();
      const isFriend = friendshipStatus === 'FRIENDS';
      const displayEmail = (isFriend || isExactSearch)
        ? u.email
        : u.email.replace(/^(.)(.*)(@.*)$/, (_, first, mid, rest) => `${first}${'*'.repeat(Math.min(mid.length, 5))}${rest}`);

      return {
        id: u.id,
        name: u.name,
        email: displayEmail,
        avatarUrl: u.avatarUrl,
        friendshipStatus,
        friendshipId,
      };
    });

    res.json({ success: true, data: enrichedUsers });
  } catch (error: any) {
    console.error('Search users error:', error);
    res.status(500).json({ success: false, error: 'Search failed.' });
  }
});

// GET /api/users/:id/public-profile — Get safe, non-confidential friend/user public profile
userRouter.get('/:id/public-profile', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const targetUserId = req.params.id as string;
    const currentUserId = req.user!.id;

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: {
        id: true,
        name: true,
        avatarUrl: true,
        createdAt: true,
        defaultCurrency: true,
      },
    });

    if (!targetUser) {
      res.status(404).json({ success: false, error: 'User not found.' });
      return;
    }

    // Check friendship status
    const friendship = await prisma.friendship.findFirst({
      where: {
        OR: [
          { userId: currentUserId, friendId: targetUserId },
          { userId: targetUserId, friendId: currentUserId },
        ],
      },
    });

    let friendshipStatus: 'NONE' | 'FRIENDS' | 'REQUEST_SENT' | 'REQUEST_RECEIVED' = 'NONE';
    let friendshipId: string | null = null;
    let friendsSince: Date | null = null;

    if (friendship) {
      friendshipId = friendship.id;
      if (friendship.status === 'ACCEPTED') {
        friendshipStatus = 'FRIENDS';
        friendsSince = friendship.updatedAt;
      } else if (friendship.userId === currentUserId) {
        friendshipStatus = 'REQUEST_SENT';
      } else {
        friendshipStatus = 'REQUEST_RECEIVED';
      }
    }

    // Find mutual groups where both users are active members
    const mutualGroups = await prisma.group.findMany({
      where: {
        AND: [
          { members: { some: { userId: currentUserId } } },
          { members: { some: { userId: targetUserId } } },
        ],
      },
      select: {
        id: true,
        name: true,
        imageUrl: true,
        type: true,
        _count: { select: { members: true } },
      },
    });

    // Compute net balance between current user and target user
    // 1. Target owes current user: shares where userId is target, expense.paidById is current user, unpaid
    const theyOweMe = await prisma.expenseShare.aggregate({
      where: {
        userId: targetUserId,
        isPaid: false,
        expense: {
          paidById: currentUserId,
          isDeleted: false,
        },
      },
      _sum: { amount: true },
    });

    // 2. Current user owes target: shares where userId is current user, expense.paidById is target, unpaid
    const iOweThem = await prisma.expenseShare.aggregate({
      where: {
        userId: currentUserId,
        isPaid: false,
        expense: {
          paidById: targetUserId,
          isDeleted: false,
        },
      },
      _sum: { amount: true },
    });

    const owedToMe = Number(theyOweMe._sum.amount || 0);
    const owedByMe = Number(iOweThem._sum.amount || 0);
    const netBalance = owedToMe - owedByMe;

    // FairScore Tier calculation based on their settlements count
    const settlementsCount = await prisma.settlement.count({
      where: {
        OR: [{ payerId: targetUserId }, { payeeId: targetUserId }],
        status: 'CONFIRMED',
      },
    });

    let fairScoreTier = 'Silver';
    if (settlementsCount >= 20) fairScoreTier = 'Diamond';
    else if (settlementsCount >= 10) fairScoreTier = 'Platinum';
    else if (settlementsCount >= 3) fairScoreTier = 'Gold';

    res.json({
      success: true,
      data: {
        id: targetUser.id,
        name: targetUser.name,
        avatarUrl: targetUser.avatarUrl,
        memberSince: targetUser.createdAt,
        defaultCurrency: targetUser.defaultCurrency || 'INR',
        friendshipStatus,
        friendshipId,
        friendsSince,
        mutualGroups: mutualGroups.map((g) => ({
          id: g.id,
          name: g.name,
          imageUrl: g.imageUrl,
          type: g.type,
          memberCount: g._count.members,
        })),
        netBalance,
        fairScoreTier,
      },
    });
  } catch (error: any) {
    console.error('Get public profile error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch public profile.' });
  }
});

// DELETE /api/users/me — DPDP Act 2023 Compliant Permanent Account Deletion
userRouter.delete('/me', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;

    // Check if user has unsettled debts
    const outstandingDebt = await prisma.expenseShare.aggregate({
      where: {
        userId,
        isPaid: false,
        expense: {
          isDeleted: false,
          paidById: { not: userId },
        },
      },
      _sum: { amount: true },
    });

    const debtAmount = Number(outstandingDebt._sum.amount || 0);
    if (debtAmount > 0.05) {
      res.status(400).json({
        success: false,
        error: `Cannot delete account while you owe ₹${debtAmount.toFixed(2)} to group members. Please settle all balances first.`,
      });
      return;
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { supabaseId: true },
    });

    // Cascade delete private records in transaction
    await prisma.$transaction(async (tx) => {
      await tx.userFinancialProfile.deleteMany({ where: { userId } });
      await tx.fixedBill.deleteMany({ where: { userId } });
      await tx.merchantRule.deleteMany({ where: { userId } });
      await tx.dailyPulseSnapshot.deleteMany({ where: { userId } });
      await tx.pushSubscription.deleteMany({ where: { userId } });
      await tx.budget.deleteMany({ where: { userId } });
      await tx.activity.deleteMany({ where: { userId } });
      await tx.notification.deleteMany({ where: { userId } });
      await tx.groupMember.deleteMany({ where: { userId } });
      await tx.friendship.deleteMany({
        where: {
          OR: [{ userId }, { friendId: userId }],
        },
      });
      await tx.user.delete({ where: { id: userId } });
    });

    // Delete Supabase Auth record if admin client is configured
    if (dbUser?.supabaseId) {
      try {
        await supabaseAdmin.auth.admin.deleteUser(dbUser.supabaseId);
      } catch (authErr) {
        console.warn('Supabase auth user deletion warning:', authErr);
      }
    }

    evictUserAuthCache(dbUser?.supabaseId);
    await appCache.delAsync(
      `user:profile:${userId}`,
      `auth:me:${userId}`,
      `user:onboarding:${userId}`,
      `finance:profile:${userId}`
    );
    await bumpUserVersionAsync(userId);

    res.json({
      success: true,
      message: 'Your account and personal financial records have been permanently erased in compliance with DPDP Act 2023.',
    });
  } catch (error: any) {
    console.error('Account deletion error:', error);
    res.status(500).json({ success: false, error: 'Failed to erase account.' });
  }
});

