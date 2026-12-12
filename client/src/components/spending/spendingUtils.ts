import { routes } from '@/lib/routes';

export interface ExpenseShareUser {
  id: string;
  name?: string | null;
  email?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
  supabaseId?: string | null;
  supabase_id?: string | null;
}

export interface ExpenseShareItem {
  id?: string;
  userId: string;
  amount: string | number;
  isPaid?: boolean;
  user?: ExpenseShareUser | null;
}

export interface SpendingExpense {
  id: string;
  description: string;
  merchant?: string | null;
  amount: string | number;
  currency?: string;
  category: string;
  splitType?: string;
  isShared?: boolean;
  date: string;
  createdAt?: string;
  groupId?: string | null;
  paidById: string;
  paidBy?: ExpenseShareUser | null;
  shares?: ExpenseShareItem[];
  group?: { id: string; name: string } | null;
  source?: string;
}

export interface SpendingTransaction {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  type: 'personal' | 'shared';
  myShareAmount: number;
  totalAmount: number;
  formattedTime: string;
  formattedDate: string;
  groupName: string | null;
  href: string;
}

export interface BudgetApiItem {
  id: string;
  category: string;
  amount: string | number;
  currency: string;
  period: 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';
  alertAt: number;
  spent: number;
  remaining: number;
  percentage: number;
  isOverBudget: boolean;
  isAlerted: boolean;
}

export interface MicroLeakItem {
  merchant: string;
  totalAmount: string;
  count: number;
  category: string;
  averageAmount: string;
}

export interface PotentialSubscriptionItem {
  merchant: string;
  amount: string;
  category: string;
  occurrences: number;
}

export interface LeakSummaryData {
  microLeaks: MicroLeakItem[];
  potentialSubscriptions: PotentialSubscriptionItem[];
  totalLeakDrain: string;
}

export interface SafeToSpendSummary {
  hasProfile: boolean;
  monthlyIncome: string;
  totalFixedBills: string;
  savingsGoalAmount: string;
  cycleDiscretionaryPool: string;
  poolStartOfDay: string;
  dailyAllowance: string;
  spentToday: string;
  remainingToday: string;
  overBudgetBy: string;
  daysRemainingInCycle: number;
  paceStatus: 'AHEAD' | 'ON_TRACK' | 'BEHIND' | 'OVER_BUDGET';
  summaryText: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  FOOD: 'Food & Dining',
  GROCERIES: 'Groceries',
  TRANSPORT: 'Transportation',
  ENTERTAINMENT: 'Entertainment',
  SHOPPING: 'Shopping',
  UTILITIES: 'Utilities',
  RENT: 'Rent & Housing',
  HEALTH: 'Health & Fitness',
  EDUCATION: 'Education',
  TRAVEL: 'Travel',
  SUBSCRIPTIONS: 'Subscriptions',
  INSURANCE: 'Insurance',
  GIFTS: 'Gifts',
  DONATIONS: 'Donations',
  INVESTMENTS: 'Investments',
  SALARY: 'Salary',
  FREELANCE: 'Freelance',
  GENERAL: 'General',
  OTHER: 'Other',
};

const CATEGORY_BADGE_STYLES: Record<string, { bg: string; border: string; text: string }> = {
  FOOD: { bg: 'bg-[#FBBF24]/12', border: 'border-[#FBBF24]/25', text: 'text-[#FBBF24]' },
  GROCERIES: { bg: 'bg-[#10B981]/12', border: 'border-[#10B981]/25', text: 'text-[#34D399]' },
  TRANSPORT: { bg: 'bg-[#818CF8]/12', border: 'border-[#818CF8]/25', text: 'text-[#818CF8]' },
  ENTERTAINMENT: { bg: 'bg-[#818CF8]/12', border: 'border-[#818CF8]/25', text: 'text-[#818CF8]' },
  SHOPPING: { bg: 'bg-[#FB7185]/12', border: 'border-[#FB7185]/25', text: 'text-[#FB7185]' },
  UTILITIES: { bg: 'bg-[#FBBF24]/12', border: 'border-[#FBBF24]/25', text: 'text-[#FBBF24]' },
  RENT: { bg: 'bg-[#818CF8]/12', border: 'border-[#818CF8]/25', text: 'text-[#818CF8]' },
  HEALTH: { bg: 'bg-[#FB7185]/12', border: 'border-[#FB7185]/25', text: 'text-[#FB7185]' },
  EDUCATION: { bg: 'bg-[#10B981]/12', border: 'border-[#10B981]/25', text: 'text-[#34D399]' },
  TRAVEL: { bg: 'bg-[#10B981]/12', border: 'border-[#10B981]/25', text: 'text-[#34D399]' },
  SUBSCRIPTIONS: { bg: 'bg-[#FBBF24]/12', border: 'border-[#FBBF24]/25', text: 'text-[#FBBF24]' },
  INSURANCE: { bg: 'bg-[#818CF8]/12', border: 'border-[#818CF8]/25', text: 'text-[#818CF8]' },
};

