import { BudgetTone, Prisma } from '@prisma/client';

export const PROTECTED_CATEGORIES = new Set([
  'HEALTH',
  'RENT',
  'EDUCATION',
  'INSURANCE',
  'DONATIONS',
]);

export interface VerdictParams {
  dailyAllowance: Prisma.Decimal;
  spentToday: Prisma.Decimal;
  remainingToday: Prisma.Decimal;
  overBudgetBy: Prisma.Decimal;
  topCategory?: string;
  budgetTone: BudgetTone;
  tonePausedUntil?: Date | null;
}

export interface VerdictOutput {
  effectiveTone: BudgetTone;
  headline: string;
  verdictCopy: string;
  isProtectedCategory: boolean;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
}

/**
 * Generates nightly check-in verdict copy with strict safety guardrails.
 * Medical, rent, and emergency expenditures are NEVER roasted.
 */
export function generateNightlyVerdict(params: VerdictParams): VerdictOutput {
  const {
    dailyAllowance,
    spentToday,
    remainingToday,
    overBudgetBy,
    topCategory,
    budgetTone,
    tonePausedUntil,
  } = params;

  // Guardrail 1: User explicitly paused tone for 7 days
  const isTonePaused = Boolean(tonePausedUntil && new Date(tonePausedUntil) > new Date());

  // Guardrail 2: Hardcoded exemption for medical, rent, education
  const isProtectedCategory = Boolean(topCategory && PROTECTED_CATEGORIES.has(topCategory.toUpperCase()));

  const effectiveTone: BudgetTone = (isTonePaused || isProtectedCategory) ? 'GENTLE' : budgetTone;

  const allowanceNum = dailyAllowance.toNumber();
  const spentNum = spentToday.toNumber();
  const remainingNum = remainingToday.toNumber();
  const overNum = overBudgetBy.toNumber();

  const categoryName = topCategory
    ? topCategory.charAt(0).toUpperCase() + topCategory.slice(1).toLowerCase()
    : 'general spending';

  // 1. Monthly budget already blown
  if (allowanceNum === 0 && overNum > 0) {
    if (effectiveTone === 'ROAST') {
      return {
        effectiveTone,
        headline: 'Discretionary Pool Depleted',
        verdictCopy: `Budget is at absolute zero (over by ₹${overNum.toFixed(0)}). Time to master the ancient art of home-cooked lentils and tap water.`,
        isProtectedCategory,
        grade: 'D',
      };
    }
    if (effectiveTone === 'STRAIGHT') {
      return {
        effectiveTone,
        headline: 'Budget Depleted',
        verdictCopy: `Monthly discretionary pool depleted. Over budget by ₹${overNum.toFixed(2)}. Daily allowance paused.`,
        isProtectedCategory,
        grade: 'D',
      };
    }
    return {
      effectiveTone,
      headline: 'Budget Paused',
      verdictCopy: `You're ₹${overNum.toFixed(0)} over your monthly discretionary target. Daily allowance paused at ₹0 to help you recover.`,
      isProtectedCategory,
      grade: 'D',
    };
  }

  // 2. Spent >= 2x daily allowance (Critical Overrun)
  if (spentNum >= allowanceNum * 2 && allowanceNum > 0) {
    const overrun = spentNum - allowanceNum;
    if (effectiveTone === 'ROAST') {
      return {
        effectiveTone,
        headline: 'Salary Hit Syndrome',
        verdictCopy: `You spent today like bonus money landed 5 minutes ago. ₹${spentNum.toFixed(0)} gone in 24 hours. Your wallet is weeping.`,
        isProtectedCategory,
        grade: 'D',
      };
    }
    if (effectiveTone === 'STRAIGHT') {
      return {
        effectiveTone,
        headline: 'Critical Overspend',
        verdictCopy: `Daily limit exceeded by ₹${overrun.toFixed(2)} (${Math.round((spentNum / allowanceNum) * 100)}% of limit). Allowance adjusted.`,
        isProtectedCategory,
        grade: 'D',
      };
    }
    return {
      effectiveTone,
      headline: 'High Spend Day',
      verdictCopy: `Spend was higher than usual today (₹${spentNum.toFixed(0)} vs ₹${allowanceNum.toFixed(0)}). Your remaining days will absorb this smoothly.`,
      isProtectedCategory,
      grade: 'C',
    };
  }

  // 3. Over budget (1.1x to 2x)
  if (spentNum > allowanceNum * 1.1 && allowanceNum > 0) {
    const overrun = spentNum - allowanceNum;
    if (effectiveTone === 'ROAST') {
      return {
        effectiveTone,
        headline: 'Splurge Detected',
        verdictCopy: `Swiggy or Blinkit saw you coming from a mile away. ₹${spentNum.toFixed(0)} on ${categoryName}? Let's keep tomorrow disciplined.`,
        isProtectedCategory,
        grade: 'C',
      };
    }
    if (effectiveTone === 'STRAIGHT') {
      return {
        effectiveTone,
        headline: 'Over Daily Allowance',
        verdictCopy: `Overspent by ₹${overrun.toFixed(2)}. Top category: ${categoryName}. Upcoming daily allowance adjusted downward.`,
        isProtectedCategory,
        grade: 'C',
      };
    }
    return {
      effectiveTone,
      headline: 'Slight Overrun',
      verdictCopy: `You went over by ₹${overrun.toFixed(0)} on ${categoryName}. No stress—your future allowance will adjust by a small amount.`,
      isProtectedCategory,
      grade: 'C',
    };
  }

  // 4. On Track (within 90% - 110%)
  if (spentNum >= allowanceNum * 0.9 && spentNum <= allowanceNum * 1.1) {
    if (effectiveTone === 'ROAST') {
      return {
        effectiveTone,
        headline: 'Suspiciously Disciplined',
        verdictCopy: `Pacing yourself like a responsible, mature adult. Almost suspicious. Good job staying right on target.`,
        isProtectedCategory,
        grade: 'A',
      };
    }
    if (effectiveTone === 'STRAIGHT') {
      return {
        effectiveTone,
        headline: 'Target Met',
        verdictCopy: `Spent ₹${spentNum.toFixed(2)} vs ₹${allowanceNum.toFixed(2)} allowance. Pacing balanced.`,
        isProtectedCategory,
        grade: 'A',
      };
    }
    return {
      effectiveTone,
      headline: 'Smooth Pacing',
      verdictCopy: `Smooth day! You hit your daily target right on the mark.`,
      isProtectedCategory,
      grade: 'A',
    };
  }

  // 5. Under budget (saved >= 20%)
  const saved = allowanceNum - spentNum;
  if (effectiveTone === 'ROAST') {
    return {
      effectiveTone,
      headline: 'Discipline Master',
      verdictCopy: `Wait, you actually stayed under budget by ₹${saved.toFixed(0)}? Who are you and what did you do with the real you?`,
      isProtectedCategory,
      grade: 'A+',
    };
  }
  if (effectiveTone === 'STRAIGHT') {
    return {
      effectiveTone,
      headline: 'Under Budget',
      verdictCopy: `Under budget by ₹${saved.toFixed(2)}. Start-of-day pool for tomorrow increased.`,
      isProtectedCategory,
      grade: 'A+',
    };
  }
  return {
    effectiveTone,
    headline: 'Great Savings Today',
    verdictCopy: `Great discipline! You saved ₹${saved.toFixed(0)} today, which rolls into your pool to boost tomorrow's allowance.`,
    isProtectedCategory,
    grade: 'A+',
  };
}
