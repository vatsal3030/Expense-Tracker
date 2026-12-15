import { Router, Response } from 'express';
import { randomUUID } from 'crypto';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { Prisma, ExpenseCategory, GroupType } from '@prisma/client';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { buildCsvDocument } from '../lib/exportFormatters';

export const exportRouter = Router();
exportRouter.use(authenticate);

// =============================================================================
// GET /api/export/group/:groupId — Export group expenses as CSV
// =============================================================================
exportRouter.get('/group/:groupId', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const groupId = req.params.groupId as string;

    // Verify membership
    const membership = await prisma.groupMember.findFirst({
      where: { groupId, userId: req.user!.id },
    });

    if (!membership) {
      res.status(403).json({ success: false, error: 'You are not a member of this group.' });
      return;
    }

    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        expenses: {
          where: { isDeleted: false },
          orderBy: { date: 'desc' },
          include: {
            paidBy: { select: { name: true, email: true } },
            shares: {
              include: {
                user: { select: { name: true, email: true } },
              },
            },
          },
        },
        members: {
          include: {
            user: { select: { name: true, email: true } },
          },
        },
      },
    });

    if (!group) {
      res.status(404).json({ success: false, error: 'Group not found.' });
      return;
    }

    // Generate RFC 4180 CSV with UTF-8 BOM & formula sanitization
    const headers = ['Date', 'Description', 'Category', 'Amount', 'Currency', 'Paid By', 'Split Type', 'Shares'];
    const rows = group.expenses.map((exp) => {
      const shares = exp.shares
        .map((s) => `${s.user.name}: INR ${Number(s.amount).toFixed(2)}`)
        .join(' | ');

      return [
        new Date(exp.date).toISOString().slice(0, 10),
        exp.description,
        exp.category,
        Number(exp.amount).toFixed(2),
        exp.currency,
        exp.paidBy.name,
        exp.splitType,
        shares,
      ];
    });

    const csvBuffer = buildCsvDocument(headers, rows);
    const safeFileName = (group.name.replace(/[^a-zA-Z0-9_-]/g, '_') || 'group').slice(0, 60);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}_expenses.csv"`);
    res.send(csvBuffer);
  } catch (error: any) {
    console.error('Export group error:', error);
    res.status(500).json({ success: false, error: 'Failed to export group expenses.' });
  }
});

// =============================================================================
// GET /api/export/personal — Export personal expenses as CSV
// =============================================================================
exportRouter.get('/personal', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { from, to } = req.query;

    const dateFilter: any = {};
    if (from) dateFilter.gte = new Date(from as string);
    if (to) {
      const toDate = new Date(to as string);
      toDate.setHours(23, 59, 59, 999);
      dateFilter.lte = toDate;
    }

    const expenses = await prisma.expense.findMany({
      where: {
        isDeleted: false,
        OR: [
          { paidById: req.user!.id },
          { shares: { some: { userId: req.user!.id, amount: { gt: 0 } } } },
        ],
        ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
      },
      orderBy: { date: 'desc' },
      include: {
        paidBy: { select: { name: true } },
        group: { select: { name: true } },
        shares: {
          include: { user: { select: { name: true } } },
        },
      },
    });

    const headers = ['Date', 'Description', 'Category', 'Total Bill', 'Currency', 'Paid By', 'Group', 'Your Outflow Share'];
    const rows = expenses.map((exp) => {
      const myShare = exp.shares.find((s) => s.userId === req.user!.id);
      const userShareAmount = myShare
        ? Number(myShare.amount)
        : (exp.paidById === req.user!.id ? Number(exp.amount) : 0);

      return [
        new Date(exp.date).toISOString().slice(0, 10),
        exp.description,
        exp.category,
        Number(exp.amount).toFixed(2),
        exp.currency,
        exp.paidBy.name,
        exp.group?.name || 'Personal',
        userShareAmount.toFixed(2),
      ];
    });

    const csvBuffer = buildCsvDocument(headers, rows);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="owino_ledger_${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(csvBuffer);
  } catch (error: any) {
    console.error('Export personal error:', error);
    res.status(500).json({ success: false, error: 'Failed to export expenses.' });
  }
});