const DEFAULT_BADGE_STYLE = {
  bg: 'bg-white/[0.06]',
  border: 'border-white/[0.10]',
  text: 'text-[#A1A1AA]',
};

export function formatCategoryLabel(category?: string | null): string {
  const key = (category || 'GENERAL').toUpperCase();
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
  return key.charAt(0) + key.slice(1).toLowerCase();
}

export function getCategoryBadgeStyle(category?: string | null) {
  const key = (category || 'GENERAL').toUpperCase();
  return CATEGORY_BADGE_STYLES[key] ?? DEFAULT_BADGE_STYLE;
}

export function getMonthRange(selectedDate: Date) {
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();

  const start = new Date(year, month, 1, 0, 0, 0, 0);
  const end = new Date(year, month + 1, 0, 23, 59, 59, 999);

  const prevDate = new Date(year, month - 1, 1);
  const prevStart = new Date(prevDate.getFullYear(), prevDate.getMonth(), 1, 0, 0, 0, 0);
  const prevEnd = new Date(prevDate.getFullYear(), prevDate.getMonth() + 1, 0, 23, 59, 59, 999);

  const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
  const prevMonthKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;

  return {
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    prevStartDate: prevStart.toISOString(),
    prevEndDate: prevEnd.toISOString(),
    monthKey,
    prevMonthKey,
    monthName: selectedDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
    prevMonthShort: prevDate.toLocaleDateString('en-IN', { month: 'short' }),
  };
}

export function getElapsedDaysInMonth(selectedDate: Date): number {
  const now = new Date();
  const year = selectedDate.getFullYear();
  const month = selectedDate.getMonth();
  const totalDays = new Date(year, month + 1, 0).getDate();

  if (year === now.getFullYear() && month === now.getMonth()) {
    return Math.max(1, now.getDate());
  }
  return Math.max(1, totalDays);
}

export function mapExpenseToTransaction(
  expense: SpendingExpense,
  identity: { userId?: string; supabaseId?: string; email?: string },
): SpendingTransaction {
  const shares = Array.isArray(expense.shares) ? expense.shares : [];
  const totalAmount = Number(expense.amount) || 0;

  const myShare = shares.find((s) => {
    if (
      identity.userId &&
      (s.userId === identity.userId ||
        s.user?.id === identity.userId ||
        s.user?.supabaseId === identity.userId ||
        s.user?.supabase_id === identity.userId)
    ) {
      return true;
    }
    if (
      identity.supabaseId &&
      (s.userId === identity.supabaseId ||
        s.user?.id === identity.supabaseId ||
        s.user?.supabaseId === identity.supabaseId)
    ) {
      return true;
    }
    if (
      identity.email &&
      s.user?.email &&
      s.user.email.toLowerCase() === identity.email.toLowerCase()
    ) {
      return true;
    }
    return false;
  });

  const isShared = Boolean(expense.groupId || expense.isShared || shares.length > 1);
  const myShareAmount = myShare ? Number(myShare.amount) || 0 : totalAmount;

  const dateObj = new Date(expense.date);
  const validDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;

  const formattedDate = validDate.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const formattedTime = validDate.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const category = (expense.category || 'GENERAL').toUpperCase();

  return {
    id: expense.id,
    name: expense.merchant?.trim() || expense.description,
    category,
    categoryLabel: formatCategoryLabel(category),
    type: isShared ? 'shared' : 'personal',
    myShareAmount,
    totalAmount,
    formattedDate,
    formattedTime,
    groupName: expense.group?.name || null,
    href: routes.expenseDetail(expense.id),
  };
}
