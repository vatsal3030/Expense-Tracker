import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { Prisma } from '@prisma/client';
import appCache, { bumpUserVersionAsync, getUserVersionAsync } from '../lib/cache';
import { checkAndSetVersionETag, runAfterResponse } from '../lib/httpCache';
import { emitToUser, emitToGroup, emitToUsers } from '../lib/socket';
import { invalidateAndPrecomputeSimplifiedBalances } from './settlement.routes';
import { isValidUuid, sanitizeIdempotencyKey, validateUuidParam } from '../lib/validators';

export const expenseRouter = Router();
expenseRouter.use(authenticate);
expenseRouter.param('id', validateUuidParam('id'));

// POST /api/expenses — Create a new expense
const createExpenseSchema = z.object({
  groupId: z.string().nullish().transform((val) => (val && val.trim() !== '' ? val.trim() : null)).refine((val) => !val || isValidUuid(val), 'Invalid group ID format'),
  description: z.string().trim().max(150, 'Description cannot exceed 150 characters').optional(),
  title: z.string().trim().max(150, 'Title cannot exceed 150 characters').optional(),
  amount: z.number().finite().positive('Amount must be positive').min(0.01, 'Minimum amount is ₹0.01').max(10000000, 'Amount cannot exceed ₹10,000,000'),
  currency: z.string().trim().length(3).default('INR'),
  category: z.enum([
    'FOOD', 'TRANSPORT', 'ENTERTAINMENT', 'SHOPPING', 'UTILITIES', 'RENT',
    'HEALTH', 'EDUCATION', 'TRAVEL', 'GROCERIES', 'SUBSCRIPTIONS', 'INSURANCE',
    'GIFTS', 'DONATIONS', 'INVESTMENTS', 'SALARY', 'FREELANCE', 'GENERAL', 'OTHER',
  ]).default('GENERAL'),
  splitType: z.enum(['EQUAL', 'EXACT', 'PERCENTAGE', 'SHARES', 'ADJUSTMENT']).default('EQUAL'),
  date: z.any().optional(),
  notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').nullish(),
  paidById: z.string().nullish().transform((val) => (val && val.trim() !== '' ? val.trim() : null)).refine((val) => !val || isValidUuid(val), 'Invalid payer ID format'),
  source: z.enum(['MANUAL', 'STATEMENT_IMPORT']).default('MANUAL'),
  isShared: z.boolean().optional(),
  merchant: z.string().trim().max(150).nullish(),
  externalRef: z.string().trim().max(128).nullish(),
  fixedBillId: z.string().nullish().transform((val) => (val && val.trim() !== '' ? val.trim() : null)).refine((val) => !val || isValidUuid(val), 'Invalid fixed bill ID format'),
  splits: z.array(z.object({
    userId: z.string().trim().uuid('Invalid split participant ID'),
    amount: z.number().finite().min(0, 'Split amount cannot be negative').max(10000000).optional(),
    percentage: z.number().finite().min(0, 'Percentage cannot be negative').max(100, 'Percentage cannot exceed 100%').optional(),
    shares: z.number().finite().positive('Shares must be positive').max(1000, 'Shares cannot exceed 1000').optional(),
    adjustment: z.number().finite().min(-10000000).max(10000000).optional(),
  })).max(100, 'Maximum 100 split participants allowed').optional(),
}).refine((data) => Boolean(data.description || data.title), {
  message: 'Description or title is required',
  path: ['description'],
});

