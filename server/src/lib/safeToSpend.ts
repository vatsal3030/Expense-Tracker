import { Prisma } from '@prisma/client';
import prisma from './prisma';
import { calculateTrueSpend } from './trueSpend';

export interface SafeToSpendResult {
  hasProfile: boolean;
  monthlyIncome: Prisma.Decimal;
  totalFixedBills: Prisma.Decimal;
  savingsGoalAmount: Prisma.Decimal;
  cycleDiscretionaryPool: Prisma.Decimal;
  poolStartOfDay: Prisma.Decimal;
  dailyAllowance: Prisma.Decimal;
  spentToday: Prisma.Decimal;
  remainingToday: Prisma.Decimal;
  overBudgetBy: Prisma.Decimal;
  daysRemainingInCycle: number;
  paceStatus: 'AHEAD' | 'ON_TRACK' | 'BEHIND' | 'OVER_BUDGET';
  cycleStartDate: Date;
  cycleEndDate: Date;
  todayStartDate: Date;
  summaryText: string;
}

export function getZonedDateParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parseInt(parts.find((p) => p.type === type)?.value || '0', 10);
  return {
    year: get('year'),
    month: get('month'), // 1-12
    day: get('day'),
    hour: get('hour'),
    minute: get('minute'),
    second: get('second'),
  };
}

export function getStartOfDayInTimezone(date: Date, timeZone: string): Date {
  const p = getZonedDateParts(date, timeZone);
  const localIso = `${p.year.toString().padStart(4, '0')}-${p.month.toString().padStart(2, '0')}-${p.day.toString().padStart(2, '0')}T00:00:00`;
  const tempDate = new Date(localIso + 'Z');
  const tp = getZonedDateParts(tempDate, timeZone);
  const diffMinutes = (tp.hour * 60 + tp.minute) + (tp.day - p.day) * 1440;
  return new Date(tempDate.getTime() - diffMinutes * 60 * 1000);
}

export function getEndOfDayInTimezone(date: Date, timeZone: string): Date {
  const start = getStartOfDayInTimezone(date, timeZone);
  // End of day is start of day + 24 hours - 1 millisecond
  return new Date(start.getTime() + 24 * 60 * 60 * 1000 - 1);
}

/**
 * Calculates cycle start and end boundaries based on salary cycle day and timezone.
 */
export function getCycleBoundaries(referenceDate: Date, cycleDay: number, timeZone: string) {
  const p = getZonedDateParts(referenceDate, timeZone);
  let cycleStartYear = p.year;
  let cycleStartMonth = p.month;

  if (p.day < cycleDay) {
    // Current cycle started in previous month
    cycleStartMonth -= 1;
    if (cycleStartMonth === 0) {
      cycleStartMonth = 12;
      cycleStartYear -= 1;
    }
  }

  // Calculate start timestamp
  const startIso = `${cycleStartYear.toString().padStart(4, '0')}-${cycleStartMonth.toString().padStart(2, '0')}-${cycleDay.toString().padStart(2, '0')}T00:00:00`;
  const tempStart = new Date(startIso + 'Z');
  const tpStart = getZonedDateParts(tempStart, timeZone);
  const diffMinutesStart = (tpStart.hour * 60 + tpStart.minute) + (tpStart.day - cycleDay) * 1440;
  const cycleStartDate = new Date(tempStart.getTime() - diffMinutesStart * 60 * 1000);

  // Next cycle starts 1 month later
  let nextCycleMonth = cycleStartMonth + 1;
  let nextCycleYear = cycleStartYear;
  if (nextCycleMonth > 12) {
    nextCycleMonth = 1;
    nextCycleYear += 1;
  }
  const nextStartIso = `${nextCycleYear.toString().padStart(4, '0')}-${nextCycleMonth.toString().padStart(2, '0')}-${cycleDay.toString().padStart(2, '0')}T00:00:00`;
  const tempNext = new Date(nextStartIso + 'Z');
  const tpNext = getZonedDateParts(tempNext, timeZone);
  const diffMinutesNext = (tpNext.hour * 60 + tpNext.minute) + (tpNext.day - cycleDay) * 1440;
  const nextCycleStartDate = new Date(tempNext.getTime() - diffMinutesNext * 60 * 1000);

  // End of current cycle is 1 millisecond before next cycle start
  const cycleEndDate = new Date(nextCycleStartDate.getTime() - 1);

  return { cycleStartDate, cycleEndDate };
}

/**
 * Calculates user's dynamic Safe-to-Spend allowance for today.
 */
