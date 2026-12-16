import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLedgerBalanceMap,
  computeUserLedgerFromRecords,
  runGreedySimplification,
} from '../src/lib/balances';
import {
  computeCategorySpendFromExpenses,
  getPeriodDateRange,
} from '../src/routes/budget.routes';
import { buildDailyTrendsBuckets } from '../src/routes/dashboard.routes';
import { verifyReceiptExtraction } from '../src/lib/receiptScanner';

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('A1 — Shared Ledger Balances & Greedy Debt Simplification Property Tests', () => {
  it('conserves every participant net balance within ₹0.02 across 200 random zero-sum vectors', () => {
    const rand = mulberry32(20261216);

    for (let trial = 0; trial < 200; trial++) {
      const n = 2 + Math.floor(rand() * 14); // 2..15 participants
      const paise = new Array<number>(n).fill(0);
      let sumPaise = 0;

      for (let i = 0; i < n - 1; i++) {
        // Random net balance between -₹50,000.00 and +₹50,000.00
        const value = Math.floor((rand() * 2 - 1) * 5_000_000);
        paise[i] = value;
        sumPaise += value;
      }
      paise[n - 1] = -sumPaise;

      const entries = paise.map((p, idx) => ({
        user: { id: `u${idx}`, name: `User ${idx}`, avatarUrl: null as string | null },
        balance: Math.round(p) / 100,
      }));

      const transfers = runGreedySimplification(entries);

      assert.ok(
        transfers.length <= n - 1,
        `Trial ${trial}: expected <= ${n - 1} transfers, got ${transfers.length}`,
      );

      const reconstructed: Record<string, number> = {};
      for (const e of entries) reconstructed[e.user.id] = 0;

      for (const tx of transfers) {
        assert.ok(tx.amount > 0, `Trial ${trial}: transfer must be positive, got ${tx.amount}`);
        assert.notEqual(tx.from.id, tx.to.id, `Trial ${trial}: self-transfer forbidden`);
        // Debtor paying reduces their negative net (adds +amount), creditor receiving adds -amount
        reconstructed[tx.from.id] -= tx.amount;
        reconstructed[tx.to.id] += tx.amount;
      }

      for (const e of entries) {
        const diff = Math.abs(reconstructed[e.user.id] - e.balance);
        assert.ok(
          diff <= 0.02,
          `Trial ${trial} ${e.user.id}: expected ${e.balance}, reconstructed ${reconstructed[e.user.id]}, diff ${diff}`,
        );
      }
    }
  });

  it('reconciles expenses minus shares plus CONFIRMED settlements only (ignoring PENDING/REJECTED and solo expenses)', () => {
    const alice = { id: 'alice', name: 'Alice', avatarUrl: null };
    const bob = { id: 'bob', name: 'Bob', avatarUrl: null };
    const carol = { id: 'carol', name: 'Carol', avatarUrl: null };

    const expenses = [
      // Alice pays ₹1200 split between Bob (₹600) and Carol (₹600)
      {
        paidById: 'alice',
        paidBy: alice,
        shares: [
          { userId: 'bob', amount: 600, user: bob },
          { userId: 'carol', amount: 600, user: carol },
        ],
      },
      // Alice solo personal expense ₹250 (no debt)
      {
        paidById: 'alice',
        paidBy: alice,
        shares: [{ userId: 'alice', amount: 250, user: alice }],
      },
      // Deleted expense ignored even if passed in
      {
        paidById: 'bob',
        paidBy: bob,
        isDeleted: true,
        shares: [{ userId: 'alice', amount: 999, user: alice }],
      },
    ];

    const settlements = [
      // Bob settled ₹600 with Alice (CONFIRMED)
      { payerId: 'bob', payeeId: 'alice', amount: 600, status: 'CONFIRMED', payer: bob, payee: alice },
      // Carol has a PENDING ₹600 settlement (must NOT affect ledger)
      { payerId: 'carol', payeeId: 'alice', amount: 600, status: 'PENDING', payer: carol, payee: alice },
      // Carol has a REJECTED ₹300 settlement (must NOT affect ledger)
      { payerId: 'carol', payeeId: 'alice', amount: 300, status: 'REJECTED', payer: carol, payee: alice },
    ];

    const map = computeLedgerBalanceMap(expenses, settlements);
    assert.equal(map.alice, 600);
    assert.equal(map.bob, 0);
    assert.equal(map.carol, -600);

    const aliceLedger = computeUserLedgerFromRecords('alice', expenses, settlements);
    assert.equal(aliceLedger.totalOwing, 600);
    assert.equal(aliceLedger.totalOwed, 0);
    assert.equal(aliceLedger.netBalance, 600);
    assert.equal(aliceLedger.perCounterparty.length, 1);
    assert.equal(aliceLedger.perCounterparty[0].userId, 'carol');

    const bobLedger = computeUserLedgerFromRecords('bob', expenses, settlements);
    assert.equal(bobLedger.totalOwing, 0);
    assert.equal(bobLedger.totalOwed, 0);
    assert.equal(bobLedger.netBalance, 0);
  });
});