expenseRouter.post(
  '/',
  validate({ body: createExpenseSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { groupId, description, title, amount, currency, category, splitType, date, notes, paidById, splits, source, merchant, externalRef, fixedBillId } = req.body;
      const effectiveDescription = (description || title)!.trim();

      // Idempotency guard scoped to authenticated user (prevents cross-user replay leaks)
      const clientIdemKey = sanitizeIdempotencyKey(req.headers['idempotency-key']);
      const idempotencyKey = clientIdemKey
        ? `${req.user!.id}:${clientIdemKey}`
        : `expense:${req.user!.id}:${effectiveDescription}:${amount}:${groupId || 'none'}`;
      const cachedExpense = appCache.getSync(`idempotent:${idempotencyKey}`);
      if (cachedExpense) {
        res.status(200).json({ success: true, data: cachedExpense, idempotent: true });
        return;
      }

      if (fixedBillId) {
        const ownedBill = await prisma.fixedBill.findFirst({
          where: { id: fixedBillId, userId: req.user!.id },
          select: { id: true },
        });
        if (!ownedBill) {
          res.status(403).json({ success: false, error: 'Access denied: fixed bill not found for your account.' });
          return;
        }
      }

      const actualPaidBy = paidById && paidById.trim() !== '' ? paidById : req.user!.id;
      const rawSplits = (splits && splits.length > 0) ? splits : [{ userId: actualPaidBy, amount }];

      // Validate split participant uniqueness
      if (rawSplits.length > 0) {
        const participantIds = rawSplits.map((s: any) => s.userId);
        if (new Set(participantIds).size !== participantIds.length) {
          res.status(400).json({ success: false, error: 'Duplicate user in split participants.' });
          return;
        }
      }

      // Validate percentage split sums to 100%
      if (splitType === 'PERCENTAGE' && splits && splits.length > 0) {
        const totalPct = splits.reduce((sum: number, s: any) => sum + (Number(s.percentage) || 0), 0);
        if (Math.abs(totalPct - 100) > 0.05) {
          res.status(400).json({
            success: false,
            error: `Split percentages must sum to 100% (currently ${totalPct.toFixed(2)}%).`,
          });
          return;
        }
      }

      // Resolve user IDs and group membership concurrently (cuts 1 remote DB RTT)
      const inputUserIds = Array.from(new Set([actualPaidBy, ...rawSplits.map((s: any) => s.userId)]));
      const [dbUsers, groupMembers] = await Promise.all([
        prisma.user.findMany({
          where: {
            OR: [
              { id: { in: inputUserIds } },
              { supabaseId: { in: inputUserIds } },
            ],
          },
          select: { id: true, supabaseId: true },
        }),
        groupId
          ? prisma.groupMember.findMany({
              where: { groupId },
              select: { userId: true },
            })
          : Promise.resolve(null),
      ]);

      const idMap = new Map<string, string>();
      dbUsers.forEach((u) => {
        idMap.set(u.id, u.id);
        if (u.supabaseId) idMap.set(u.supabaseId, u.id);
      });

      const resolvedPaidById = idMap.get(actualPaidBy);
      if (!resolvedPaidById) {
        res.status(400).json({ success: false, error: 'Specified payer does not exist.' });
        return;
      }

      const resolvedSplits = rawSplits.map((s: any) => ({
        ...s,
        userId: idMap.get(s.userId) || s.userId,
      }));

      // Validate that creator, payer, and all split participants are members of the group
      if (groupMembers) {
        const memberIdSet = new Set(groupMembers.map((m) => m.userId));

        if (!memberIdSet.has(req.user!.id)) {
          res.status(403).json({ success: false, error: 'Access denied: You are not a member of this group.' });
          return;
        }

        if (!memberIdSet.has(resolvedPaidById)) {
          res.status(400).json({ success: false, error: 'Payer must be a group member.' });
          return;
        }

        const invalidSplitMembers = resolvedSplits.filter((s: any) => !memberIdSet.has(s.userId));
        if (invalidSplitMembers.length > 0) {
          res.status(400).json({ success: false, error: 'All split participants must be active group members.' });
          return;
        }
      }

      // Calculate shares based on split type
      let calculatedShares: Array<{ userId: string; amount: number }>;
      try {
        calculatedShares = calculateShares(splitType, amount, resolvedSplits);
      } catch (err: any) {
        res.status(400).json({ success: false, error: err.message || 'Invalid split configuration.' });
        return;
      }

      // Validate total shares equal the expense amount
      const totalShares = calculatedShares.reduce((sum, s) => sum + s.amount, 0);
      if (Math.abs(totalShares - amount) > 0.05) {
        res.status(400).json({
          success: false,
          error: `Split amounts (₹${totalShares.toFixed(2)}) don't match expense amount (₹${amount.toFixed(2)}).`,
        });
        return;
      }

      const expenseDate = date ? new Date(date) : new Date();
      if (date && Number.isNaN(expenseDate.getTime())) {
        res.status(400).json({ success: false, error: 'Invalid expense date.' });
        return;
      }

      const expense = await prisma.expense.create({
        data: {
          groupId: groupId || null,
          paidById: resolvedPaidById,
          createdById: req.user!.id,
          description: effectiveDescription,
          amount: new Prisma.Decimal(amount),
          currency,
          category,
          isShared: req.body.isShared !== undefined
            ? Boolean(req.body.isShared)
            : Boolean(groupId || calculatedShares.length > 1 || calculatedShares.some((s) => s.userId !== resolvedPaidById)),
          source: (source as any) || 'MANUAL',
          merchant: merchant || null,
          externalRef: externalRef || null,
          fixedBillId: fixedBillId || null,
          splitType: splitType === 'ADJUSTMENT' ? 'EXACT' : splitType,
          date: isNaN(expenseDate.getTime()) ? new Date() : expenseDate,
          notes: notes || null,
          shares: {
            create: calculatedShares.map((s) => ({
              userId: s.userId,
              amount: new Prisma.Decimal(s.amount),
            })),
          },
        },
        include: {
          paidBy: { select: { id: true, name: true, avatarUrl: true, username: true } },
          shares: { include: { user: { select: { id: true, name: true, avatarUrl: true, username: true } } } },
          group: { select: { id: true, name: true } },
        },
      });

      const actorId = req.user!.id;
      const actorName = expense.paidBy?.name || req.user!.email;
      const actorEmail = req.user!.email;
      const allInvolvedUsers = Array.from(
        new Set([actorId, resolvedPaidById, ...calculatedShares.map((s) => s.userId)])
      );

      appCache.set(`idempotent:${idempotencyKey}`, expense, 8000);
      await bumpUserVersionAsync(allInvolvedUsers, groupId);
      res.status(201).json({ success: true, data: expense });

      runAfterResponse('expense:create', async () => {
        const involvedUserIds = Array.from(
          new Set(
            calculatedShares
              .map((s) => s.userId)
              .filter((uid) => uid !== actorId)
          )
        );

        const bgTasks: Promise<any>[] = [
          prisma.activity.create({
            data: {
              userId: actorId,
              groupId: groupId || null,
              expenseId: expense.id,
              type: 'EXPENSE_CREATED',
              message: `created expense "${expense.description}" for ₹${Number(expense.amount).toFixed(2)}`,
              metadata: {
                action: 'CREATED',
                actor: { id: actorId, name: actorName, email: actorEmail },
                snapshot: {
                  description: expense.description,
                  amount: Number(expense.amount),
                  currency: expense.currency,
                  category: expense.category,
                  date: expense.date,
                  splitType: expense.splitType,
                  paidById: expense.paidById,
                  sharesCount: calculatedShares.length,
                },
              },
            },
          }),
        ];

        if (involvedUserIds.length > 0) {
          const creatorName = expense.paidBy?.name || 'A friend';
          bgTasks.push(
            prisma.notification.createMany({
              data: involvedUserIds.map((targetUid) => {
                const userShare = calculatedShares.find((s) => s.userId === targetUid);
                const shareAmount = userShare ? userShare.amount.toFixed(2) : '0.00';
                return {
                  userId: targetUid,
                  type: 'EXPENSE_ADDED',
                  title: 'New Shared Expense',
                  message: `${creatorName} added "${effectiveDescription}". Your share is ₹${shareAmount}.`,
                  data: { expenseId: expense.id, groupId: groupId || null, url: `/expenses/${expense.id}` },
                };
              }),
            })
          );

          involvedUserIds.forEach((targetUid) => {
            const userShare = calculatedShares.find((s) => s.userId === targetUid);
            const shareAmount = userShare ? userShare.amount.toFixed(2) : '0.00';
            emitToUser(targetUid, 'notification', {
              type: 'EXPENSE_ADDED',
              title: 'New Shared Expense',
              message: `${creatorName} added "${effectiveDescription}". Your share is ₹${shareAmount}.`,
              data: { expenseId: expense.id, groupId: groupId || null, url: `/expenses/${expense.id}` },
            });
          });
        }

        emitToUsers(allInvolvedUsers, 'expense:created', { expense, groupId: groupId || null });
        if (groupId) {
          emitToGroup(groupId, 'expense:created', { expense, groupId });
        }

        invalidateAndPrecomputeSimplifiedBalances(allInvolvedUsers);

        await Promise.allSettled(bgTasks);
      });
    } catch (error: any) {
      console.error('Create expense error:', error);
      res.status(500).json({ success: false, error: 'Failed to create expense.' });
    }
  }
);

