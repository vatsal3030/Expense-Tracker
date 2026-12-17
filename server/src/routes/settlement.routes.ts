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
import { computeLedgerBalanceMap, computeUserLedgerFromRecords, runGreedySimplification } from '../lib/balances';

export const settlementRouter = Router();
settlementRouter.use(authenticate);
settlementRouter.param('id', validateUuidParam('id'));

const DUPLICATE_SETTLEMENT_WINDOW_MS = 15_000;
const SETTLEMENT_INCLUDE = {
  payer: { select: { id: true, name: true, avatarUrl: true } },
  payee: { select: { id: true, name: true, avatarUrl: true } },
  group: { select: { id: true, name: true } },
} as const;
const inFlightSettlementCreates = new Map<string, Promise<any>>();

type SettlementCreateOutcome =
  | { kind: 'created'; settlement: any }
  | { kind: 'duplicate'; settlement: any }
  | { kind: 'conflict'; error: string }
  | { kind: 'bad_request'; error: string };

async function executeSettlementTx<T>(fn: (tx: typeof prisma) => Promise<T>): Promise<T> {
  const runTx = (prisma as any).$transaction;
  if (typeof runTx !== 'function') {
    return fn(prisma);
  }
  const MAX_ATTEMPTS = 3;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      return await runTx.call(prisma, fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (err: any) {
      const isSerializationConflict =
        err?.code === 'P2034' ||
        err?.code === '40001' ||
        (typeof err?.message === 'string' && /could not serialize|deadlock/i.test(err.message));
      if (isSerializationConflict && attempt < MAX_ATTEMPTS) {
        await new Promise((r) => setTimeout(r, 25 * attempt));
        continue;
      }
      throw err;
    }
  }
  throw new Error('Settlement transaction failed after retries.');
}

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
      const cachedSettlement =
        appCache.getSync(`idempotent:${idempotencyKey}`) ||
        (await appCache.get(`idempotent:${idempotencyKey}`));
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

      const decimalAmount = new Prisma.Decimal(amount);
      const normalizedGroupId = groupId || null;
      const duplicateTupleKey = `${effectivePayerId}:${payeeId}:${normalizedGroupId || 'none'}:${decimalAmount.toFixed(2)}`;

      // Coalesce concurrent rapid double-taps even when clients send distinct Idempotency-Keys
      const activeCreate = inFlightSettlementCreates.get(duplicateTupleKey);
      if (activeCreate) {
        const pendingResult = await activeCreate;
        if (pendingResult) {
          appCache.set(`idempotent:${idempotencyKey}`, pendingResult, DUPLICATE_SETTLEMENT_WINDOW_MS);
          res.status(200).json({
            success: true,
            data: pendingResult,
            idempotent: true,
            duplicatePrevented: true,
          });
          return;
        }
      }

      const dedupOrCreate: Promise<SettlementCreateOutcome> = executeSettlementTx(async (tx) => {
        const existing = await tx.settlement.findFirst({
          where: {
            payerId: effectivePayerId,
            payeeId,
            groupId: normalizedGroupId,
            amount: decimalAmount,
            status: { in: ['PENDING', 'CONFIRMED'] },
            createdAt: { gte: new Date(Date.now() - DUPLICATE_SETTLEMENT_WINDOW_MS) },
          },
          include: SETTLEMENT_INCLUDE,
          orderBy: { createdAt: 'desc' },
        });
        if (existing) {
          return { kind: 'duplicate', settlement: existing };
        }

        // Verify legitimate outstanding balance in the requested direction under Serializable isolation
        const expenseWhere = normalizedGroupId
          ? { groupId: normalizedGroupId, isDeleted: false }
          : {
              isDeleted: false,
              OR: [
                { paidById: { in: [effectivePayerId, payeeId] } },
                { shares: { some: { userId: { in: [effectivePayerId, payeeId] } } } },
              ],
            };
        const activeStatuses: Array<'CONFIRMED' | 'PENDING'> = ['CONFIRMED', 'PENDING'];
        const settlementWhere = normalizedGroupId
          ? { groupId: normalizedGroupId, status: { in: activeStatuses } }
          : {
              status: { in: activeStatuses },
              OR: [
                { payerId: { in: [effectivePayerId, payeeId] } },
                { payeeId: { in: [effectivePayerId, payeeId] } },
              ],
            };

        const [scopeExpenses, scopeSettlements] = await Promise.all([
          tx.expense.findMany({
            where: expenseWhere,
            select: {
              paidById: true,
              shares: { select: { userId: true, amount: true } },
            },
          }),
          tx.settlement.findMany({
            where: settlementWhere,
            select: {
              payerId: true,
              payeeId: true,
              amount: true,
              status: true,
            },
          }),
        ]);

        const confirmedSettlements = scopeSettlements.filter((s) => s.status === 'CONFIRMED');
        const payerLedger = computeUserLedgerFromRecords(
          effectivePayerId,
          scopeExpenses,
          confirmedSettlements
        );
        const directCounterparty = payerLedger.perCounterparty.find((c) => c.userId === payeeId);
        const pairwiseOwed =
          directCounterparty && directCounterparty.balance < 0
            ? Math.abs(directCounterparty.balance)
            : 0;

        const ledgerBalanceMap = computeLedgerBalanceMap(scopeExpenses, confirmedSettlements);
        const ledgerParticipants = new Set<string>([effectivePayerId, payeeId]);
        for (const exp of scopeExpenses) {
          ledgerParticipants.add(exp.paidById);
          for (const sh of exp.shares) ledgerParticipants.add(sh.userId);
        }
        for (const st of confirmedSettlements) {
          ledgerParticipants.add(st.payerId);
          ledgerParticipants.add(st.payeeId);
        }
        const simplifiedTransfers = runGreedySimplification(
          Array.from(ledgerParticipants).map((uid) => ({
            user: { id: uid, name: uid },
            balance: Math.round((ledgerBalanceMap[uid] || 0) * 100) / 100,
          }))
        );
        const simplifiedMatch = simplifiedTransfers.find(
          (t) => t.from.id === effectivePayerId && t.to.id === payeeId
        );
        const simplifiedOwed = simplifiedMatch ? simplifiedMatch.amount : 0;

        const grossOwed = Math.max(pairwiseOwed, simplifiedOwed);
        const pendingSameDirection = scopeSettlements
          .filter(
            (s) =>
              s.status === 'PENDING' &&
              s.payerId === effectivePayerId &&
              s.payeeId === payeeId
          )
          .reduce((sum, s) => sum + Number(s.amount || 0), 0);
        const remainingOwed = Math.max(0, Math.round((grossOwed - pendingSameDirection) * 100) / 100);

        if (remainingOwed <= 0.005) {
          return {
            kind: 'conflict',
            error: 'Balance is already settled or covered by a pending settlement.',
          };
        }

        if (Number(amount) > remainingOwed + 0.05) {
          return {
            kind: 'bad_request',
            error: `Settlement amount ₹${Number(amount).toFixed(2)} exceeds remaining owed balance ₹${remainingOwed.toFixed(2)}.`,
          };
        }

        const created = await tx.settlement.create({
          data: {
            groupId: normalizedGroupId,
            payerId: effectivePayerId,
            payeeId,
            amount: decimalAmount,
            currency,
            notes,
            status: autoConfirm ? 'CONFIRMED' : 'PENDING',
            settledAt: autoConfirm ? new Date() : null,
          },
          include: SETTLEMENT_INCLUDE,
        });
        return { kind: 'created', settlement: created };
      });

      const storedPromise = dedupOrCreate.then(
        (r) => (r.kind === 'created' || r.kind === 'duplicate' ? r.settlement : null),
        () => null
      );
      inFlightSettlementCreates.set(duplicateTupleKey, storedPromise);

      let createOutcome: SettlementCreateOutcome;
      try {
        createOutcome = await dedupOrCreate;
      } finally {
        if (inFlightSettlementCreates.get(duplicateTupleKey) === storedPromise) {
          inFlightSettlementCreates.delete(duplicateTupleKey);
        }
      }

      if (createOutcome.kind === 'conflict') {
        res.status(409).json({ success: false, error: createOutcome.error });
        return;
      }

      if (createOutcome.kind === 'bad_request') {
        res.status(400).json({ success: false, error: createOutcome.error });
        return;
      }

      const settlement = createOutcome.settlement;
      if (createOutcome.kind === 'duplicate') {
        appCache.set(`idempotent:${idempotencyKey}`, settlement, DUPLICATE_SETTLEMENT_WINDOW_MS);
        res.status(200).json({
          success: true,
          data: settlement,
          idempotent: true,
          duplicatePrevented: true,
        });
        return;
      }

      const actorId = req.user!.id;
      appCache.set(`idempotent:${idempotencyKey}`, settlement, DUPLICATE_SETTLEMENT_WINDOW_MS);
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
              data: {
                settlementId: settlement.id,
                groupId: normalizedGroupId,
                url: autoConfirm ? '/settlements?tab=history' : '/settlements?tab=incoming',
              },
            },
          }),
          prisma.activity.create({
            data: {
              userId: actorId,
              groupId: normalizedGroupId,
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

        invalidateAndPrecomputeSimplifiedBalances([actorId, effectivePayerId, payeeId]);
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

    // Map net balances across all counterparties via shared ledger helper
    const userMap = new Map<string, { id: string; name: string; avatarUrl: string | null }>();

    for (const exp of expenses) {
      userMap.set(exp.paidById, exp.paidBy);
      for (const share of exp.shares) {
        userMap.set(share.userId, share.user);
      }
    }

    for (const set of settlements) {
      userMap.set(set.payerId, set.payer);
      userMap.set(set.payeeId, set.payee);
    }

    const balanceMap = computeLedgerBalanceMap(expenses, settlements);

    const balances = Array.from(userMap.values()).map((u) => ({
      user: u,
      balance: Math.round((balanceMap[u.id] || 0) * 100) / 100,
    }));

    // Splitwise Min-Cash-Flow Greedy Algorithm (shared helper matching simplifyDebts semantics)
    const simplifiedDebts = runGreedySimplification(balances);
    const dustCount = simplifiedDebts.filter((d) => d.amount < 1).length;

    const responseData = {
      balances,
      simplifiedDebts,
      currentUserBalance: Math.round((balanceMap[currentUserId] || 0) * 100) / 100,
      savingsCount: Math.max(0, expenses.length - simplifiedDebts.length),
      scope: 'CROSS_GROUP_SIMPLIFIED',
      dustCount,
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
            data: {
              settlementId: updated.id,
              groupId: updated.groupId || null,
              url: '/settlements?tab=history',
            },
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
        payer: { select: { id: true, name: true, avatarUrl: true } },
        payee: { select: { id: true, name: true, avatarUrl: true } },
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