// =============================================================================
// GET /api/export/report — Generate JSON report (for frontend PDF rendering)
// =============================================================================
exportRouter.get('/report', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { from, to, groupId } = req.query;

    const dateFilter: any = {};
    if (from) dateFilter.gte = new Date(from as string);
    if (to) {
      const toDate = new Date(to as string);
      toDate.setHours(23, 59, 59, 999);
      dateFilter.lte = toDate;
    }

    const whereClause: any = {
      isDeleted: false,
      ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
    };

    if (groupId) {
      const membership = await prisma.groupMember.findFirst({
        where: { groupId: String(groupId), userId: req.user!.id },
      });
      if (!membership) {
        res.status(403).json({ success: false, error: 'Access denied: You are not a member of this group.' });
        return;
      }
      whereClause.groupId = groupId as string;
    } else {
      whereClause.OR = [
        { paidById: req.user!.id },
        { shares: { some: { userId: req.user!.id, amount: { gt: 0 } } } },
      ];
    }

    const expenses = await prisma.expense.findMany({
      where: whereClause,
      orderBy: { date: 'desc' },
      include: {
        paidBy: { select: { name: true, email: true } },
        group: { select: { name: true } },
        shares: {
          include: { user: { select: { name: true, email: true } } },
        },
      },
    });

    const currentUserId = req.user!.id;
    const isPersonalScope = !groupId;

    // Only include bills where the user is directly involved (paid or has non-zero split share).
    // Reports are personal to the user and must not include third-party group expenses where user has ₹0 involvement.
    const activeExpenses = expenses.filter((exp) => {
      const myShare = exp.shares.find((s) => s.userId === currentUserId);
      const shareAmt = myShare ? Number(myShare.amount) : 0;
      return exp.paidById === currentUserId || shareAmt > 0;
    });

    // Category breakdown
    const categoryBreakdown: Record<string, number> = {};
    let totalAmount = 0;

    activeExpenses.forEach((exp) => {
      const myShare = exp.shares.find((s) => s.userId === currentUserId);
      const userShareAmount = myShare
        ? Number(myShare.amount)
        : (exp.paidById === currentUserId ? Number(exp.amount) : 0);

      // In personal scope, the user's outflow is their own share of the bill
      const amt = isPersonalScope ? userShareAmount : Number(exp.amount);
      totalAmount += amt;
      categoryBreakdown[exp.category] = (categoryBreakdown[exp.category] || 0) + amt;
    });

    // Monthly breakdown
    const monthlyBreakdown: Record<string, number> = {};
    activeExpenses.forEach((exp) => {
      const myShare = exp.shares.find((s) => s.userId === currentUserId);
      const userShareAmount = myShare
        ? Number(myShare.amount)
        : (exp.paidById === currentUserId ? Number(exp.amount) : 0);
      const amt = isPersonalScope ? userShareAmount : Number(exp.amount);
      const month = new Date(exp.date).toLocaleDateString('en-IN', { year: 'numeric', month: 'short' });
      monthlyBreakdown[month] = (monthlyBreakdown[month] || 0) + amt;
    });

    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { name: true, email: true },
    });

    res.json({
      success: true,
      data: {
        schemaVersion: 'owino.ledger.v1',
        scope: groupId ? 'group' : 'personal',
        reportDate: new Date().toISOString(),
        generatedBy: user,
        period: {
          from: from || activeExpenses[activeExpenses.length - 1]?.date || null,
          to: to || activeExpenses[0]?.date || null,
        },
        summary: {
          totalExpenses: activeExpenses.length,
          totalAmount,
          averagePerExpense: activeExpenses.length > 0 ? Math.round(totalAmount / activeExpenses.length) : 0,
          categoryBreakdown,
          monthlyBreakdown,
        },
        expenses: activeExpenses.map((exp) => {
          const myShare = exp.shares.find((s) => s.userId === currentUserId);
          const userShareAmount = myShare
            ? Number(myShare.amount)
            : (exp.paidById === currentUserId ? Number(exp.amount) : 0);
          const totalBill = Number(exp.amount);
          const isSplit = exp.shares.length > 1;

          return {
            id: exp.id,
            date: exp.date,
            description: exp.description,
            category: exp.category,
            // In personal report, the relevant outflow is the user's split share
            amount: isPersonalScope ? userShareAmount : totalBill,
            totalBill,
            userShare: userShareAmount,
            isSplit,
            splitCount: exp.shares.length,
            currency: exp.currency,
            paidBy: exp.paidBy?.name || 'Unknown',
            paidById: exp.paidById,
            isPaidByMe: exp.paidById === currentUserId,
            group: exp.group?.name || 'Personal',
            groupId: exp.groupId,
            shares: exp.shares.map((s) => ({
              userId: s.userId,
              name: s.user?.name || 'Unknown',
              amount: Number(s.amount),
            })),
          };
        }),
      },
    });
  } catch (error: any) {
    console.error('Generate report error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate report.' });
  }
});