// GET /api/expenses — Get expenses with rich sorting, filtering & search
expenseRouter.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const {
      groupId,
      category,
      splitType,
      search,
      minAmount,
      maxAmount,
      startDate,
      endDate,
      sortBy = 'date_desc',
      page = '1',
      limit = '20',
    } = req.query;

    const pageNum = parseInt(page as string, 10) || 1;
    const limitNum = Math.min(parseInt(limit as string, 10) || 20, 50);
    const skip = (pageNum - 1) * limitNum;
    const userId = req.user!.id;

    const querySig = JSON.stringify({ groupId, category, splitType, search, minAmount, maxAmount, startDate, endDate, sortBy, pageNum, limitNum });
    const ver = await getUserVersionAsync(userId);
    const cacheKey = `expenses:list:${userId}:v${ver}:${querySig}`;
    if (await checkAndSetVersionETag(req, res, userId, `exp-${Buffer.from(querySig).toString('base64url').slice(0, 16)}`)) return;

    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json(cached);
      return;
    }

    // Authorization: user can only see expenses they paid or have a share in
    // Uses AND to ensure search filters NEVER bypass this auth check
    const where: any = {
      isDeleted: false,
      AND: [
        {
          OR: [
            { paidById: req.user!.id },
            { shares: { some: { userId: req.user!.id } } },
          ],
        },
      ],
    };

    if (groupId && typeof groupId === 'string' && groupId.trim() !== '') {
      if (groupId === 'null' || groupId === 'none' || groupId === 'personal' || groupId === 'non-group') {
        where.groupId = null;
      } else {
        where.groupId = groupId;
      }
    }
    if (category && typeof category === 'string' && category.trim() !== '') {
      where.category = category;
    }
    if (splitType && typeof splitType === 'string' && splitType.trim() !== '') {
      where.splitType = splitType;
    }
    if (search && typeof search === 'string' && search.trim() !== '') {
      where.AND.push({
        OR: [
          { description: { contains: search.trim(), mode: 'insensitive' } },
          { merchant: { contains: search.trim(), mode: 'insensitive' } },
          { notes: { contains: search.trim(), mode: 'insensitive' } },
        ],
      });
    }
    if (minAmount || maxAmount) {
      where.amount = {};
      if (minAmount) where.amount.gte = new Prisma.Decimal(Number(minAmount));
      if (maxAmount) where.amount.lte = new Prisma.Decimal(Number(maxAmount));
    }
    if (startDate || endDate) {
      where.date = {};
      if (startDate) where.date.gte = new Date(startDate as string);
      if (endDate) where.date.lte = new Date(endDate as string);
    }

    // Dynamic sorting
    let orderBy: any = { date: 'desc' };
    switch (sortBy) {
      case 'date_asc':
        orderBy = { date: 'asc' };
        break;
      case 'amount_desc':
        orderBy = { amount: 'desc' };
        break;
      case 'amount_asc':
        orderBy = { amount: 'asc' };
        break;
      case 'desc_asc':
        orderBy = { description: 'asc' };
        break;
      case 'desc_desc':
        orderBy = { description: 'desc' };
        break;
      case 'date_desc':
      default:
        orderBy = { date: 'desc' };
        break;
    }

    const [expenses, total] = await Promise.all([
      prisma.expense.findMany({
        where,
        include: {
          paidBy: { select: { id: true, name: true, avatarUrl: true, email: true, username: true } },
          shares: { include: { user: { select: { id: true, name: true, avatarUrl: true, email: true, username: true } } } },
          group: { select: { id: true, name: true } },
        },
        orderBy,
        skip,
        take: limitNum,
      }),
      prisma.expense.count({ where }),
    ]);

    const payload = {
      success: true,
      data: expenses,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    };
    appCache.set(cacheKey, payload, 30000);
    res.json(payload);
  } catch (error: any) {
    console.error('Get expenses error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch expenses.' });
  }
});

