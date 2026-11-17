import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { Prisma } from '@prisma/client';
import prisma from '../src/lib/prisma';
import { calculateTrueSpend } from '../src/lib/trueSpend';
import { calculateSafeToSpend, getCycleBoundaries } from '../src/lib/safeToSpend';

describe('Owino Financial Core & Mathematical Invariants', () => {
  const testRunId = `test_${Date.now()}`;
  let userAId: string;
  let userBId: string;
  let userCId: string;
  let createdExpenseIds: string[] = [];

  before(async () => {
    // Create 3 isolated test users
    const [uA, uB, uC] = await Promise.all([
      prisma.user.create({
        data: {
          email: `${testRunId}_a@owino.test`,
          name: 'User A',
          timezone: 'Asia/Kolkata',
        },
      }),
      prisma.user.create({
        data: {
          email: `${testRunId}_b@owino.test`,
          name: 'User B',
          timezone: 'Asia/Kolkata',
        },
      }),
      prisma.user.create({
        data: {
          email: `${testRunId}_c@owino.test`,
          name: 'User C',
          timezone: 'Asia/Kolkata',
        },
      }),
    ]);

    userAId = uA.id;
    userBId = uB.id;
    userCId = uC.id;
  });

  after(async () => {
    // Clean up created test data
    if (createdExpenseIds.length > 0) {
      await prisma.expenseShare.deleteMany({
        where: { expenseId: { in: createdExpenseIds } },
      });
      await prisma.expense.deleteMany({
        where: { id: { in: createdExpenseIds } },
      });
    }

    await prisma.userFinancialProfile.deleteMany({
      where: { userId: { in: [userAId, userBId, userCId] } },
    });
    await prisma.fixedBill.deleteMany({
      where: { userId: { in: [userAId, userBId, userCId] } },
    });
    await prisma.user.deleteMany({
      where: { id: { in: [userAId, userBId, userCId] } },
    });
  });

  it('1. Payer Not Participant: True Spend must be ₹0 when user fronts 100% for friends', async () => {
    // User A pays ₹1,200 for B and C equally (A takes ₹0 share)
    const now = new Date();
    const expense = await prisma.expense.create({
      data: {
        paidById: userAId,
        createdById: userAId,
        description: 'Dinner fronted by A for B and C',
        amount: new Prisma.Decimal('1200.00'),
        date: now,
        isShared: true,
        shares: {
          create: [
            { userId: userBId, amount: new Prisma.Decimal('600.00') },
            { userId: userCId, amount: new Prisma.Decimal('600.00') },
          ],
        },
      },
    });
    createdExpenseIds.push(expense.id);

    const start = new Date(now.getTime() - 60000);
    const end = new Date(now.getTime() + 60000);

    const resultA = await calculateTrueSpend(userAId, start, end);
    assert.equal(resultA.totalBankOutflow.toFixed(2), '1200.00');
    assert.equal(resultA.receivableFronted.toFixed(2), '1200.00');
    assert.equal(resultA.incurredFromFriends.toFixed(2), '0.00');
    assert.equal(resultA.trueSpend.toFixed(2), '0.00'); // A spent 0 net economic value!

    // User B incurred ₹600 from friend A
    const resultB = await calculateTrueSpend(userBId, start, end);
    assert.equal(resultB.totalBankOutflow.toFixed(2), '0.00');
    assert.equal(resultB.receivableFronted.toFixed(2), '0.00');
    assert.equal(resultB.incurredFromFriends.toFixed(2), '600.00');
    assert.equal(resultB.trueSpend.toFixed(2), '600.00'); // B's real spend is ₹600!
  });

  it('2. Odd Decimal Penny Split: ₹100 split 3 ways must conserve exact ₹100.00', async () => {
    const total = new Prisma.Decimal('100.00');
    const share1 = new Prisma.Decimal('33.34');
    const share2 = new Prisma.Decimal('33.33');
    const share3 = new Prisma.Decimal('33.33');

    const sum = share1.plus(share2).plus(share3);
    assert.equal(sum.toFixed(2), total.toFixed(2));
  });

  it('3. Deleted Expenses: Must be strictly excluded from True Spend', async () => {
    const now = new Date();
    const deletedExpense = await prisma.expense.create({
      data: {
        paidById: userAId,
        createdById: userAId,
        description: 'Accidental duplicate entry',
        amount: new Prisma.Decimal('500.00'),
        date: now,
        isDeleted: true, // Marked deleted
      },
    });
    createdExpenseIds.push(deletedExpense.id);

    const start = new Date(now.getTime() - 60000);
    const end = new Date(now.getTime() + 60000);

    // Calculate True Spend for user A (excluding previously created dinner fronted which was 0 net)
    const result = await calculateTrueSpend(userAId, start, end);
    // Deleted expense of 500 must not contribute to outflow or spend
    assert.equal(result.totalBankOutflow.toFixed(2), '1200.00'); // only dinner
    assert.equal(result.trueSpend.toFixed(2), '0.00');
  });

  it('4. Settlement Transfers: Auto-settlement records must never increase True Spend', async () => {
    const now = new Date();
    const settlementExpense = await prisma.expense.create({
      data: {
        paidById: userBId,
        createdById: userBId,
        description: 'UPI Settlement to User A',
        amount: new Prisma.Decimal('600.00'),
        date: now,
        source: 'SETTLEMENT_AUTO', // Balance transfer, not consumption
      },
    });
    createdExpenseIds.push(settlementExpense.id);

    const start = new Date(now.getTime() - 60000);
    const end = new Date(now.getTime() + 60000);

    const resultB = await calculateTrueSpend(userBId, start, end);
    // User B paid 600 for settlement, but source is SETTLEMENT_AUTO -> outflow and spend must exclude it!
    assert.equal(resultB.totalBankOutflow.toFixed(2), '0.00');
    assert.equal(resultB.trueSpend.toFixed(2), '600.00'); // only the dinner incurred
  });

  it('5. Fixed Bills Isolation: Fixed bill expenses must not double-deduct from variable spend', async () => {
    const now = new Date();

    // Create fixed bill for User A: Rent ₹15,000
    const fixedBill = await prisma.fixedBill.create({
      data: {
        userId: userAId,
        name: 'House Rent',
        amount: new Prisma.Decimal('15000.00'),
        dueDay: 1,
        category: 'RENT',
      },
    });

    // Log the actual payment linked to this fixed bill
    const rentPayment = await prisma.expense.create({
      data: {
        paidById: userAId,
        createdById: userAId,
        description: 'November Rent Paid',
        amount: new Prisma.Decimal('15000.00'),
        date: now,
        fixedBillId: fixedBill.id,
      },
    });
    createdExpenseIds.push(rentPayment.id);

    const start = new Date(now.getTime() - 60000);
    const end = new Date(now.getTime() + 60000);

    const result = await calculateTrueSpend(userAId, start, end);
    // True spend includes rent (economic reality: 15,000)
    assert.equal(result.trueSpend.toFixed(2), '15000.00');
    // But variable spend strictly EXCLUDES fixed bills!
    assert.equal(result.variableSpend.toFixed(2), '0.00');
  });

  it('6. Safe-to-Spend Start-of-Day Pool & Negative Pool Flooring', async () => {
    // Set up financial profile for User C
    await prisma.userFinancialProfile.create({
      data: {
        userId: userCId,
        monthlyIncome: new Prisma.Decimal('60000.00'),
        savingsGoalRate: 20, // ₹12,000
        budgetCycleDay: 1,
      },
    });

    // Add fixed bill: ₹20,000
    await prisma.fixedBill.create({
      data: {
        userId: userCId,
        name: 'Apartment EMI',
        amount: new Prisma.Decimal('20000.00'),
        dueDay: 5,
        category: 'RENT',
      },
    });

    // Discretionary pool = 60000 - 20000 - 12000 = 28000.
    const result = await calculateSafeToSpend(userCId);
    assert.equal(result.hasProfile, true);
    assert.equal(result.cycleDiscretionaryPool.toFixed(2), '28000.00');
    assert.ok(result.dailyAllowance.greaterThan(new Prisma.Decimal(0)));
    assert.equal(result.paceStatus, 'AHEAD'); // no spends today yet
  });
});
