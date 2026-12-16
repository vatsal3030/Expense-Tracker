import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { Prisma } from '@prisma/client';
import appCache, { bumpUserVersionAsync, getUserVersionAsync } from '../lib/cache';
import { checkAndSetVersionETag, runAfterResponse } from '../lib/httpCache';
import { parseGroupMeta } from '../lib/groupMeta';
import { emitToUser, emitToGroup } from '../lib/socket';
import { sanitizeIdempotencyKey, validateUuidParam } from '../lib/validators';

export const settlementRouter = Router();
settlementRouter.use(authenticate);
settlementRouter.param('id', validateUuidParam('id'));

// POST /api/settlements — Create a settlement (either as payer sending money or payee recording receipt)
const createSettlementSchema = z.object({
  groupId: z.string().uuid().optional().nullable(),
  payerId: z.string().uuid('Invalid payer ID').optional(),
  payeeId: z.string().uuid('Payee ID is required'),
  amount: z.number().finite().positive('Amount must be positive').min(0.01, 'Minimum settlement is ₹0.01').max(10000000, 'Settlement amount cannot exceed ₹10,000,000'),
  currency: z.string().trim().length(3).default('INR'),
  notes: z.string().trim().max(300, 'Notes cannot exceed 300 characters').optional(),
});

settlementRouter.post(
  '/',
  validate({ body: createSettlementSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { groupId, payerId, payeeId, amount, currency, notes } = req.body;
      const effectivePayerId = payerId || req.user!.id;

      // Anti-IDOR: caller must be either the sender (payer) or the receiver (payee)
      if (effectivePayerId !== req.user!.id && payeeId !== req.user!.id) {
        res.status(403).json({
          success: false,
          error: 'Access denied: You can only record settlements you paid or received.',
        });
        return;
      }

      if (payeeId === effectivePayerId) {
        res.status(400).json({ success: false, error: 'Cannot settle with yourself.' });
        return;
      }

      // Idempotency guard scoped to authenticated user (prevents cross-user replay leaks)
      const clientIdemKey = sanitizeIdempotencyKey(req.headers['idempotency-key']);
      const idempotencyKey = clientIdemKey
        ? `${req.user!.id}:${clientIdemKey}`
        : `settle:${req.user!.id}:${effectivePayerId}:${payeeId}:${amount}:${groupId || 'none'}`;
      const cachedSettlement = appCache.getSync(`idempotent:${idempotencyKey}`);
      if (cachedSettlement) {
        res.status(200).json({ success: true, data: cachedSettlement, idempotent: true });
        return;
      }

      // If payee records a payment received directly, it is confirmed immediately.
      const recordedByPayee = payeeId === req.user!.id;
      let autoConfirm = recordedByPayee;
      if (groupId) {
        const [groupMembers, grp] = await Promise.all([
          prisma.groupMember.findMany({
            where: { groupId },
            select: { userId: true },
          }),
          prisma.group.findUnique({
            where: { id: groupId },
            select: { description: true },
          }),
        ]);
        const memberIdSet = new Set(groupMembers.map((m) => m.userId));

        if (!memberIdSet.has(req.user!.id)) {
          res.status(403).json({ success: false, error: 'Access denied: You are not a member of this group.' });
          return;
        }

        if (!memberIdSet.has(effectivePayerId) || !memberIdSet.has(payeeId)) {
          res.status(400).json({ success: false, error: 'Both parties must be active members of this group.' });
          return;
        }

        if (grp && !recordedByPayee) {
          const meta = parseGroupMeta(grp.description);
          autoConfirm = !meta.requireSettlementConfirmation;
        }
      }

      const settlement = await prisma.settlement.create({
        data: {
          groupId: groupId || null,
          payerId: effectivePayerId,
          payeeId,
          amount: new Prisma.Decimal(amount),
          currency,
          notes,
          status: autoConfirm ? 'CONFIRMED' : 'PENDING',
          settledAt: autoConfirm ? new Date() : null,
        },
        include: {
          payer: { select: { id: true, name: true, avatarUrl: true } },
          payee: { select: { id: true, name: true, avatarUrl: true } },
          group: { select: { id: true, name: true } },
        },
      });

      const actorId = req.user!.id;
      appCache.set(`idempotent:${idempotencyKey}`, settlement, 8000);
      await bumpUserVersionAsync([actorId, effectivePayerId, payeeId], groupId);
      res.status(201).json({ success: true, data: settlement });

      runAfterResponse('settlement:create', async () => {
        const notifType = autoConfirm ? 'SETTLEMENT_CONFIRMED' : 'SETTLEMENT_REQUEST';
        const notifRecipientId = recordedByPayee ? effectivePayerId : payeeId;
        const notifTitle = autoConfirm ? 'Payment Settled' : 'Settlement Request';
        const notifMessage = recordedByPayee
          ? `${settlement.payee.name} marked your ₹${amount.toFixed(2)} payment as received.`
          : autoConfirm
          ? `${settlement.payer.name} settled ₹${amount.toFixed(2)} with you.`
          : `${settlement.payer.name} wants to settle ₹${amount.toFixed(2)} with you.`;

        const [notif] = await Promise.all([
          prisma.notification.create({
            data: {
              userId: notifRecipientId,
              type: notifType,
              title: notifTitle,
              message: notifMessage,
              data: { settlementId: settlement.id },
            },
          }),
          prisma.activity.create({
            data: {
              userId: actorId,
              groupId: groupId || null,
              type: autoConfirm ? 'SETTLEMENT_CONFIRMED' : 'SETTLEMENT_CREATED',
              message: recordedByPayee
                ? `confirmed receiving ₹${amount.toFixed(2)} from ${settlement.payer.name}`
                : `${autoConfirm ? 'settled' : 'recorded a payment of'} ₹${amount.toFixed(2)} to ${settlement.payee.name}`,
            },
          }),
        ]);

        emitToUser(notifRecipientId, 'notification', notif);
        emitToUser(payeeId, 'settlement:created', settlement);
        emitToUser(effectivePayerId, 'settlement:created', settlement);
        if (groupId) {
          emitToGroup(groupId, 'settlement:created', settlement);
        }

        invalidateAndPrecomputeSimplifiedBalances([actorId, payeeId]);
      });
    } catch (error: any) {
      console.error('Create settlement error:', error);
      res.status(500).json({ success: false, error: 'Failed to create settlement.' });
    }
  }
);