// GET /api/expenses/:id — Get single expense with complete split details
expenseRouter.get('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const expense = await prisma.expense.findFirst({
      where: {
        id,
        isDeleted: false,
        OR: [
          { createdById: req.user!.id },
          { paidById: req.user!.id },
          { shares: { some: { userId: req.user!.id } } },
          { group: { members: { some: { userId: req.user!.id } } } },
        ],
      },
      include: {
        paidBy: { select: { id: true, name: true, avatarUrl: true, email: true, username: true } },
        createdBy: { select: { id: true, name: true, avatarUrl: true, username: true } },
        shares: {
          include: {
            user: { select: { id: true, name: true, avatarUrl: true, email: true, username: true } },
          },
        },
        group: { select: { id: true, name: true, currency: true } },
      },
    });

    if (!expense) {
      res.status(404).json({ success: false, error: 'Expense not found.' });
      return;
    }

    res.json({ success: true, data: expense });
  } catch (error: any) {
    console.error('Get expense error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch expense.' });
  }
});

// PUT /api/expenses/:id — Update expense
const updateExpenseSchema = z.object({
  description: z.string().trim().min(1, 'Description is required').max(150, 'Description cannot exceed 150 characters').optional(),
  amount: z.number().positive('Amount must be positive').min(0.01, 'Minimum amount is ₹0.01').max(10000000, 'Amount cannot exceed ₹10,000,000').optional(),
  category: z.enum([
    'FOOD', 'TRANSPORT', 'ENTERTAINMENT', 'SHOPPING', 'UTILITIES', 'RENT',
    'HEALTH', 'EDUCATION', 'TRAVEL', 'GROCERIES', 'SUBSCRIPTIONS', 'INSURANCE',
    'GIFTS', 'DONATIONS', 'INVESTMENTS', 'SALARY', 'FREELANCE', 'GENERAL', 'OTHER',
  ]).optional(),
  date: z.any().optional(),
  notes: z.string().trim().max(500, 'Notes cannot exceed 500 characters').nullable().optional(),
  splitType: z.enum(['EQUAL', 'EXACT', 'PERCENTAGE', 'SHARES']).optional(),
  splits: z.array(z.object({
    userId: z.string().trim().uuid('Invalid split participant ID'),
    amount: z.number().finite().min(0, 'Split amount cannot be negative').max(10000000).optional(),
    percentage: z.number().finite().min(0, 'Percentage cannot be negative').max(100, 'Percentage cannot exceed 100%').optional(),
    shares: z.number().finite().positive('Shares must be positive').max(1000, 'Shares cannot exceed 1000').optional(),
  })).max(100, 'Maximum 100 split participants allowed').optional(),
});

