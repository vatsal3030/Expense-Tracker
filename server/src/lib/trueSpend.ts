import { Prisma } from '@prisma/client';
import prisma from './prisma';

export interface TrueSpendResult {
  totalBankOutflow: Prisma.Decimal;
  receivableFronted: Prisma.Decimal;
  incurredFromFriends: Prisma.Decimal;
  trueSpend: Prisma.Decimal;
  variableSpend: Prisma.Decimal;
}

/**
 * Calculates user's true economic spend for a given date range using Decimal precision.
 * 
 * Invariants:
 * 1. Outflow = Raw debits from user's accounts where user paid (excluding settlement transfers)
 * 2. Receivable Fronted = Portions paid by user that others owe back
 * 3. Incurred from Friends = User's share of expenses fronted by others
 * 4. True Spend = Outflow - Receivable Fronted + Incurred from Friends
 * 5. Variable Spend = True Spend - Fixed Bills paid in this period (cannot be negative)
 * 6. Excludes deleted expenses (`isDeleted = true`) and settlement transactions (`source = SETTLEMENT_AUTO`).
 */
export async function calculateTrueSpend(
  userId: string,
  startDate: Date,
  endDate: Date
): Promise<TrueSpendResult> {
  const zero = new Prisma.Decimal(0);

  // 1. Raw money debited from user's bank (user is payer)
  const rawOutflows = await prisma.expense.aggregate({
    where: {
      paidById: userId,
      date: { gte: startDate, lte: endDate },
      isDeleted: false,
      source: { not: 'SETTLEMENT_AUTO' },
    },
    _sum: { amount: true },
  });
  const totalBankOutflow = rawOutflows._sum.amount ?? zero;

  // 2. Fronted portions that others owe back (Accounts Receivable)
  const moneyOthersOweMe = await prisma.expenseShare.aggregate({
    where: {
      expense: {
        paidById: userId,
        date: { gte: startDate, lte: endDate },
        isDeleted: false,
        source: { not: 'SETTLEMENT_AUTO' },
      },
      userId: { not: userId },
    },
    _sum: { amount: true },
  });
  const receivableFronted = moneyOthersOweMe._sum.amount ?? zero;

  // 3. User's share of expenses fronted by friends/roommates
  const myShareOfOthersExpenses = await prisma.expenseShare.aggregate({
    where: {
      userId,
      expense: {
        paidById: { not: userId },
        date: { gte: startDate, lte: endDate },
        isDeleted: false,
        source: { not: 'SETTLEMENT_AUTO' },
      },
    },
    _sum: { amount: true },
  });
  const incurredFromFriends = myShareOfOthersExpenses._sum.amount ?? zero;

  // True Spend = Outflow - Receivable Fronted + Incurred from Friends
  const trueSpend = totalBankOutflow.minus(receivableFronted).plus(incurredFromFriends);

  // 4. Fixed Bills exclusion for variable Safe-to-Spend pool
  const fixedBillExpenses = await prisma.expense.aggregate({
    where: {
      paidById: userId,
      date: { gte: startDate, lte: endDate },
      isDeleted: false,
      fixedBillId: { not: null },
    },
    _sum: { amount: true },
  });
  const fixedAmountPaid = fixedBillExpenses._sum.amount ?? zero;
  const variableDiff = trueSpend.minus(fixedAmountPaid);
  const variableSpend = variableDiff.isNegative() ? zero : variableDiff;

  return {
    totalBankOutflow,
    receivableFronted,
    incurredFromFriends,
    trueSpend,
    variableSpend,
  };
}