// Map for in-flight request deduplication on balance computation
const inFlightSimplified = new Map<string, Promise<any>>();

/**
 * Pre-computes and materializes simplified debts & net balances for a user using lean queries.
 * Stores result in durable cache with 24h retention.
 */
export async function computeSimplifiedBalances(currentUserId: string): Promise<any> {
  const ver = await getUserVersionAsync(currentUserId);
  const cacheKey = `settlements:simplified:${currentUserId}:v${ver}`;

  if (inFlightSimplified.has(currentUserId)) {
    return inFlightSimplified.get(currentUserId)!;
  }

  const computePromise = (async () => {
    // Parallel fetch user's expenses and confirmed settlements using lean projections
    const [expenses, settlements] = await Promise.all([
      prisma.expense.findMany({
        where: {
          isDeleted: false,
          OR: [
            { paidById: currentUserId },
            { shares: { some: { userId: currentUserId } } },
          ],
        },
        select: {
          id: true,
          paidById: true,
          paidBy: { select: { id: true, name: true, avatarUrl: true } },
          shares: {
            select: {
              userId: true,
              amount: true,
              user: { select: { id: true, name: true, avatarUrl: true } },
            },
          },
        },
      }),
      prisma.settlement.findMany({
        where: {
          status: 'CONFIRMED',
          OR: [
            { payerId: currentUserId },
            { payeeId: currentUserId },
          ],
        },
        select: {
          id: true,
          amount: true,
          payerId: true,
          payeeId: true,
          payer: { select: { id: true, name: true, avatarUrl: true } },
          payee: { select: { id: true, name: true, avatarUrl: true } },
        },
      }),
    ]);

    // Map net balances across all counterparties
    const userMap = new Map<string, { id: string; name: string; avatarUrl: string | null }>();
    const balanceMap: Record<string, number> = {};

    for (const exp of expenses) {
      const payerId = exp.paidById;
      userMap.set(payerId, exp.paidBy);

      for (const share of exp.shares) {
        const debtorId = share.userId;
        userMap.set(debtorId, share.user);
        const shareAmount = Number(share.amount);

        if (payerId !== debtorId) {
          balanceMap[payerId] = (balanceMap[payerId] || 0) + shareAmount;
          balanceMap[debtorId] = (balanceMap[debtorId] || 0) - shareAmount;
        }
      }
    }

    for (const set of settlements) {
      const amount = Number(set.amount);
      userMap.set(set.payerId, set.payer);
      userMap.set(set.payeeId, set.payee);

      balanceMap[set.payerId] = (balanceMap[set.payerId] || 0) + amount;
      balanceMap[set.payeeId] = (balanceMap[set.payeeId] || 0) - amount;
    }

    const balances = Array.from(userMap.values()).map((u) => ({
      user: u,
      balance: Math.round((balanceMap[u.id] || 0) * 100) / 100,
    }));

    // Splitwise Min-Cash-Flow Greedy Algorithm
    const debtors = balances
      .filter((b) => b.balance < -0.01)
      .map((b) => ({ ...b.user, amount: Math.abs(b.balance) }))
      .sort((a, b) => b.amount - a.amount);

    const creditors = balances
      .filter((b) => b.balance > 0.01)
      .map((b) => ({ ...b.user, amount: b.balance }))
      .sort((a, b) => b.amount - a.amount);

    const simplifiedDebts: Array<{
      from: { id: string; name: string; avatarUrl: string | null };
      to: { id: string; name: string; avatarUrl: string | null };
      amount: number;
    }> = [];

    let i = 0;
    let j = 0;

    while (i < debtors.length && j < creditors.length) {
      const debtor = debtors[i];
      const creditor = creditors[j];
      const transferAmount = Math.min(debtor.amount, creditor.amount);

      if (transferAmount > 0.01) {
        simplifiedDebts.push({
          from: { id: debtor.id, name: debtor.name, avatarUrl: debtor.avatarUrl },
          to: { id: creditor.id, name: creditor.name, avatarUrl: creditor.avatarUrl },
          amount: Math.round(transferAmount * 100) / 100,
        });
      }

      debtor.amount -= transferAmount;
      creditor.amount -= transferAmount;

      if (debtor.amount < 0.01) i++;
      if (creditor.amount < 0.01) j++;
    }

    const responseData = {
      balances,
      simplifiedDebts,
      currentUserBalance: balanceMap[currentUserId] || 0,
      savingsCount: Math.max(0, expenses.length - simplifiedDebts.length),
      computedAt: new Date().toISOString(),
    };

    // Store in L1 + L2 cache (30m TTL, invalidated cleanly via version bump)
    appCache.set(cacheKey, responseData, 1800_000);
    return responseData;
  })();

  inFlightSimplified.set(currentUserId, computePromise);
  try {
    return await computePromise;
  } finally {
    inFlightSimplified.delete(currentUserId);
  }
}