expenseRouter.put(
  '/:id',
  validate({ body: updateExpenseSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const { description, amount, category, date, notes, splitType, splits } = req.body;

      const existing = await prisma.expense.findFirst({
        where: { id, isDeleted: false },
        include: {
          shares: true,
          group: {
            include: {
              members: {
                where: { userId: req.user!.id },
              },
            },
          },
        },
      });

      if (!existing) {
        res.status(404).json({ success: false, error: 'Expense not found.' });
        return;
      }

      const isCreator = existing.createdById === req.user!.id;
      const isPayer = existing.paidById === req.user!.id;
      const isGroupAdmin = existing.group?.members?.some((m) => m.role === 'ADMIN') ?? false;

      if (!isCreator && !isPayer && !isGroupAdmin) {
        res.status(403).json({ success: false, error: 'Unauthorized to modify this expense.' });
        return;
      }

      const updateData: any = {};
      if (description) updateData.description = description;
      if (category) updateData.category = category;
      if (date) {
        const parsedDate = new Date(date);
        if (Number.isNaN(parsedDate.getTime())) {
          res.status(400).json({ success: false, error: 'Invalid expense date.' });
          return;
        }
        updateData.date = parsedDate;
      }
      if (notes !== undefined) updateData.notes = notes;

      const effectiveAmount = amount ? Number(amount) : Number(existing.amount);

      let nextSharesCreate: Array<{ userId: string; amount: Prisma.Decimal }> | null = null;

      if (splits && splits.length > 0) {
        // Validate split participant uniqueness
        const participantIds = splits.map((s: any) => s.userId);
        if (new Set(participantIds).size !== participantIds.length) {
          res.status(400).json({ success: false, error: 'Duplicate user in split participants.' });
          return;
        }

        const effectiveSplitType = splitType || existing.splitType;

        // Validate percentage splits sum to 100%
        if (effectiveSplitType === 'PERCENTAGE') {
          const totalPct = splits.reduce((sum: number, s: any) => sum + (Number(s.percentage) || 0), 0);
          if (Math.abs(totalPct - 100) > 0.05) {
            res.status(400).json({
              success: false,
              error: `Split percentages must sum to 100% (currently ${totalPct.toFixed(2)}%).`,
            });
            return;
          }
        }

        // Validate all split participants are members if this is a group expense
        if (existing.groupId) {
          const groupMembers = await prisma.groupMember.findMany({
            where: { groupId: existing.groupId },
            select: { userId: true },
          });
          const memberIdSet = new Set(groupMembers.map((m) => m.userId));
          const invalidSplitMembers = splits.filter((s: any) => !memberIdSet.has(s.userId));
          if (invalidSplitMembers.length > 0) {
            res.status(400).json({ success: false, error: 'All split participants must be active group members.' });
            return;
          }
        }

        let calculatedShares: Array<{ userId: string; amount: number }>;
        try {
          calculatedShares = calculateShares(effectiveSplitType, effectiveAmount, splits);
        } catch (err: any) {
          res.status(400).json({ success: false, error: err.message || 'Invalid split configuration.' });
          return;
        }

        const totalShares = calculatedShares.reduce((sum, s) => sum + s.amount, 0);
        if (Math.abs(totalShares - effectiveAmount) > 0.05) {
          res.status(400).json({
            success: false,
            error: `Split amounts don't match expense amount.`,
          });
          return;
        }

        nextSharesCreate = calculatedShares.map((s) => ({
          userId: s.userId,
          amount: new Prisma.Decimal(s.amount),
        }));
      } else if (amount && Number(amount) !== Number(existing.amount) && existing.shares.length > 0) {
        // Automatically scale existing shares proportionally to match the new amount
        const oldTotal = existing.shares.reduce((sum, s) => sum + Number(s.amount), 0);
        const newTotal = Number(amount);
        const ratio = oldTotal > 0 ? newTotal / oldTotal : 1 / existing.shares.length;

        let accumulated = 0;
        nextSharesCreate = existing.shares.map((s, idx) => {
          let sAmt = Math.round(Number(s.amount) * ratio * 100) / 100;
          if (idx === existing.shares.length - 1) {
            sAmt = Math.round((newTotal - accumulated) * 100) / 100;
          } else {
            accumulated += sAmt;
          }
          return { userId: s.userId, amount: new Prisma.Decimal(sAmt) };
        });
      }

      const updated = await prisma.expense.update({
        where: { id },
        data: {
          ...updateData,
          ...(amount && { amount: new Prisma.Decimal(amount) }),
          ...(splitType && { splitType }),
          ...(nextSharesCreate ? { shares: { deleteMany: {}, create: nextSharesCreate } } : {}),
        },
        include: {
          paidBy: { select: { id: true, name: true, avatarUrl: true, username: true } },
          shares: { include: { user: { select: { id: true, name: true, avatarUrl: true, username: true } } } },
        },
      });

      const actorId = req.user!.id;
      const actorName = updated.paidBy?.name || req.user!.email;
      const actorEmail = req.user!.email;
      const allInvolvedUsers = Array.from(
        new Set([
          actorId,
          existing.createdById,
          existing.paidById,
          ...existing.shares.map((s) => s.userId),
          ...updated.shares.map((s: any) => s.userId),
        ])
      );

      await bumpUserVersionAsync(allInvolvedUsers, existing.groupId);
      res.json({ success: true, data: updated });

      runAfterResponse('expense:update', async () => {
        const changes: Record<string, { from: any; to: any }> = {};
        if (description && description !== existing.description) {
          changes.description = { from: existing.description, to: description };
        }
        if (amount && Number(amount) !== Number(existing.amount)) {
          changes.amount = { from: Number(existing.amount), to: Number(amount) };
        }
        if (category && category !== existing.category) {
          changes.category = { from: existing.category, to: category };
        }
        if (date && new Date(date).toISOString().slice(0, 10) !== new Date(existing.date).toISOString().slice(0, 10)) {
          changes.date = { from: new Date(existing.date).toISOString().slice(0, 10), to: new Date(date).toISOString().slice(0, 10) };
        }
        if (splitType && splitType !== existing.splitType) {
          changes.splitType = { from: existing.splitType, to: splitType };
        }
        if (notes !== undefined && notes !== existing.notes) {
          changes.notes = { from: existing.notes || '', to: notes || '' };
        }

        const changedFields = Object.keys(changes);
        const changeSummary = changedFields.length > 0 ? changedFields.join(', ') : 'shares breakdown adjusted';

        emitToUsers(allInvolvedUsers, 'expense:updated', { expense: updated, groupId: existing.groupId });
        if (existing.groupId) {
          emitToGroup(existing.groupId, 'expense:updated', { expense: updated, groupId: existing.groupId });
        }

        invalidateAndPrecomputeSimplifiedBalances(allInvolvedUsers);

        await prisma.activity.create({
          data: {
            userId: actorId,
            groupId: existing.groupId,
            expenseId: id,
            type: 'EXPENSE_UPDATED',
            message: `updated "${updated.description}" (${changeSummary})`,
            metadata: {
              action: 'UPDATED',
              actor: { id: actorId, name: actorName, email: actorEmail },
              changes,
              previousState: {
                description: existing.description,
                amount: Number(existing.amount),
                category: existing.category,
                date: existing.date,
                splitType: existing.splitType,
              },
              newState: {
                description: updated.description,
                amount: Number(updated.amount),
                category: updated.category,
                date: updated.date,
                splitType: updated.splitType,
              },
            },
          },
        });
      });
    } catch (error: any) {
      console.error('Update expense error:', error);
      res.status(500).json({ success: false, error: 'Failed to update expense.' });
    }
  }
);

