/**
 * Owino / FairShare API Response Normalizers & Safe Storage Utilities
 * Eliminates schema drift between backend endpoints and guarantees strict client types.
 */

export interface NormalizedDashboardData {
  youOwe: number;
  owedToYou: number;
  totalBalance: number;
  thisMonth: {
    total: number;
    count: number;
    change: number | null;
  };
  categoryBreakdown: Array<{ category: string; amount: number; count: number }>;
  groupsCount: number;
  pendingSettlements: number;
  recentActivities: Array<any>;
}

export interface NormalizedTrueSpend {
  trueSpend: number;
  bankOutflow: number;
  owedBack: number;
  incurredFromFriends: number;
  variableSpend: number;
  hasData: boolean;
}

const num = (val: unknown, fallback = 0): number => {
  if (typeof val === 'number' && !Number.isNaN(val)) return val;
  if (typeof val === 'string') {
    const parsed = parseFloat(val);
    return Number.isNaN(parsed) ? fallback : parsed;
  }
  return fallback;
};

/**
 * Normalizes BOTH `/api/dashboard/overview` (nested summary) and
 * `/api/dashboard/summary` into one unified dashboard shape.
 */
export function normalizeDashboardSummary(raw: any): NormalizedDashboardData {
  if (!raw || typeof raw !== 'object') {
    return {
      youOwe: 0,
      owedToYou: 0,
      totalBalance: 0,
      thisMonth: { total: 0, count: 0, change: null },
      categoryBreakdown: [],
      groupsCount: 0,
      pendingSettlements: 0,
      recentActivities: [],
    };
  }

  // `/api/dashboard/summary` shape vs `/api/dashboard/overview` summary shape
  const youOwe = num(raw.youOwe ?? raw.totalOwed, 0);
  const owedToYou = num(raw.owedToYou ?? raw.totalOwing, 0);
  const totalBalance =
    raw.totalBalance !== undefined || raw.netBalance !== undefined
      ? num(raw.totalBalance ?? raw.netBalance, 0)
      : Math.round((owedToYou - youOwe) * 100) / 100;

  const monthlyTotal = num(raw.thisMonth?.total ?? raw.monthlySpending, 0);
  const lastMonthTotal = num(raw.lastMonthSpending, 0);
  const rawChange = raw.thisMonth?.change ?? raw.spendingChange;
  const change =
    typeof rawChange === 'number' && (lastMonthTotal > 0 || raw.thisMonth?.change !== undefined)
      ? rawChange
      : null;

  return {
    youOwe,
    owedToYou,
    totalBalance,
    thisMonth: {
      total: monthlyTotal,
      count: num(raw.thisMonth?.count, 0),
      change,
    },
    categoryBreakdown: Array.isArray(raw.categoryBreakdown) ? raw.categoryBreakdown : [],
    groupsCount: num(raw.groupsCount ?? raw.activeGroups, 0),
    pendingSettlements: num(raw.pendingSettlements ?? raw.activeSettlements, 0),
    recentActivities: Array.isArray(raw.recentActivities)
      ? raw.recentActivities
      : Array.isArray(raw.recentActivity)
      ? raw.recentActivity
      : [],
  };
}

/**
 * Normalizes `/api/dashboard/true-spend` and `overview.trueSpend` payloads.
 */
export function normalizeTrueSpend(raw: any): NormalizedTrueSpend {
  if (!raw || typeof raw !== 'object') {
    return {
      trueSpend: 0,
      bankOutflow: 0,
      owedBack: 0,
      incurredFromFriends: 0,
      variableSpend: 0,
      hasData: false,
    };
  }

  const trueSpend = num(raw.trueSpend ?? raw.personalTrueSpend ?? raw.netTrueSpend, 0);
  const bankOutflow = num(raw.totalBankOutflow ?? raw.totalOutflow ?? raw.rawBankOutflow ?? raw.totalDirectPaid, 0);
  const owedBack = num(raw.receivableFronted ?? raw.friendsOwedBack ?? raw.reimbursementsOwed ?? raw.owedBackToUser, 0);
  const incurredFromFriends = num(raw.incurredFromFriends, 0);
  const variableSpend = num(raw.variableSpend, 0);

  return {
    trueSpend,
    bankOutflow,
    owedBack,
    incurredFromFriends,
    variableSpend,
    hasData: trueSpend > 0 || bankOutflow > 0 || owedBack > 0 || incurredFromFriends > 0,
  };
}

const CACHE_KEY_PREFIXES = ['fairshare_cached_', 'fairshare_gamification_cache', 'owino_'];

/**
 * Removes user-scoped cached entries from localStorage (called on signOut / session mismatch).
 */
export function clearAllUserCaches() {
  if (typeof window === 'undefined') return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && CACHE_KEY_PREFIXES.some((prefix) => k.startsWith(prefix))) {
        // Keep persistent theme & visual effects settings, purge financial caches
        if (k !== 'owino_accent_preset' && k !== 'owino_effects_level') {
          keysToRemove.push(k);
        }
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
  } catch {}
}