/**
 * Asynchronously invalidates and pre-computes simplified balances in background for all affected users.
 */
export function invalidateAndPrecomputeSimplifiedBalances(userIds: string[]): void {
  const uniqueUserIds = Array.from(new Set(userIds.filter(Boolean)));
  for (const uid of uniqueUserIds) {
    appCache.invalidatePrefix(`settlements:simplified:${uid}:`);
    setImmediate(() => {
      computeSimplifiedBalances(uid).catch((err) => {
        console.error(`Background balance precomputation failed for user ${uid}:`, err);
      });
    });
  }
}

// GET /api/settlements/simplified — Splitwise-style Global Debt Simplification (Materialized & 0ms Cached)
settlementRouter.get('/simplified', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const currentUserId = req.user!.id;
    if (await checkAndSetVersionETag(req, res, currentUserId, 'stl-simp')) return;
    const ver = await getUserVersionAsync(currentUserId);

    const cacheKey = `settlements:simplified:${currentUserId}:v${ver}`;

    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const responseData = await computeSimplifiedBalances(currentUserId);
    res.json({
      success: true,
      data: responseData,
    });
  } catch (error: any) {
    console.error('Simplify debts error:', error);
    res.status(500).json({ success: false, error: 'Failed to simplify debts.' });
  }
});

// GET /api/settlements — Get settlements
settlementRouter.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { groupId, status, page = '1', limit = '20' } = req.query;
    const pageNum = parseInt(page as string, 10);
    const limitNum = Math.min(parseInt(limit as string, 10), 50);
    const userId = req.user!.id;

    const querySig = `${groupId || 'all'}:${status || 'all'}:${pageNum}:${limitNum}`;
    const ver = await getUserVersionAsync(userId);
    const cacheKey = `settlements:list:${userId}:v${ver}:${querySig}`;
    if (await checkAndSetVersionETag(req, res, userId, `stl-${querySig}`)) return;

    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json(cached);
      return;
    }

    const where: any = {
      OR: [
        { payerId: req.user!.id },
        { payeeId: req.user!.id },
      ],
    };

    if (groupId) where.groupId = groupId;
    if (status) where.status = status;

    const [settlements, total] = await Promise.all([
      prisma.settlement.findMany({
        where,
        include: {
          payer: { select: { id: true, name: true, avatarUrl: true } },
          payee: { select: { id: true, name: true, avatarUrl: true } },
          group: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (pageNum - 1) * limitNum,
        take: limitNum,
      }),
      prisma.settlement.count({ where }),
    ]);

    const payload = {
      success: true,
      data: settlements,
      pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
    };
    appCache.set(cacheKey, payload, 30000);
    res.json(payload);
  } catch (error: any) {
    console.error('Get settlements error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch settlements.' });
  }
});