// DELETE /api/expenses/:id — Soft delete expense
expenseRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.expense.findFirst({
      where: { id, isDeleted: false },
      include: {
        shares: true,
        group: {
          include: {
            members: {
              where: { userId: req.user!.id },
            },
          },
        },
      },
    });

    if (!existing) {
      res.status(404).json({ success: false, error: 'Expense not found or already deleted.' });
      return;
    }

    const isCreator = existing.createdById === req.user!.id;
    const isPayer = existing.paidById === req.user!.id;
    const isGroupAdmin = existing.group?.members?.some((m) => m.role === 'ADMIN') ?? false;

    if (!isCreator && !isPayer && !isGroupAdmin) {
      res.status(403).json({ success: false, error: 'Unauthorized to delete this expense.' });
      return;
    }

    await prisma.expense.update({
      where: { id },
      data: { isDeleted: true },
    });

    const actorId = req.user!.id;
    const actorName = req.user!.email;
    const actorEmail = req.user!.email;
    const allInvolvedUsers = Array.from(
      new Set([
        actorId,
        existing.createdById,
        existing.paidById,
        ...existing.shares.map((s) => s.userId),
      ])
    );

    await bumpUserVersionAsync(allInvolvedUsers, existing.groupId);
    res.json({ success: true, message: 'Expense deleted successfully.' });

    runAfterResponse('expense:delete', async () => {
      emitToUsers(allInvolvedUsers, 'expense:deleted', { expenseId: id, groupId: existing.groupId });
      if (existing.groupId) {
        emitToGroup(existing.groupId, 'expense:deleted', { expenseId: id, groupId: existing.groupId });
      }

      invalidateAndPrecomputeSimplifiedBalances(allInvolvedUsers);

      await prisma.activity.create({
        data: {
          userId: actorId,
          groupId: existing.groupId,
          expenseId: id,
          type: 'EXPENSE_DELETED',
          message: `deleted "${existing.description}"`,
          metadata: {
            action: 'DELETED',
            actor: { id: actorId, name: actorName, email: actorEmail },
            snapshot: {
              description: existing.description,
              amount: Number(existing.amount),
              currency: existing.currency,
              category: existing.category,
              date: existing.date,
              splitType: existing.splitType,
            },
          },
        },
      });
    });
  } catch (error: any) {
    console.error('Delete expense error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete expense.' });
  }
});