describe('A2 — IST Budget Period Boundaries & Personal Share Aggregation', () => {
  it('places 2026-10-01T00:30:00+05:30 inside October IST (not September UTC)', () => {
    const justAfterIstMidnight = new Date('2026-10-01T00:30:00+05:30'); // 2026-09-30T19:00:00.000Z in UTC

    const octRange = getPeriodDateRange('MONTHLY', undefined, justAfterIstMidnight);
    assert.equal(octRange.start.toISOString(), '2026-09-30T18:30:00.000Z');
    assert.equal(octRange.end.toISOString(), '2026-10-31T18:29:59.999Z');
    assert.ok(justAfterIstMidnight >= octRange.start && justAfterIstMidnight <= octRange.end);

    const sepRange = getPeriodDateRange('MONTHLY', { year: 2026, month: 8 });
    assert.equal(sepRange.start.toISOString(), '2026-08-31T18:30:00.000Z');
    assert.equal(sepRange.end.toISOString(), '2026-09-30T18:29:59.999Z');
    assert.ok(justAfterIstMidnight > sepRange.end);

    // Quarterly: Oct 1 00:30 IST is Q4 (Oct-Dec IST), not Q3
    const q4Range = getPeriodDateRange('QUARTERLY', undefined, justAfterIstMidnight);
    assert.equal(q4Range.start.toISOString(), '2026-09-30T18:30:00.000Z');
    assert.equal(q4Range.end.toISOString(), '2026-12-31T18:29:59.999Z');

    // Weekly: Thu Oct 1 2026 IST week starts Sun Sep 27 00:00 IST, ends Sat Oct 3 23:59:59.999 IST
    const weekRange = getPeriodDateRange('WEEKLY', undefined, justAfterIstMidnight);
    assert.equal(weekRange.start.toISOString(), '2026-09-26T18:30:00.000Z');
    assert.equal(weekRange.end.toISOString(), '2026-10-03T18:29:59.999Z');

    // Yearly: Jan 1 00:00 IST to Dec 31 23:59:59.999 IST
    const yearRange = getPeriodDateRange('YEARLY', undefined, justAfterIstMidnight);
    assert.equal(yearRange.start.toISOString(), '2025-12-31T18:30:00.000Z');
    assert.equal(yearRange.end.toISOString(), '2026-12-31T18:29:59.999Z');
  });

  it('aggregates Dinner ₹120 Food & Dining personal share accurately', () => {
    const catMap = computeCategorySpendFromExpenses('user-1', [
      // Split dinner where friend paid ₹240 and user-1's share is ₹120
      {
        category: 'FOOD',
        amount: 240,
        paidById: 'friend-1',
        shares: [
          { userId: 'user-1', amount: 120 },
          { userId: 'friend-1', amount: 120 },
        ],
      },
      // Separate expense user-1 paid 100% for friend-2 (must NOT inflate user-1 Food budget)
      {
        category: 'FOOD',
        amount: 500,
        paidById: 'user-1',
        shares: [{ userId: 'friend-2', amount: 500 }],
      },
    ]);

    assert.equal(catMap.get('FOOD'), 120);

    // Solo expense without share rows falls back to paid amount
    const soloMap = computeCategorySpendFromExpenses('user-1', [
      { category: 'FOOD', amount: 120, paidById: 'user-1', shares: [] },
    ]);
    assert.equal(soloMap.get('FOOD'), 120);
  });
});

describe('A4 — Analytics Bucket Aggregation', () => {
  it('sums all days inside multi-day buckets so cumulative final value equals headline total', () => {
    const now = new Date(2026, 9, 15, 12, 0, 0);
    const toKey = (offsetDaysAgo: number) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offsetDaysAgo);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };

    // With 365 days, step = ceil(365/30) = 13. Place spends on consecutive non-boundary days too.
    const dailySpendMap: Record<string, number> = {
      [toKey(0)]: 100.25,
      [toKey(1)]: 250.5,
      [toKey(2)]: 49.25,
      [toKey(14)]: 300,
      [toKey(15)]: 200,
      [toKey(16)]: 100,
      [toKey(200)]: 500,
      [toKey(364)]: 75,
    };

    const headlineTotal = Object.values(dailySpendMap).reduce((sum, v) => sum + v, 0);
    const buckets = buildDailyTrendsBuckets(365, now, dailySpendMap);

    assert.ok(buckets.length > 1);
    const summedBuckets = Math.round(buckets.reduce((s, b) => s + b.amount, 0) * 100) / 100;
    const finalCumulative = buckets[buckets.length - 1].cumulative;

    assert.equal(summedBuckets, headlineTotal);
    assert.equal(finalCumulative, headlineTotal);
  });
});