// PATCH /api/settlements/:id/confirm — Confirm a settlement
settlementRouter.patch('/:id/confirm', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;

    // Atomically transition status from PENDING to CONFIRMED with concurrency guard
    const updateResult = await prisma.settlement.updateMany({
      where: { id, payeeId: req.user!.id, status: 'PENDING' },
      data: { status: 'CONFIRMED', settledAt: new Date() },
    });

    if (updateResult.count === 0) {
      res.status(404).json({ success: false, error: 'Settlement not found or already processed.' });
      return;
    }

    const updated = await prisma.settlement.findUnique({
      where: { id },
      include: {
        payer: { select: { id: true, name: true, avatarUrl: true } },
        payee: { select: { id: true, name: true, avatarUrl: true } },
      },
    });

    if (!updated) {
      res.status(404).json({ success: false, error: 'Settlement not found.' });
      return;
    }

    const actorId = req.user!.id;
    await bumpUserVersionAsync([updated.payerId, actorId], updated.groupId);
    res.json({ success: true, data: updated });

    runAfterResponse('settlement:confirm', async () => {
      await Promise.allSettled([
        prisma.notification.create({
          data: {
            userId: updated.payerId,
            type: 'SETTLEMENT_CONFIRMED',
            title: 'Settlement Confirmed',
            message: `${updated.payee.name} confirmed your payment of ₹${Number(updated.amount).toFixed(2)}.`,
            data: { settlementId: updated.id },
          },
        }),
        prisma.activity.create({
          data: {
            userId: actorId,
            groupId: updated.groupId,
            type: 'SETTLEMENT_CONFIRMED',
            message: `confirmed settlement of ₹${Number(updated.amount).toFixed(2)} from ${updated.payer.name}`,
          },
        }),
      ]);

      if (updated.groupId) {
        emitToGroup(updated.groupId, 'settlement:confirmed', updated);
      }
      emitToUser(updated.payerId, 'settlement:confirmed', updated);
      emitToUser(actorId, 'settlement:confirmed', updated);

      invalidateAndPrecomputeSimplifiedBalances([updated.payerId, actorId]);
    });
  } catch (error: any) {
    console.error('Confirm settlement error:', error);
    res.status(500).json({ success: false, error: 'Failed to confirm settlement.' });
  }
});

// PATCH /api/settlements/:id/reject — Reject a settlement
settlementRouter.patch('/:id/reject', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const updateResult = await prisma.settlement.updateMany({
      where: { id, payeeId: req.user!.id, status: 'PENDING' },
      data: { status: 'REJECTED' },
    });

    if (updateResult.count === 0) {
      res.status(404).json({ success: false, error: 'Settlement not found or already processed.' });
      return;
    }

    const updated = await prisma.settlement.findUnique({
      where: { id },
      include: {
        payer: { select: { id: true, name: true } },
        payee: { select: { id: true, name: true } },
      },
    });

    if (!updated) {
      res.status(404).json({ success: false, error: 'Settlement not found.' });
      return;
    }

    await bumpUserVersionAsync([updated.payerId, req.user!.id], updated.groupId);
    invalidateAndPrecomputeSimplifiedBalances([updated.payerId, req.user!.id]);

    res.json({ success: true, data: updated });
  } catch (error: any) {
    console.error('Reject settlement error:', error);
    res.status(500).json({ success: false, error: 'Failed to reject settlement.' });
  }
});

// DELETE /api/settlements/:id — Cancel pending settlement (Payer/Creator accountability)
settlementRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const settlement = await prisma.settlement.findFirst({
      where: { id, payerId: req.user!.id, status: 'PENDING' },
    });

    if (!settlement) {
      res.status(404).json({ success: false, error: 'Pending settlement not found or already processed.' });
      return;
    }

    const deleteResult = await prisma.settlement.deleteMany({
      where: { id, payerId: req.user!.id, status: 'PENDING' },
    });

    if (deleteResult.count === 0) {
      res.status(404).json({ success: false, error: 'Pending settlement not found or already processed.' });
      return;
    }

    await bumpUserVersionAsync([settlement.payerId, settlement.payeeId], settlement.groupId);
    invalidateAndPrecomputeSimplifiedBalances([settlement.payerId, settlement.payeeId]);

    res.json({ success: true, message: 'Settlement request cancelled successfully.' });
  } catch (error: any) {
    console.error('Cancel settlement error:', error);
    res.status(500).json({ success: false, error: 'Failed to cancel settlement.' });
  }
});