// GET /api/expenses/:id/audit-trail — Transaction Accountability & Change History
expenseRouter.get('/:id/audit-trail', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const expense = await prisma.expense.findFirst({
      where: { id },
      include: {
        shares: true,
        group: {
          include: {
            members: {
              where: { userId: req.user!.id },
            },
          },
        },
      },
    });

    if (!expense) {
      res.status(404).json({ success: false, error: 'Expense not found.' });
      return;
    }

    // Authorization: User must be creator, payer, share recipient, or group member
    const isCreator = expense.createdById === req.user!.id;
    const isPayer = expense.paidById === req.user!.id;
    const isParticipant = expense.shares.some((s) => s.userId === req.user!.id);
    const isGroupMember = (expense.group?.members?.length ?? 0) > 0;

    if (!isCreator && !isPayer && !isParticipant && !isGroupMember) {
      res.status(403).json({ success: false, error: 'Unauthorized to view audit trail for this expense.' });
      return;
    }

    const activities = await prisma.activity.findMany({
      where: {
        expenseId: id,
      },
      include: {
        user: {
          select: { id: true, name: true, email: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: activities.map((act) => ({
        id: act.id,
        type: act.type,
        message: act.message,
        timestamp: act.createdAt,
        actor: act.user,
        metadata: act.metadata,
      })),
    });
  } catch (error: any) {
    console.error('Fetch audit trail error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch audit trail.' });
  }
});