export async function calculateSafeToSpend(
  userId: string,
  now: Date = new Date()
): Promise<SafeToSpendResult> {
  const zero = new Prisma.Decimal(0);

  // 1. Fetch user profile and fixed bills
  const [profile, fixedBills, user] = await Promise.all([
    prisma.userFinancialProfile.findUnique({ where: { userId } }),
    prisma.fixedBill.findMany({ where: { userId, isActive: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { timezone: true } }),
  ]);

  const timezone = user?.timezone || 'Asia/Kolkata';

  if (!profile) {
    const todayStart = getStartOfDayInTimezone(now, timezone);
    const todayEnd = getEndOfDayInTimezone(now, timezone);
    const todaySpend = await calculateTrueSpend(userId, todayStart, todayEnd);

    return {
      hasProfile: false,
      monthlyIncome: zero,
      totalFixedBills: zero,
      savingsGoalAmount: zero,
      cycleDiscretionaryPool: zero,
      poolStartOfDay: zero,
      dailyAllowance: zero,
      spentToday: todaySpend.trueSpend,
      remainingToday: zero,
      overBudgetBy: zero,
      daysRemainingInCycle: 0,
      paceStatus: 'ON_TRACK',
      cycleStartDate: todayStart,
      cycleEndDate: todayEnd,
      todayStartDate: todayStart,
      summaryText: 'Set up your financial profile to activate dynamic Safe-to-Spend daily allowance.',
    };
  }

  const { cycleStartDate, cycleEndDate } = getCycleBoundaries(now, profile.budgetCycleDay, timezone);
  const todayStart = getStartOfDayInTimezone(now, timezone);
  const todayEnd = getEndOfDayInTimezone(now, timezone);

  // 2. Sum fixed commitments
  const totalFixedBills = fixedBills.reduce(
    (acc, b) => acc.plus(b.amount),
    zero
  );

  // 3. Compute savings goal
  const savingsGoalAmount = profile.monthlyIncome
    .times(profile.savingsGoalRate)
    .dividedBy(100)
    .toDecimalPlaces(2);

  // 4. Total cycle discretionary pool
  const cycleDiscretionaryPool = profile.monthlyIncome
    .minus(totalFixedBills)
    .minus(savingsGoalAmount);

  // 5. Spend prior to today in current cycle (cycleStartDate to todayStart - 1ms)
  const priorSpendEnd = new Date(todayStart.getTime() - 1);
  let priorVariableSpend = zero;
  if (priorSpendEnd > cycleStartDate) {
    const priorSpendResult = await calculateTrueSpend(userId, cycleStartDate, priorSpendEnd);
    priorVariableSpend = priorSpendResult.variableSpend;
  }

  // 6. Spend today
  const todaySpendResult = await calculateTrueSpend(userId, todayStart, todayEnd);
  const spentToday = todaySpendResult.variableSpend;

  // 7. Start of day discretionary pool
  const poolStartOfDay = cycleDiscretionaryPool.minus(priorVariableSpend);

  // 8. Count days remaining in cycle including today
  const msRemaining = cycleEndDate.getTime() - todayStart.getTime();
  const daysRemainingInCycle = Math.max(1, Math.ceil(msRemaining / (24 * 60 * 60 * 1000)));

  // 9. Calculate Daily Allowance & Remaining Today
  let dailyAllowance = zero;
  let remainingToday = zero;
  let overBudgetBy = zero;
  let paceStatus: 'AHEAD' | 'ON_TRACK' | 'BEHIND' | 'OVER_BUDGET' = 'ON_TRACK';

  if (poolStartOfDay.isNegative() || poolStartOfDay.isZero()) {
    dailyAllowance = zero;
    remainingToday = zero;
    overBudgetBy = poolStartOfDay.abs().plus(spentToday);
    paceStatus = 'OVER_BUDGET';
  } else {
    dailyAllowance = poolStartOfDay.dividedBy(daysRemainingInCycle).toDecimalPlaces(2);
    const diff = dailyAllowance.minus(spentToday);
    remainingToday = diff.isNegative() ? zero : diff;

    if (spentToday.greaterThan(dailyAllowance)) {
      paceStatus = 'BEHIND';
    } else if (spentToday.lessThan(dailyAllowance.times(0.85))) {
      paceStatus = 'AHEAD';
    } else {
      paceStatus = 'ON_TRACK';
    }
  }

  const summaryText = paceStatus === 'OVER_BUDGET'
    ? `Over monthly budget by ₹${overBudgetBy.toFixed(2)}. Allowance paused at ₹0.`
    : `Safe to spend today: ₹${dailyAllowance.toFixed(2)}. Remaining: ₹${remainingToday.toFixed(2)}.`;

  return {
    hasProfile: true,
    monthlyIncome: profile.monthlyIncome,
    totalFixedBills,
    savingsGoalAmount,
    cycleDiscretionaryPool,
    poolStartOfDay,
    dailyAllowance,
    spentToday,
    remainingToday,
    overBudgetBy,
    daysRemainingInCycle,
    paceStatus,
    cycleStartDate,
    cycleEndDate,
    todayStartDate: todayStart,
    summaryText,
  };
}
