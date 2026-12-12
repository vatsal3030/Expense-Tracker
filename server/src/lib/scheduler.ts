import prisma from './prisma';
import { calculateSafeToSpend, getZonedDateParts } from './safeToSpend';
import { generateNightlyVerdict } from './toneEngine';
import { sendPushNotification } from './push';

const SCHEDULER_LOCK_ID = 849201;

/**
 * Executes localized Daily Pulse dispatches (Morning Brief & Nightly Verdict).
 * Protected by PostgreSQL advisory lock to ensure single execution across clustered server instances.
 */
export async function runDailyPulseScheduler(): Promise<{ morningCount: number; nightlyCount: number }> {
  let lockAcquired = false;

  try {
    const lockResult = await prisma.$queryRaw<Array<{ acquired: boolean }>>`
      SELECT pg_try_advisory_lock(${SCHEDULER_LOCK_ID}) as acquired;
    `;
    lockAcquired = Boolean(lockResult[0]?.acquired);

    if (!lockAcquired) {
      // Another server instance holds the lock
      return { morningCount: 0, nightlyCount: 0 };
    }

    const now = new Date();
    let morningCount = 0;
    let nightlyCount = 0;

    // Fetch active users with financial profiles and push enabled
    const profiles = await prisma.userFinancialProfile.findMany({
      where: { pushEnabled: true },
      include: {
        user: { select: { id: true, timezone: true } },
      },
    });

    for (const profile of profiles) {
      const timezone = profile.user.timezone || 'Asia/Kolkata';
      const p = getZonedDateParts(now, timezone);
      const currentTimeStr = `${p.hour.toString().padStart(2, '0')}:${p.minute.toString().padStart(2, '0')}`;

      // 1. Check Morning Brief Window (within 15 minutes of profile morningBriefTime)
      if (isTimeMatch(currentTimeStr, profile.morningBriefTime)) {
        try {
          const safeToSpend = await calculateSafeToSpend(profile.userId, now);
          const allowance = safeToSpend.dailyAllowance.toFixed(0);

          await sendPushNotification(profile.userId, {
            title: '🌅 Morning Brief • Safe-to-Spend',
            body: `Good morning! Safe to spend today: ₹${allowance}. Tap to view your live meter.`,
            url: '/dashboard',
            tag: `morning-${p.year}-${p.month}-${p.day}`,
          });
          morningCount += 1;
        } catch (e) {
          console.error(`Morning brief dispatch error for ${profile.userId}:`, e);
        }
      }

      // 2. Check Nightly Verdict Window (within 15 minutes of profile nightlyVerdictTime)
      if (isTimeMatch(currentTimeStr, profile.nightlyVerdictTime)) {
        try {
          const safeToSpend = await calculateSafeToSpend(profile.userId, now);
          const topExpense = await prisma.expense.findFirst({
            where: { paidById: profile.userId, isDeleted: false },
            orderBy: { amount: 'desc' },
            select: { category: true },
          });

          const verdict = generateNightlyVerdict({
            dailyAllowance: safeToSpend.dailyAllowance,
            spentToday: safeToSpend.spentToday,
            remainingToday: safeToSpend.remainingToday,
            overBudgetBy: safeToSpend.overBudgetBy,
            topCategory: topExpense?.category,
            budgetTone: profile.budgetTone,
            tonePausedUntil: profile.tonePausedUntil,
          });

          await sendPushNotification(profile.userId, {
            title: `🌙 Nightly Verdict • Grade ${verdict.grade}`,
            body: `${verdict.headline}: "${verdict.verdictCopy}"`,
            url: '/dashboard',
            tag: `nightly-${p.year}-${p.month}-${p.day}`,
          });
          nightlyCount += 1;
        } catch (e) {
          console.error(`Nightly verdict dispatch error for ${profile.userId}:`, e);
        }
      }
    }

    return { morningCount, nightlyCount };
  } catch (error: any) {
    if (
      error?.name === 'PrismaClientInitializationError' ||
      error?.message?.includes('Can\'t reach database server') ||
      error?.message?.includes('ConnectionReset')
    ) {
      console.warn('⚠️ [Daily Pulse] Database warming up or unreachable, skipping this scheduler cycle.');
    } else {
      console.error('Daily pulse scheduler error:', error);
    }
    return { morningCount: 0, nightlyCount: 0 };
  } finally {
    if (lockAcquired) {
      await prisma.$queryRaw`SELECT pg_advisory_unlock(${SCHEDULER_LOCK_ID});`.catch(() => {});
    }
  }
}

/**
 * Checks if current time is within +/- 15 minutes of target time (HH:mm)
 */
function isTimeMatch(current: string, target: string): boolean {
  const [cH, cM] = current.split(':').map(Number);
  const [tH, tM] = target.split(':').map(Number);

  const currentMinutes = cH * 60 + cM;
  const targetMinutes = tH * 60 + tM;

  const diff = Math.abs(currentMinutes - targetMinutes);
  return diff <= 15;
}

/**
 * Starts the background interval runner in monolith server
 */
export function startDailyPulseScheduler(intervalMs = 15 * 60 * 1000): NodeJS.Timeout {
  // Run once after 10s cold-start delay
  setTimeout(() => {
    runDailyPulseScheduler().catch(() => {});
  }, 10000);

  // Then run every 15 minutes
  return setInterval(() => {
    runDailyPulseScheduler().catch(() => {});
  }, intervalMs);
}