describe('R2 & R4 — Receipt Scanner Round-Off Tolerance & Review Draft', () => {
  const baseReceipt = {
    isReceipt: true,
    overallConfidence: 'HIGH' as const,
    merchantName: 'Chai Point',
    date: '2026-10-01',
    currency: 'INR',
    category: 'FOOD' as const,
    subtotal: 40,
    taxTotal: 0,
    tipOrServiceCharge: 0,
    discount: 0,
    grandTotal: 40,
    lineItems: [
      { name: 'Masala Chai', quantity: 2, unitPrice: 20, totalPrice: 40, confidence: 'HIGH' as const },
    ],
    unreadableReasons: [],
  };

  it('R4: uses strict 0.05 tolerance when roundOff is absent/zero and proportional tolerance when roundOff is explicit', () => {
    // Missing roundOff: ₹1.50 gap on ₹40 chai bill MUST fail strict 0.05 gate
    const wideWithoutRoundOff = verifyReceiptExtraction({
      ...baseReceipt,
      roundOff: null,
      grandTotal: 41.5,
    });
    assert.equal(wideWithoutRoundOff.ok, false);
    if (!wideWithoutRoundOff.ok) {
      assert.equal(wideWithoutRoundOff.canReview, true);
      assert.ok(wideWithoutRoundOff.draft);
      assert.ok(wideWithoutRoundOff.draft.uncertainFields.includes('grandTotal'));
    }

    // Missing roundOff: tiny float rounding (0.04 <= 0.05) still passes
    const tinyFloat = verifyReceiptExtraction({
      ...baseReceipt,
      roundOff: 0,
      grandTotal: 40.04,
    });
    assert.equal(tinyFloat.ok, true);

    // Explicit non-zero roundOff: reconciled total passes
    const explicitRoundOffExact = verifyReceiptExtraction({
      ...baseReceipt,
      subtotal: 100,
      taxTotal: 5,
      roundOff: -0.4,
      grandTotal: 104.6,
      lineItems: [
        { name: 'Combo', quantity: 1, unitPrice: 100, totalPrice: 100, confidence: 'HIGH' as const },
      ],
    });
    assert.equal(explicitRoundOffExact.ok, true);
    if (explicitRoundOffExact.ok) {
      assert.equal(explicitRoundOffExact.data.roundOff, -0.4);
    }

    // Explicit non-zero roundOff: proportional grandTotal tolerance max(1, 0.5% of total) capped at ₹2
    const explicitWithinProp = verifyReceiptExtraction({
      ...baseReceipt,
      subtotal: 100,
      roundOff: 0.4,
      grandTotal: 100.8, // diff 0.40 <= 1.00
      lineItems: [
        { name: 'Meal', quantity: 1, unitPrice: 100.4, totalPrice: 100.4, confidence: 'HIGH' as const }, // diff 0.40 <= 0.50
      ],
    });
    assert.equal(explicitWithinProp.ok, true);

    // Explicit non-zero roundOff: gap exceeding proportional tolerance still fails
    const explicitExceedsProp = verifyReceiptExtraction({
      ...baseReceipt,
      subtotal: 100,
      roundOff: 0.4,
      grandTotal: 103, // diff 2.60 > 1.00
      lineItems: [
        { name: 'Meal', quantity: 1, unitPrice: 100, totalPrice: 100, confidence: 'HIGH' as const },
      ],
    });
    assert.equal(explicitExceedsProp.ok, false);
  });

  it('R2: returns canReview: true with draft & uncertainFields for partial-confidence receipts, and canReview: false for non-receipts or empty failures', () => {
    const partial = verifyReceiptExtraction({
      ...baseReceipt,
      overallConfidence: 'MEDIUM',
      unreadableReasons: ['Tax line slightly faded'],
      taxTotal: 2,
      grandTotal: 42,
      lineItems: [
        { name: 'Masala Chai', quantity: 2, unitPrice: 20, totalPrice: 40, confidence: 'MEDIUM' as const },
      ],
    });
    assert.equal(partial.ok, false);
    if (!partial.ok) {
      assert.equal(partial.canReview, true);
      assert.ok(partial.draft);
      assert.equal(partial.draft.merchantName, 'Chai Point');
      assert.equal(partial.draft.grandTotal, 42);
      assert.ok(partial.draft.uncertainFields.includes('taxTotal'));
      assert.ok(partial.draft.uncertainFields.includes('lineItems'));
      assert.ok(partial.draft.uncertainFields.includes('grandTotal'));
    }

    const nonReceipt = verifyReceiptExtraction({
      ...baseReceipt,
      isReceipt: false,
      overallConfidence: 'LOW',
      unreadableReasons: ['Not a bill'],
    });
    assert.equal(nonReceipt.ok, false);
    if (!nonReceipt.ok) {
      assert.equal(nonReceipt.canReview, false);
      assert.equal(nonReceipt.draft, undefined);
    }

    const emptyReceipt = verifyReceiptExtraction({
      ...baseReceipt,
      grandTotal: null,
      subtotal: null,
      lineItems: [],
      overallConfidence: 'LOW',
    });
    assert.equal(emptyReceipt.ok, false);
    if (!emptyReceipt.ok) {
      assert.equal(emptyReceipt.canReview, false);
      assert.equal(emptyReceipt.draft, undefined);
    }

    const invalidSchema = verifyReceiptExtraction({ totally: 'invalid' });
    assert.equal(invalidSchema.ok, false);
    if (!invalidSchema.ok) {
      assert.equal(invalidSchema.canReview, false);
      assert.equal(invalidSchema.draft, undefined);
    }
  });
});
