import prisma from './prisma';

export interface BalanceUser {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

export interface BalanceEntry<U extends BalanceUser = BalanceUser> {
  user: U;
  balance: number;
}

export interface SimplifiedDebt<U extends BalanceUser = BalanceUser> {
  from: U;
  to: U;
  amount: number;
}

export interface LedgerExpenseInput<U extends BalanceUser = BalanceUser> {
  paidById: string;
  paidBy?: U;
  isDeleted?: boolean;
  shares: Array<{ userId: string; amount: unknown; user?: U }>;
}

export interface LedgerSettlementInput<U extends BalanceUser = BalanceUser> {
  payerId: string;
  payeeId: string;
  amount: unknown;
  status?: string;
  payer?: U;
  payee?: U;
}

export interface CounterpartyBalance {
  userId: string;
  user?: BalanceUser;
  balance: number;
}

export interface UserLedgerBalances {
  totalOwed: number;
  totalOwing: number;
  netBalance: number;
  perCounterparty: CounterpartyBalance[];
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

/**
 * Pure ledger balance map matching `paid - shares + confirmedSettlements`
 * semantics used across groups and cross-group settlements.
 * Always conserves zero across participants (sum === 0).
 */
export function computeLedgerBalanceMap(
  expenses: LedgerExpenseInput[],
  settlements: LedgerSettlementInput[],
): Record<string, number> {
  const balanceMap: Record<string, number> = {};

  for (const exp of expenses) {
    if (exp.isDeleted) continue;
    const payerId = exp.paidById;

    for (const share of exp.shares) {
      const debtorId = share.userId;
      const shareAmount = Number(share.amount || 0);

      if (payerId !== debtorId) {
        balanceMap[payerId] = (balanceMap[payerId] || 0) + shareAmount;
        balanceMap[debtorId] = (balanceMap[debtorId] || 0) - shareAmount;
      }
    }
  }

  for (const st of settlements) {
    if (st.status && st.status !== 'CONFIRMED') continue;
    const amount = Number(st.amount || 0);
    balanceMap[st.payerId] = (balanceMap[st.payerId] || 0) + amount;
    balanceMap[st.payeeId] = (balanceMap[st.payeeId] || 0) - amount;
  }

  return balanceMap;
}

/**
 * Pure per-counterparty ledger calculation from a single user's perspective.
 * Positive counterparty balance = they owe `userId`.
 * Negative counterparty balance = `userId` owes them.
 */
export function computeUserLedgerFromRecords(
  userId: string,
  expenses: LedgerExpenseInput[],
  settlements: LedgerSettlementInput[],
): UserLedgerBalances {
  const counterpartyMap: Record<string, number> = {};
  const userMap = new Map<string, BalanceUser>();

  for (const exp of expenses) {
    if (exp.isDeleted) continue;
    const payerId = exp.paidById;
    if (exp.paidBy) userMap.set(payerId, exp.paidBy);

    for (const share of exp.shares) {
      const debtorId = share.userId;
      if (share.user) userMap.set(debtorId, share.user);
      const shareAmount = Number(share.amount || 0);
      if (payerId === debtorId) continue;

      if (payerId === userId) {
        counterpartyMap[debtorId] = (counterpartyMap[debtorId] || 0) + shareAmount;
      } else if (debtorId === userId) {
        counterpartyMap[payerId] = (counterpartyMap[payerId] || 0) - shareAmount;
      }
    }
  }

  for (const st of settlements) {
    if (st.status && st.status !== 'CONFIRMED') continue;
    const amount = Number(st.amount || 0);
    if (st.payer) userMap.set(st.payerId, st.payer);
    if (st.payee) userMap.set(st.payeeId, st.payee);
    if (st.payerId === st.payeeId) continue;

    if (st.payerId === userId) {
      counterpartyMap[st.payeeId] = (counterpartyMap[st.payeeId] || 0) + amount;
    } else if (st.payeeId === userId) {
      counterpartyMap[st.payerId] = (counterpartyMap[st.payerId] || 0) - amount;
    }
  }

  let totalOwing = 0;
  let totalOwed = 0;
  const perCounterparty: CounterpartyBalance[] = [];

  for (const [counterpartyId, rawBalance] of Object.entries(counterpartyMap)) {
    const balance = round2(rawBalance);
    if (Math.abs(balance) < 0.01) continue;

    if (balance > 0) {
      totalOwing += balance;
    } else {
      totalOwed += Math.abs(balance);
    }

    perCounterparty.push({
      userId: counterpartyId,
      ...(userMap.has(counterpartyId) ? { user: userMap.get(counterpartyId) } : {}),
      balance,
    });
  }

  perCounterparty.sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));

  const roundedOwing = round2(totalOwing);
  const roundedOwed = round2(totalOwed);

  return {
    totalOwed: roundedOwed,
    totalOwing: roundedOwing,
    netBalance: round2(roundedOwing - roundedOwed),
    perCounterparty,
  };
}

/**
 * Greedy min-cash-flow debt simplification matching `simplifyDebts` in `group.routes.ts` verbatim.
 */
export function runGreedySimplification<U extends BalanceUser>(
  balances: Array<BalanceEntry<U>>,
): Array<SimplifiedDebt<U>> {
  const debts: Array<SimplifiedDebt<U>> = [];

  const debtors = balances
    .filter((b) => b.balance < -0.01)
    .map((b) => ({ user: b.user, amount: Math.abs(b.balance) }))
    .sort((a, b) => b.amount - a.amount);

  const creditors = balances
    .filter((b) => b.balance > 0.01)
    .map((b) => ({ user: b.user, amount: b.balance }))
    .sort((a, b) => b.amount - a.amount);

  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const transferAmount = Math.min(debtor.amount, creditor.amount);

    if (transferAmount > 0.01) {
      debts.push({
        from: debtor.user,
        to: creditor.user,
        amount: round2(transferAmount),
      });
    }

    debtor.amount -= transferAmount;
    creditor.amount -= transferAmount;

    if (debtor.amount < 0.01) i++;
    if (creditor.amount < 0.01) j++;
  }

  return debts;
}

/**
 * Computes a user's true global net balance from non-deleted expenses
 * (`paidById` minus `shares`) plus `CONFIRMED` settlements.
 */
export async function computeUserLedgerBalances(userId: string): Promise<UserLedgerBalances> {
  const [expenses, settlements] = await Promise.all([
    prisma.expense.findMany({
      where: {
        isDeleted: false,
        OR: [
          { paidById: userId },
          { shares: { some: { userId } } },
        ],
      },
      select: {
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
          { payerId: userId },
          { payeeId: userId },
        ],
      },
      select: {
        payerId: true,
        payeeId: true,
        amount: true,
        status: true,
        payer: { select: { id: true, name: true, avatarUrl: true } },
        payee: { select: { id: true, name: true, avatarUrl: true } },
      },
    }),
  ]);

  return computeUserLedgerFromRecords(userId, expenses, settlements);
}