// =============================================================================
// POST /api/export/import-splitwise — 1-Click Splitwise CSV Migration Engine
// =============================================================================
const importSplitwiseSchema = z.object({
  groupName: z.string().trim().min(1, 'Group name is required').max(100),
  groupType: z.enum(['HOME', 'TRIP', 'COUPLE', 'OFFICE', 'FRIENDS', 'FAMILY', 'PROJECT', 'OTHER']).optional(),
  currency: z.string().trim().min(3).max(3).optional(),
  overwriteDuplicate: z.boolean().optional(),
  membersMapping: z.array(
    z.object({
      columnName: z.string().trim().min(1).max(100),
      isCurrentUser: z.boolean(),
      existingUserId: z.string().uuid().optional(),
      guestEmail: z.string().email().max(150).optional(),
    })
  ).min(2, 'At least 2 members are required to split expenses.').max(50, 'Maximum 50 members supported per import.'),
  expenses: z.array(
    z.object({
      date: z.string().max(64).optional(),
      description: z.string().trim().max(150).default('Expense'),
      category: z.string().max(64).optional(),
      cost: z.number().finite().min(0).max(100000000),
      currency: z.string().trim().max(3).optional(),
      shares: z.record(z.string(), z.number().finite().min(-100000000).max(100000000)),
    })
  ).max(5000, 'Maximum 5,000 expenses per Splitwise import.'),
});

function mapSplitwiseCategory(cat?: string): ExpenseCategory {
  if (!cat) return 'GENERAL';
  const c = cat.toLowerCase();
  if (c.includes('food') || c.includes('dining') || c.includes('restaurant') || c.includes('drink') || c.includes('lunch') || c.includes('dinner')) return 'FOOD';
  if (c.includes('grocer') || c.includes('supermarket') || c.includes('market')) return 'GROCERIES';
  if (c.includes('transport') || c.includes('taxi') || c.includes('cab') || c.includes('uber') || c.includes('fuel') || c.includes('gas') || c.includes('flight') || c.includes('plane') || c.includes('bus') || c.includes('train')) return 'TRANSPORT';
  if (c.includes('entertain') || c.includes('movie') || c.includes('ticket') || c.includes('game') || c.includes('music')) return 'ENTERTAINMENT';
  if (c.includes('rent') || c.includes('housing') || c.includes('hotel') || c.includes('stay') || c.includes('airbnb')) return 'RENT';
  if (c.includes('utilit') || c.includes('electric') || c.includes('water') || c.includes('internet') || c.includes('wifi') || c.includes('phone') || c.includes('bill')) return 'UTILITIES';
  if (c.includes('shop') || c.includes('cloth') || c.includes('mall') || c.includes('electronic')) return 'SHOPPING';
  if (c.includes('health') || c.includes('medic') || c.includes('doctor') || c.includes('pharmacy')) return 'HEALTH';
  if (c.includes('subscript') || c.includes('netflix') || c.includes('spotify') || c.includes('cloud')) return 'SUBSCRIPTIONS';
  if (c.includes('gift')) return 'GIFTS';
  if (c.includes('travel') || c.includes('tour') || c.includes('trip')) return 'TRAVEL';
  return 'GENERAL';
}