/**
 * Calculate individual shares based on split type with exact penny/cent mathematical balance.
 */
function calculateShares(
  splitType: string,
  totalAmount: number,
  splits: Array<{ userId: string; amount?: number; percentage?: number; shares?: number; adjustment?: number }>
): Array<{ userId: string; amount: number }> {
  const round2 = (val: number) => Math.round(val * 100) / 100;

  switch (splitType) {
    case 'EQUAL': {
      const count = splits.length || 1;
      const perPerson = Math.floor((totalAmount / count) * 100) / 100;
      const remainder = round2(totalAmount - perPerson * count);

      return splits.map((s, i) => ({
        userId: s.userId,
        amount: i === 0 ? round2(perPerson + remainder) : perPerson,
      }));
    }

    case 'EXACT': {
      return splits.map((s) => ({
        userId: s.userId,
        amount: round2(s.amount || 0),
      }));
    }

    case 'PERCENTAGE': {
      const calculated = splits.map((s) => ({
        userId: s.userId,
        amount: round2((totalAmount * (s.percentage || 0)) / 100),
      }));
      const sum = round2(calculated.reduce((acc, curr) => acc + curr.amount, 0));
      const diff = round2(totalAmount - sum);
      if (diff !== 0 && calculated.length > 0) {
        let targetIdx = 0;
        if (calculated[0].amount + diff < 0) {
          for (let i = 1; i < calculated.length; i++) {
            if (calculated[i].amount > calculated[targetIdx].amount) targetIdx = i;
          }
        }
        calculated[targetIdx].amount = round2(calculated[targetIdx].amount + diff);
      }
      return calculated;
    }

    case 'SHARES': {
      const totalShares = splits.reduce((sum, s) => sum + (s.shares || 1), 0);
      const safeShares = totalShares > 0 ? totalShares : 1;
      const calculated = splits.map((s) => ({
        userId: s.userId,
        amount: round2((totalAmount * (s.shares || 1)) / safeShares),
      }));
      const sum = round2(calculated.reduce((acc, curr) => acc + curr.amount, 0));
      const diff = round2(totalAmount - sum);
      if (diff !== 0 && calculated.length > 0) {
        calculated[0].amount = round2(calculated[0].amount + diff);
      }
      return calculated;
    }

    case 'ADJUSTMENT': {
      const count = splits.length || 1;
      const totalAdj = splits.reduce((acc, s) => acc + (s.adjustment || 0), 0);
      const baseShare = (totalAmount - totalAdj) / count;
      const calculated = splits.map((s) => {
        const amt = round2(baseShare + (s.adjustment || 0));
        if (amt < 0) {
          throw new Error('Adjustment causes a negative share amount for participant.');
        }
        return {
          userId: s.userId,
          amount: amt,
        };
      });
      const sum = round2(calculated.reduce((acc, curr) => acc + curr.amount, 0));
      const diff = round2(totalAmount - sum);
      if (diff !== 0 && calculated.length > 0) {
        let targetIdx = 0;
        if (calculated[0].amount + diff < 0) {
          for (let i = 1; i < calculated.length; i++) {
            if (calculated[i].amount > calculated[targetIdx].amount) targetIdx = i;
          }
        }
        calculated[targetIdx].amount = round2(calculated[targetIdx].amount + diff);
      }
      return calculated;
    }

    default: {
      const count = splits.length || 1;
      const perPerson = Math.floor((totalAmount / count) * 100) / 100;
      const remainder = round2(totalAmount - perPerson * count);
      return splits.map((s, i) => ({
        userId: s.userId,
        amount: i === 0 ? round2(perPerson + remainder) : perPerson,
      }));
    }
  }
}

