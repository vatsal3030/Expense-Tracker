import { formatINR, shortName } from '@/lib/utils';

export const EXPENSE_CATEGORIES = [
  'FOOD',
  'TRANSPORT',
  'ENTERTAINMENT',
  'SHOPPING',
  'UTILITIES',
  'RENT',
  'HEALTH',
  'EDUCATION',
  'TRAVEL',
  'GROCERIES',
  'SUBSCRIPTIONS',
  'INSURANCE',
  'GIFTS',
  'GENERAL',
  'OTHER',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type SplitType = 'EQUAL' | 'EXACT' | 'PERCENTAGE' | 'SHARES' | 'ADJUSTMENT';

export const CATEGORY_LABELS: Record<string, string> = {
  FOOD: 'Food & Dining',
  TRANSPORT: 'Transport',
  ENTERTAINMENT: 'Entertainment',
  SHOPPING: 'Shopping',
  UTILITIES: 'Utilities',
  RENT: 'Rent & Housing',
  HEALTH: 'Health',
  EDUCATION: 'Education',
  TRAVEL: 'Travel',
  GROCERIES: 'Groceries',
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

export const CATEGORY_ICON_STYLES: Record<string, string> = {
  FOOD: 'bg-[#FB923C]/12 border-[#FB923C]/25 text-[#FB923C]',
  TRANSPORT: 'bg-[#2DD4BF]/12 border-[#2DD4BF]/25 text-[#2DD4BF]',
  ENTERTAINMENT: 'bg-[#A78BFA]/12 border-[#A78BFA]/25 text-[#A78BFA]',
  SHOPPING: 'bg-[#F472B6]/12 border-[#F472B6]/25 text-[#F472B6]',
  UTILITIES: 'bg-[#FBBF24]/12 border-[#FBBF24]/25 text-[#FBBF24]',
  RENT: 'bg-[#818CF8]/12 border-[#818CF8]/25 text-[#818CF8]',
  HEALTH: 'bg-[#FB7185]/12 border-[#FB7185]/25 text-[#FB7185]',
  EDUCATION: 'bg-[#34D399]/12 border-[#34D399]/25 text-[#34D399]',
  TRAVEL: 'bg-[#2DD4BF]/12 border-[#2DD4BF]/25 text-[#2DD4BF]',
  GROCERIES: 'bg-[#10B981]/12 border-[#10B981]/25 text-[#34D399]',
  SUBSCRIPTIONS: 'bg-[#818CF8]/12 border-[#818CF8]/25 text-[#818CF8]',
  INSURANCE: 'bg-[#818CF8]/12 border-[#818CF8]/25 text-[#818CF8]',
  GIFTS: 'bg-[#F472B6]/12 border-[#F472B6]/25 text-[#F472B6]',
  GENERAL: 'bg-white/[0.06] border-white/[0.12] text-[#A1A1AA]',
  OTHER: 'bg-white/[0.06] border-white/[0.12] text-[#A1A1AA]',
};

export function getCategoryIconStyle(category?: string | null): string {
  const key = (category || 'GENERAL').toUpperCase();
  return CATEGORY_ICON_STYLES[key] || CATEGORY_ICON_STYLES.GENERAL;
}

export function formatCategoryName(category?: string | null): string {
  const key = (category || 'GENERAL').toUpperCase();
  if (CATEGORY_LABELS[key]) return CATEGORY_LABELS[key];
  return key.charAt(0) + key.slice(1).toLowerCase();
}

export function getCurrencySymbol(currency = 'INR'): string {
  const curr = (currency || 'INR').toUpperCase();
  switch (curr) {
    case 'USD':
      return '$';
    case 'EUR':
      return '€';
    case 'GBP':
      return '£';
    case 'JPY':
      return '¥';
    case 'AED':
      return 'AED ';
    default:
      return '₹';
  }
}

export function formatExpenseMoney(
  amount: number | string,
  currency = 'INR',
  options?: { signed?: boolean; compact?: boolean; showPaise?: boolean },
): string {
  const curr = (currency || 'INR').toUpperCase();
  if (curr === 'INR') {
    return formatINR(amount, options);
  }
  const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount);
  if (Number.isNaN(num)) return `${getCurrencySymbol(curr)}0`;
  const hasFraction = options?.showPaise ?? Math.abs(num) % 1 !== 0;
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: curr,
    notation: options?.compact && Math.abs(num) >= 1000 ? 'compact' : 'standard',
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(Math.abs(num));
  if (num < 0) return `−${formatted}`;
  if (options?.signed && num > 0) return `+${formatted}`;
  return formatted;
}

export interface EditorUserRef {
  id: string;
  name?: string | null;
  email?: string | null;
  username?: string | null;
  avatarUrl?: string | null;
  supabaseId?: string | null;
  supabase_id?: string | null;
}

export interface EditorMember {
  userId: string;
  role?: string;
  user: EditorUserRef;
}

export interface EditorGroup {
  id: string;
  name: string;
  currency?: string;
  type?: string;
  isPersonal?: boolean;
  isDefault?: boolean;
  lastActivityAt?: string;
  updatedAt?: string;
  createdAt?: string;
  members?: Array<{
    userId?: string;
    role?: string;
    user?: EditorUserRef | null;
  }>;
}

export interface SplitMetrics {
  isValid: boolean;
  isPristine?: boolean;
  perPerson?: number;
  remainder?: number;
  totalAllocated: number;
  totalShares?: number;
  shareValue?: number;
  totalAdj?: number;
  baseShare?: number;
  diff: number;
  message: string;
}

export interface EditorDraftData {
  userId: string;
  description: string;
  amount: string;
  category: string;
  groupId: string;
  paidById: string;
  splitType: SplitType;
  notes: string;
  date: string;
  selectedMemberIds: string[];
  exactAmounts: Record<string, string>;
  percentages: Record<string, string>;
  shares: Record<string, string>;
  adjustments: Record<string, string>;
  timestamp: number;
}

export function getDraftStorageKey(userId?: string | null): string | null {
  return userId ? `owino_expense_new_draft_${userId}` : null;
}

export function isSelfUser(
  target: unknown,
  currentUserId?: string,
  currentSupabaseId?: string,
  currentUserEmail?: string,
): boolean {
  if (!target) return false;
  const emailLower = currentUserEmail?.toLowerCase();

  if (typeof target === 'string') {
    return (
      (Boolean(currentUserId) && target === currentUserId) ||
      (Boolean(currentSupabaseId) && target === currentSupabaseId)
    );
  }

  const obj = target as {
    id?: string;
    userId?: string;
    supabaseId?: string;
    supabase_id?: string;
    email?: string;
    user?: EditorUserRef | null;
  };

  const tid = obj.userId || obj.user?.id || obj.id;
  const tSupa = obj.user?.supabaseId || obj.user?.supabase_id || obj.supabaseId || obj.supabase_id;
  const tEmail = (obj.user?.email || obj.email)?.toLowerCase();

  if (currentUserId && (tid === currentUserId || tSupa === currentUserId)) return true;
  if (currentSupabaseId && (tid === currentSupabaseId || tSupa === currentSupabaseId)) return true;
  if (emailLower && tEmail && tEmail === emailLower) return true;
  return false;
}

export function cleanEditorName(name?: string | null, fallback = 'Member'): string {
  const cleaned = shortName(name);
  return cleaned || fallback;
}

export function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function computeSplitMetrics(params: {
  splitType: SplitType;
  numericTotal: number;
  activeMembers: EditorMember[];
  exactAmounts: Record<string, string>;
  percentages: Record<string, string>;
  shares: Record<string, string>;
  adjustments: Record<string, string>;
  currencySymbol?: string;
}): SplitMetrics {
  const {
    splitType,
    numericTotal,
    activeMembers,
    exactAmounts,
    percentages,
    shares,
    adjustments,
    currencySymbol = '₹',
  } = params;

  const count = activeMembers.length || 1;

  if (numericTotal <= 0) {
    return {
      isValid: true,
      isPristine: true,
      perPerson: 0,
      remainder: 0,
      totalAllocated: 0,
      diff: 0,
      message: `${activeMembers.length} ${activeMembers.length === 1 ? 'member' : 'members'} included in split`,
    };
  }

  if (activeMembers.length === 0) {
    return {
      isValid: false,
      totalAllocated: 0,
      diff: numericTotal,
      message: 'Select at least one participant to split this bill.',
    };
  }

  if (splitType === 'EQUAL') {
    const perPerson = Math.floor((numericTotal / count) * 100) / 100;
    const remainder = round2(numericTotal - perPerson * count);
    return {
      isValid: count > 0,
      perPerson,
      remainder,
      totalAllocated: numericTotal,
      diff: 0,
      message: `${currencySymbol}${perPerson.toFixed(2)} per person${remainder > 0 ? ` (+${currencySymbol}${remainder.toFixed(2)} roundoff)` : ''}`,
    };
  }

  if (splitType === 'EXACT') {
    const sumExact = activeMembers.reduce((acc, m) => {
      const val = parseFloat(exactAmounts[m.userId] || '0');
      return acc + (Number.isNaN(val) ? 0 : val);
    }, 0);
    const roundedSum = round2(sumExact);
    const diff = round2(numericTotal - roundedSum);
    const isValid = Math.abs(diff) < 0.01 && numericTotal > 0;
    return {
      isValid,
      totalAllocated: roundedSum,
      diff,
      message: isValid
        ? 'Exact amounts match total bill (100% balanced)'
        : diff > 0
          ? `Remaining to allocate: ${currencySymbol}${diff.toFixed(2)}`
          : `Over-allocated by ${currencySymbol}${Math.abs(diff).toFixed(2)}`,
    };
  }

  if (splitType === 'PERCENTAGE') {
    const sumPercent = activeMembers.reduce((acc, m) => {
      const val = parseFloat(percentages[m.userId] || '0');
      return acc + (Number.isNaN(val) ? 0 : val);
    }, 0);
    const roundedPercent = round2(sumPercent);
    const diffPercent = round2(100 - roundedPercent);
    const isValid = Math.abs(diffPercent) < 0.01 && numericTotal > 0;
    return {
      isValid,
      totalAllocated: (numericTotal * roundedPercent) / 100,
      diff: diffPercent,
      message: isValid
        ? '100% of total amount allocated'
        : diffPercent > 0
          ? `${diffPercent.toFixed(1)}% remaining to assign`
          : `${Math.abs(diffPercent).toFixed(1)}% over 100%`,
    };
  }

  if (splitType === 'SHARES') {
    const totalShares = activeMembers.reduce((acc, m) => {
      const val = parseFloat(shares[m.userId] || '1');
      return acc + (Number.isNaN(val) || val <= 0 ? 1 : val);
    }, 0);
    const shareValue = totalShares > 0 ? numericTotal / totalShares : 0;
    return {
      isValid: numericTotal > 0 && totalShares > 0,
      totalShares,
      shareValue,
      totalAllocated: numericTotal,
      diff: 0,
      message: `${totalShares} total ${totalShares === 1 ? 'share' : 'shares'} · 1 share = ${currencySymbol}${shareValue.toFixed(2)}`,
    };
  }

  if (splitType === 'ADJUSTMENT') {
    const totalAdj = activeMembers.reduce((acc, m) => {
      const val = parseFloat(adjustments[m.userId] || '0');
      return acc + (Number.isNaN(val) ? 0 : val);
    }, 0);
    const baseShare = count > 0 ? (numericTotal - totalAdj) / count : 0;
    const anyNegative = activeMembers.some((m) => {
      const adj = parseFloat(adjustments[m.userId] || '0') || 0;
      return baseShare + adj < -0.005;
    });
    return {
      isValid: numericTotal > 0 && baseShare >= -0.005 && !anyNegative,
      totalAllocated: numericTotal,
      totalAdj,
      baseShare,
      diff: 0,
      message: anyNegative
        ? 'Adjustment causes a negative share for a participant'
        : `Base share: ${currencySymbol}${Math.max(0, baseShare).toFixed(2)} + adjustments`,
    };
  }

  return { isValid: true, diff: 0, totalAllocated: numericTotal, message: '' };
}

export function computeMemberShare(params: {
  uid: string;
  index: number;
  splitType: SplitType;
  numericTotal: number;
  activeMembers: EditorMember[];
  exactAmounts: Record<string, string>;
  percentages: Record<string, string>;
  shares: Record<string, string>;
  adjustments: Record<string, string>;
}): number {
  const {
    uid,
    index,
    splitType,
    numericTotal,
    activeMembers,
    exactAmounts,
    percentages,
    shares,
    adjustments,
  } = params;

  if (numericTotal <= 0 || activeMembers.length === 0) return 0;

  if (splitType === 'EQUAL') {
    const count = activeMembers.length;
    const perPerson = Math.floor((numericTotal / count) * 100) / 100;
    const rem = round2(numericTotal - perPerson * count);
    return index === 0 ? round2(perPerson + rem) : perPerson;
  }

  if (splitType === 'EXACT') {
    return parseFloat(exactAmounts[uid] || '0') || 0;
  }

  if (splitType === 'PERCENTAGE') {
    const pct = parseFloat(percentages[uid] || '0') || 0;
    return round2((numericTotal * pct) / 100);
  }

  if (splitType === 'SHARES') {
    const totalShares = activeMembers.reduce((sum, mem) => {
      const val = parseFloat(shares[mem.userId] || '1');
      return sum + (Number.isNaN(val) || val <= 0 ? 1 : val);
    }, 0);
    const myVal = parseFloat(shares[uid] || '1');
    const myShareCount = Number.isNaN(myVal) || myVal <= 0 ? 1 : myVal;
    return totalShares > 0 ? round2((numericTotal * myShareCount) / totalShares) : 0;
  }

  if (splitType === 'ADJUSTMENT') {
    const totalAdj = activeMembers.reduce((sum, mem) => {
      const val = parseFloat(adjustments[mem.userId] || '0');
      return sum + (Number.isNaN(val) ? 0 : val);
    }, 0);
    const base = (numericTotal - totalAdj) / activeMembers.length;
    const adj = parseFloat(adjustments[uid] || '0') || 0;
    return round2(Math.max(0, base + adj));
  }

  return 0;
}