exportRouter.post(
  '/import-splitwise',
  validate({ body: importSplitwiseSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { groupName, groupType, currency, membersMapping, expenses } = req.body;
      const currentUserId = req.user!.id;

      // 1. Validate that exactly one column is marked as the current logged-in user
      const currentUserMatches = membersMapping.filter((m: any) => m.isCurrentUser);
      if (currentUserMatches.length !== 1) {
        res.status(400).json({ success: false, error: 'Exactly one member must be designated as your account ("You").' });
        return;
      }

      // 2. Resolve members to FairShare User IDs (Pre-resolution outside long transaction)
      const columnNameToUserId: Record<string, string> = {};

      for (const member of membersMapping) {
        if (member.isCurrentUser) {
          columnNameToUserId[member.columnName] = currentUserId;
        } else if (member.existingUserId) {
          const existing = await prisma.user.findUnique({ where: { id: member.existingUserId } });
          if (existing) {
            columnNameToUserId[member.columnName] = existing.id;
          } else {
            throw new Error(`Specified user with ID ${member.existingUserId} not found.`);
          }
        } else {
          // Find or create guest placeholder user
          const guestEmail =
            member.guestEmail ||
            `guest_${member.columnName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}@fairshare.local`;

          let guestUser = await prisma.user.findFirst({
            where: {
              supabaseId: null,
              OR: [
                { email: guestEmail },
                { name: member.columnName.trim() },
              ],
            },
          });

          if (!guestUser) {
            guestUser = await prisma.user.create({
              data: {
                name: member.columnName.trim(),
                email: guestEmail,
                defaultCurrency: currency || 'INR',
                isActive: true,
              },
            });
          }

          columnNameToUserId[member.columnName] = guestUser.id;
        }
      }

      const uniqueUserIds = Array.from(new Set(Object.values(columnNameToUserId)));

      // 3. Prevent duplicate groups: check if an identical group already exists for this user
      const existingDuplicate = await prisma.group.findFirst({
        where: {
          name: groupName.trim(),
          isActive: true,
          members: { some: { userId: currentUserId } },
        },
        include: { _count: { select: { expenses: true } } },
      });

      // If an existing duplicate exists, only overwrite when explicitly requested by a group ADMIN
      if (existingDuplicate && req.body.overwriteDuplicate === true) {
        const requesterMembership = await prisma.groupMember.findFirst({
          where: { groupId: existingDuplicate.id, userId: currentUserId, role: 'ADMIN' },
          select: { id: true },
        });
        if (!requesterMembership) {
          res.status(403).json({
            success: false,
            error: 'Only an admin of the existing group can overwrite it.',
          });
          return;
        }
        await prisma.group.update({
          where: { id: existingDuplicate.id },
          data: { isActive: false },
        });
      }

      // Create Group and Group Members
      const group = await prisma.group.create({
        data: {
          name: groupName.trim(),
          type: (groupType as GroupType) || 'TRIP',
          currency: currency || 'INR',
          members: {
            create: uniqueUserIds.map((userId) => ({
              userId,
              role: userId === currentUserId ? 'ADMIN' : 'MEMBER',
            })),
          },
        },
      });

      let expensesCreated = 0;
      let settlementsCreated = 0;

      // 4. Separate and prepare expenses & settlements
      const settlementRows: any[] = [];
      const expenseRows: any[] = [];

      for (const row of expenses) {
        const cost = Number(row.cost) || 0;
        const desc = (row.description || '').trim();
        const isSettlement =
          /settle|payment|repay/i.test(desc) ||
          (row.category && row.category.toLowerCase() === 'payment');

        if (isSettlement && cost > 0) {
          settlementRows.push(row);
        } else if (cost > 0) {
          expenseRows.push(row);
        }
      }

      // High-speed bulk preparation for settlements
      const settlementsToCreate: any[] = [];
      for (const row of settlementRows) {
        const cost = Number(row.cost) || 0;
        const desc = (row.description || '').trim();
        let payerCol: string | null = null;
        let payeeCol: string | null = null;

        for (const [col, rawDelta] of Object.entries(row.shares)) {
          const delta = Number(rawDelta) || 0;
          if (delta > 0 && !payerCol) payerCol = col;
          if (delta < 0 && !payeeCol) payeeCol = col;
        }

        if (payerCol && payeeCol && columnNameToUserId[payerCol] && columnNameToUserId[payeeCol]) {
          settlementsToCreate.push({
            id: randomUUID(),
            groupId: group.id,
            payerId: columnNameToUserId[payerCol],
            payeeId: columnNameToUserId[payeeCol],
            amount: new Prisma.Decimal(cost),
            currency: row.currency || currency || 'INR',
            status: 'CONFIRMED',
            notes: desc || 'Imported Splitwise Settlement',
          });
        }
      }

      // Bulk insert settlements in chunks of 500
      const SETTLEMENT_CHUNK_SIZE = 500;
      for (let i = 0; i < settlementsToCreate.length; i += SETTLEMENT_CHUNK_SIZE) {
        const chunk = settlementsToCreate.slice(i, i + SETTLEMENT_CHUNK_SIZE);
        await prisma.settlement.createMany({ data: chunk });
      }
      settlementsCreated = settlementsToCreate.length;

      // High-speed bulk preparation for expenses and expense shares
      const expensesToCreate: any[] = [];
      const sharesToCreate: any[] = [];

      for (const row of expenseRows) {
        const cost = Number(row.cost) || 0;
        const desc = (row.description || '').trim();

        let maxDelta = -Infinity;
        let payerCol: string | null = null;

        for (const [col, rawDelta] of Object.entries(row.shares)) {
          const delta = Number(rawDelta) || 0;
          if (delta > maxDelta) {
            maxDelta = delta;
            payerCol = col;
          }
        }

        const paidById = payerCol && columnNameToUserId[payerCol]
          ? columnNameToUserId[payerCol]
          : currentUserId;

        const rawShares: Array<{ userId: string; amount: number }> = [];

        for (const [col, rawDelta] of Object.entries(row.shares)) {
          const delta = Number(rawDelta) || 0;
          const uId = columnNameToUserId[col];
          if (!uId) continue;

          let shareAmt = 0;
          if (col === payerCol) {
            shareAmt = Math.max(0, cost - maxDelta);
          } else {
            shareAmt = Math.abs(delta);
          }

          if (shareAmt > 0) {
            rawShares.push({ userId: uId, amount: shareAmt });
          }
        }

        let finalShares = rawShares;
        if (finalShares.length === 0) {
          const equalShare = Number((cost / uniqueUserIds.length).toFixed(2));
          finalShares = uniqueUserIds.map((uId) => ({ userId: uId, amount: equalShare }));
        }

        const totalSplitSum = finalShares.reduce((s, item) => s + item.amount, 0);
        const diff = Number((cost - totalSplitSum).toFixed(2));
        if (diff !== 0 && finalShares.length > 0) {
          finalShares[0].amount = Number((finalShares[0].amount + diff).toFixed(2));
        }

        const expDate = row.date ? new Date(row.date) : new Date();
        const expenseId = randomUUID();

        expensesToCreate.push({
          id: expenseId,
          groupId: group.id,
          paidById,
          createdById: currentUserId,
          description: desc || 'Imported Expense',
          amount: new Prisma.Decimal(cost),
          currency: row.currency || currency || 'INR',
          category: mapSplitwiseCategory(row.category),
          splitType: 'EXACT',
          date: isNaN(expDate.getTime()) ? new Date() : expDate,
          notes: 'Imported from Splitwise',
        });

        for (const s of finalShares) {
          sharesToCreate.push({
            id: randomUUID(),
            expenseId,
            userId: s.userId,
            amount: new Prisma.Decimal(s.amount),
          });
        }
      }

      // Bulk insert expenses in chunks of 500
      const EXPENSE_CHUNK_SIZE = 500;
      for (let i = 0; i < expensesToCreate.length; i += EXPENSE_CHUNK_SIZE) {
        const chunk = expensesToCreate.slice(i, i + EXPENSE_CHUNK_SIZE);
        await prisma.expense.createMany({ data: chunk });
      }
      expensesCreated = expensesToCreate.length;

      // Bulk insert expense shares in chunks of 1000
      const SHARE_CHUNK_SIZE = 1000;
      for (let i = 0; i < sharesToCreate.length; i += SHARE_CHUNK_SIZE) {
        const chunk = sharesToCreate.slice(i, i + SHARE_CHUNK_SIZE);
        await prisma.expenseShare.createMany({ data: chunk });
      }

      // Record Activity
      await prisma.activity.create({
        data: {
          userId: currentUserId,
          groupId: group.id,
          type: 'GROUP_CREATED',
          message: `created group "${group.name}" with ${expensesCreated} expenses and ${settlementsCreated} settlements imported from Splitwise`,
        },
      });

      const result = {
        groupId: group.id,
        groupName: group.name,
        expensesCreated,
        settlementsCreated,
        membersCount: uniqueUserIds.length,
      };

      res.status(201).json({
        success: true,
        message: `Successfully migrated "${result.groupName}" to FairShare!`,
        data: result,
      });
    } catch (error: any) {
      console.error('Import Splitwise error:', error);
      res.status(500).json({ success: false, error: 'Failed to import Splitwise data.' });
    }
  }
);
