import { describe, it, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import jwt from 'jsonwebtoken';
import { Prisma } from '@prisma/client';
import prisma from '../src/lib/prisma';
import appCache from '../src/lib/cache';
import { settlementRouter } from '../src/routes/settlement.routes';
import { expenseRouter } from '../src/routes/expense.routes';
import { dashboardRouter } from '../src/routes/dashboard.routes';
import { notFoundHandler, errorHandler } from '../src/middleware/errorHandler';

const USER_A = '11111111-1111-4111-8111-111111111111';
const USER_B = '22222222-2222-4222-8222-222222222222';
const GROUP_1 = '33333333-3333-4333-8333-333333333333';
const EXPENSE_1 = '44444444-4444-4444-8444-444444444444';
const TEST_SECRET = 'test-track1-hs256-secret';

const userRecords: Record<string, { id: string; name: string; avatarUrl: string | null }> = {
  [USER_A]: { id: USER_A, name: 'Alice', avatarUrl: 'https://example.com/a.png' },
  [USER_B]: { id: USER_B, name: 'Bob', avatarUrl: 'https://example.com/b.png' },
};

function signToken(userId: string, email: string): string {
  return jwt.sign({ sub: `sub-${userId}`, email }, TEST_SECRET, {
    algorithm: 'HS256',
    expiresIn: '1h',
  });
}

function flushImmediate(): Promise<void> {
  return new Promise((resolve) => setImmediate(() => setImmediate(resolve)));
}

describe('Track 1 — Settlement Idempotency, Race Safety & Regression Tests', () => {
  let server: http.Server;
  let baseUrl: string;
  let tokenA: string;
  let tokenB: string;
  let prevJwtSecret: string | undefined;

  let settlementRows: any[] = [];
  let notificationRows: any[] = [];
  let activityRows: any[] = [];
  let createCalls = 0;
  let seq = 0;
  let groupRequireConfirm = false;

  const originals = {
    settlementFindFirst: prisma.settlement.findFirst,
    settlementFindUnique: prisma.settlement.findUnique,
    settlementFindMany: prisma.settlement.findMany,
    settlementCreate: prisma.settlement.create,
    settlementUpdateMany: prisma.settlement.updateMany,
    groupMemberFindMany: prisma.groupMember.findMany,
    groupFindUnique: prisma.group.findUnique,
    notificationCreate: prisma.notification.create,
    activityCreate: prisma.activity.create,
    expenseFindMany: prisma.expense.findMany,
    expenseFindFirst: prisma.expense.findFirst,
    cacheGetSync: appCache.getSync.bind(appCache),
    cacheGet: appCache.get.bind(appCache),
    cacheSet: appCache.set.bind(appCache),
  };

  let simulatedL2 = new Map<string, any>();
  let disableL1ReadForIdem = false;

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = TEST_SECRET;

    tokenA = signToken(USER_A, 'alice@example.com');
    tokenB = signToken(USER_B, 'bob@example.com');

    (appCache as any).getSync = (key: string) => {
      if (disableL1ReadForIdem && key.startsWith('idempotent:')) return null;
      return originals.cacheGetSync(key);
    };
    (appCache as any).get = async (key: string) => {
      const l1 = (appCache as any).getSync(key);
      if (l1 !== null) return l1;
      if (key.startsWith('idempotent:') && simulatedL2.has(key)) {
        return simulatedL2.get(key);
      }
      return null;
    };
    (appCache as any).set = (key: string, data: any, ttlMs?: number) => {
      if (key.startsWith('idempotent:')) {
        simulatedL2.set(key, data);
      }
      return originals.cacheSet(key, data, ttlMs);
    };

    (prisma.settlement as any).findFirst = async ({ where }: any) => {
      const matches = settlementRows.filter((row) => {
        if (where.payerId && row.payerId !== where.payerId) return false;
        if (where.payeeId && row.payeeId !== where.payeeId) return false;
        if ('groupId' in where && row.groupId !== where.groupId) return false;
        if (where.amount !== undefined && Number(row.amount) !== Number(where.amount)) return false;
        if (where.status?.in && !where.status.in.includes(row.status)) return false;
        if (where.createdAt?.gte && new Date(row.createdAt) < new Date(where.createdAt.gte)) return false;
        return true;
      });
      matches.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      return matches[0] || null;
    };

    (prisma.settlement as any).findUnique = async ({ where }: any) => {
      return settlementRows.find((r) => r.id === where.id) || null;
    };

    (prisma.settlement as any).findMany = async () => [];

    (prisma.settlement as any).create = async ({ data }: any) => {
      createCalls += 1;
      await new Promise((r) => setTimeout(r, 15));
      seq += 1;
      const id = `55555555-5555-4555-8555-${String(seq).padStart(12, '0')}`;
      const row = {
        id,
        groupId: data.groupId ?? null,
        payerId: data.payerId,
        payeeId: data.payeeId,
        amount: data.amount instanceof Prisma.Decimal ? data.amount : new Prisma.Decimal(data.amount),
        currency: data.currency,
        notes: data.notes ?? null,
        status: data.status,
        settledAt: data.settledAt ?? null,
        createdAt: new Date(),
        updatedAt: new Date(),
        payer: userRecords[data.payerId],
        payee: userRecords[data.payeeId],
        group: data.groupId ? { id: data.groupId, name: 'Test Group' } : null,
      };
      settlementRows.push(row);
      return row;
    };

    (prisma.settlement as any).updateMany = async ({ where, data }: any) => {
      let count = 0;
      for (const row of settlementRows) {
        if (
          row.id === where.id &&
          (!where.payeeId || row.payeeId === where.payeeId) &&
          (!where.status || row.status === where.status)
        ) {
          Object.assign(row, data, { updatedAt: new Date() });
          count += 1;
        }
      }
      return { count };
    };

    (prisma.groupMember as any).findMany = async () => [{ userId: USER_A }, { userId: USER_B }];
    (prisma.group as any).findUnique = async () => ({
      description: `Trip\n<!--fs_meta:${JSON.stringify({ requireSettlementConfirmation: groupRequireConfirm })}-->`,
    });

    (prisma.notification as any).create = async ({ data }: any) => {
      const n = { id: `notif-${notificationRows.length + 1}`, ...data, createdAt: new Date() };
      notificationRows.push(n);
      return n;
    };

    (prisma.activity as any).create = async ({ data }: any) => {
      const a = { id: `act-${activityRows.length + 1}`, ...data, createdAt: new Date() };
      activityRows.push(a);
      return a;
    };

    (prisma.expense as any).findMany = async () => [];
    (prisma.expense as any).findFirst = async () => null;

    const app = express();
    app.use(express.json());
    app.use('/api/settlements', settlementRouter);
    app.use('/api/expenses', expenseRouter);
    app.use('/api/dashboard', dashboardRouter);
    app.use(notFoundHandler);
    app.use(errorHandler);

    await new Promise<void>((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });
  });

  beforeEach(() => {
    settlementRows = [];
    notificationRows = [];
    activityRows = [];
    createCalls = 0;
    seq = 0;
    groupRequireConfirm = false;
    disableL1ReadForIdem = false;
    simulatedL2.clear();
    appCache.clear();
    appCache.setLocal(`user:sub:sub-${USER_A}`, { id: USER_A, email: 'alice@example.com', supabaseId: `sub-${USER_A}` }, 60_000);
    appCache.setLocal(`user:sub:sub-${USER_B}`, { id: USER_B, email: 'bob@example.com', supabaseId: `sub-${USER_B}` }, 60_000);
  });

  after(async () => {
    process.env.JWT_SECRET = prevJwtSecret;
    (prisma.settlement as any).findFirst = originals.settlementFindFirst;
    (prisma.settlement as any).findUnique = originals.settlementFindUnique;
    (prisma.settlement as any).findMany = originals.settlementFindMany;
    (prisma.settlement as any).create = originals.settlementCreate;
    (prisma.settlement as any).updateMany = originals.settlementUpdateMany;
    (prisma.groupMember as any).findMany = originals.groupMemberFindMany;
    (prisma.group as any).findUnique = originals.groupFindUnique;
    (prisma.notification as any).create = originals.notificationCreate;
    (prisma.activity as any).create = originals.activityCreate;
    (prisma.expense as any).findMany = originals.expenseFindMany;
    (prisma.expense as any).findFirst = originals.expenseFindFirst;
    (appCache as any).getSync = originals.cacheGetSync;
    (appCache as any).get = originals.cacheGet;
    (appCache as any).set = originals.cacheSet;
    appCache.clear();

    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('replays same Idempotency-Key from L2 cache even on L1 miss', async () => {
    const body = { payeeId: USER_B, amount: 500, currency: 'INR' };

    const res1 = await fetch(`${baseUrl}/api/settlements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
        'Idempotency-Key': 'same-key-001',
      },
      body: JSON.stringify(body),
    });
    assert.equal(res1.status, 201);
    const json1 = (await res1.json()) as any;
    assert.equal(json1.success, true);
    assert.equal(createCalls, 1);

    // Simulate a different container/worker hitting L2 cache only
    disableL1ReadForIdem = true;
    const res2 = await fetch(`${baseUrl}/api/settlements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
        'Idempotency-Key': 'same-key-001',
      },
      body: JSON.stringify(body),
    });
    assert.equal(res2.status, 200);
    const json2 = (await res2.json()) as any;
    assert.equal(json2.idempotent, true);
    assert.equal(json2.data.id, json1.data.id);
    assert.equal(createCalls, 1);
  });

  it('prevents duplicate settlement with DIFFERENT Idempotency-Keys within 15s (sequential and concurrent)', async () => {
    const body = { payeeId: USER_B, amount: 750, currency: 'INR' };

    // Concurrent double-tap with distinct keys
    const [r1, r2] = await Promise.all([
      fetch(`${baseUrl}/api/settlements`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`,
          'Idempotency-Key': 'tap-alpha-1',
        },
        body: JSON.stringify(body),
      }),
      fetch(`${baseUrl}/api/settlements`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`,
          'Idempotency-Key': 'tap-beta-2',
        },
        body: JSON.stringify(body),
      }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [200, 201]);
    const [j1, j2] = [(await r1.json()) as any, (await r2.json()) as any];
    assert.equal(j1.data.id, j2.data.id);
    const deduped = [j1, j2].find((j) => j.duplicatePrevented === true);
    assert.ok(deduped, 'Expected duplicatePrevented: true on coalesced request');
    assert.equal(deduped.idempotent, true);
    assert.equal(createCalls, 1);

    // Sequential retry with a third distinct key inside 15s window hits DB guard
    const r3 = await fetch(`${baseUrl}/api/settlements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
        'Idempotency-Key': 'tap-gamma-3',
      },
      body: JSON.stringify(body),
    });
    assert.equal(r3.status, 200);
    const j3 = (await r3.json()) as any;
    assert.equal(j3.idempotent, true);
    assert.equal(j3.duplicatePrevented, true);
    assert.equal(j3.data.id, j1.data.id);
    assert.equal(j3.data.payer.avatarUrl, userRecords[USER_A].avatarUrl);
    assert.equal(j3.data.payee.avatarUrl, userRecords[USER_B].avatarUrl);
    assert.equal(createCalls, 1);
  });

  it('allows different amounts and reverse direction within 15s', async () => {
    const first = await fetch(`${baseUrl}/api/settlements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
        'Idempotency-Key': 'amt-500',
      },
      body: JSON.stringify({ payeeId: USER_B, amount: 500, currency: 'INR' }),
    });
    assert.equal(first.status, 201);

    const diffAmount = await fetch(`${baseUrl}/api/settlements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
        'Idempotency-Key': 'amt-600',
      },
      body: JSON.stringify({ payeeId: USER_B, amount: 600, currency: 'INR' }),
    });
    assert.equal(diffAmount.status, 201);

    const reverseDir = await fetch(`${baseUrl}/api/settlements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
        'Idempotency-Key': 'rev-500',
      },
      body: JSON.stringify({ payeeId: USER_A, amount: 500, currency: 'INR' }),
    });
    assert.equal(reverseDir.status, 201);

    assert.equal(createCalls, 3);
  });

  it('handles race-safe confirm and populates actionable notification deep-link URLs', async () => {
    groupRequireConfirm = true;
    const createRes = await fetch(`${baseUrl}/api/settlements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
        'Idempotency-Key': 'confirm-test-1',
      },
      body: JSON.stringify({ groupId: GROUP_1, payeeId: USER_B, amount: 300, currency: 'INR' }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()) as any;
    assert.equal(created.data.status, 'PENDING');
    await flushImmediate();

    assert.equal(notificationRows.length, 1);
    assert.equal(notificationRows[0].data.url, '/settlements?tab=incoming');
    assert.equal(notificationRows[0].data.settlementId, created.data.id);
    assert.equal(notificationRows[0].data.groupId, GROUP_1);

    // Concurrent double-confirm by payee B
    const [c1, c2] = await Promise.all([
      fetch(`${baseUrl}/api/settlements/${created.data.id}/confirm`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenB}` },
      }),
      fetch(`${baseUrl}/api/settlements/${created.data.id}/confirm`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenB}` },
      }),
    ]);

    assert.deepEqual([c1.status, c2.status].sort(), [200, 404]);
    await flushImmediate();

    // Only one confirmation notification emitted
    assert.equal(notificationRows.length, 2);
    assert.equal(notificationRows[1].type, 'SETTLEMENT_CONFIRMED');
    assert.equal(notificationRows[1].data.url, '/settlements?tab=history');
    assert.equal(notificationRows[1].data.settlementId, created.data.id);
    assert.equal(notificationRows[1].data.groupId, GROUP_1);
  });

  it('reject includes payer/payee avatarUrl and is race-safe', async () => {
    groupRequireConfirm = true;
    const createRes = await fetch(`${baseUrl}/api/settlements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
        'Idempotency-Key': 'reject-test-1',
      },
      body: JSON.stringify({ groupId: GROUP_1, payeeId: USER_B, amount: 250, currency: 'INR' }),
    });
    const created = (await createRes.json()) as any;

    const [rj1, rj2] = await Promise.all([
      fetch(`${baseUrl}/api/settlements/${created.data.id}/reject`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenB}` },
      }),
      fetch(`${baseUrl}/api/settlements/${created.data.id}/reject`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokenB}` },
      }),
    ]);

    assert.deepEqual([rj1.status, rj2.status].sort(), [200, 404]);
    const winner = rj1.status === 200 ? ((await rj1.json()) as any) : ((await rj2.json()) as any);
    assert.equal(winner.data.payer.avatarUrl, userRecords[USER_A].avatarUrl);
    assert.equal(winner.data.payee.avatarUrl, userRecords[USER_B].avatarUrl);
  });

  it('GET /api/expenses/:id includes group.currency and dashboard /analytics sorts topCategory descending', async () => {
    let capturedExpenseInclude: any = null;
    (prisma.expense as any).findFirst = async (args: any) => {
      capturedExpenseInclude = args?.include;
      return {
        id: EXPENSE_1,
        description: 'Flight',
        amount: new Prisma.Decimal(12000),
        currency: 'USD',
        groupId: GROUP_1,
        paidById: USER_A,
        createdById: USER_A,
        isDeleted: false,
        paidBy: { ...userRecords[USER_A], email: 'alice@example.com', username: 'alice' },
        createdBy: { ...userRecords[USER_A], username: 'alice' },
        shares: [],
        group: { id: GROUP_1, name: 'NYC Trip', currency: 'USD' },
      };
    };

    const expRes = await fetch(`${baseUrl}/api/expenses/${EXPENSE_1}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(expRes.status, 200);
    assert.equal(capturedExpenseInclude?.group?.select?.currency, true);
    const expJson = (await expRes.json()) as any;
    assert.equal(expJson.data.group.currency, 'USD');

    const now = new Date();
    (prisma.expense as any).findMany = async () => [
      { id: 'e1', category: 'FOOD', amount: new Prisma.Decimal(100), date: now, shares: [{ userId: USER_A, amount: new Prisma.Decimal(100) }] },
      { id: 'e2', category: 'RENT', amount: new Prisma.Decimal(900), date: now, shares: [{ userId: USER_A, amount: new Prisma.Decimal(900) }] },
    ];

    const analyticsRes = await fetch(`${baseUrl}/api/dashboard/analytics`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert.equal(analyticsRes.status, 200);
    const analyticsJson = (await analyticsRes.json()) as any;
    assert.equal(analyticsJson.data.categoryBreakdown[0].category, 'RENT');
    assert.equal(analyticsJson.data.categoryBreakdown[0].percentage, 90);
    assert.equal(analyticsJson.data.categoryBreakdown[1].category, 'FOOD');
    assert.equal(analyticsJson.data.categoryBreakdown[1].percentage, 10);
    assert.ok(analyticsJson.data.insights[0].title.includes('RENT'));
  });
});
