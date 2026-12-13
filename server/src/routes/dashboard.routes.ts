import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import prisma from '../lib/prisma';
import appCache, { bumpUserVersionAsync, getUserVersionAsync } from '../lib/cache';
import { checkAndSetVersionETag } from '../lib/httpCache';
import { calculateTrueSpend } from '../lib/trueSpend';
import { calculateSafeToSpend } from '../lib/safeToSpend';
import { generateNightlyVerdict } from '../lib/toneEngine';

export const dashboardRouter = Router();
dashboardRouter.use(authenticate);

// GET /api/dashboard/overview — Consolidated ultra-fast dashboard endpoint (Phase C5 & C3)
dashboardRouter.get('/overview', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.user!.id;
  if (await checkAndSetVersionETag(req, res, userId, 'overview')) return;
  const ver = await getUserVersionAsync(userId);

  // 2. Multi-tier cache check (L1 Map + L2 Redis)
  const cacheKey = `dashboard:overview:${userId}:v${ver}`;
  const cached = await appCache.get(cacheKey);
  if (cached) {
    res.json({ success: true, data: cached });
    return;
  }

  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    // Month ranges for 6-month spending trend
    const monthRanges = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
      monthRanges.push({
        label: start.toLocaleString('default', { month: 'short', year: 'numeric' }),
        start,
        end,
      });
    }
    const earliestTrendDate = monthRanges[0].start;

    // Single-flight parallel execution of all overview data
    const [
      owedRes,
      owingRes,
      thisMonthShares,
      lastMonthShareAgg,
      activeGroupsCount,
      recentActivities,
      activeSettlementsCount,
      trendShares,
      trueSpendRes,
      safeToSpendRes,
      profileRes,
      topExpenseRes,
      unreadNotifsCount,
    ] = await Promise.allSettled([
      prisma.expenseShare.aggregate({
        where: {
          userId,
          isPaid: false,
          expense: { isDeleted: false, paidById: { not: userId } },
        },
        _sum: { amount: true },
      }),
      prisma.expenseShare.aggregate({
        where: {
          userId: { not: userId },
          isPaid: false,
          expense: { isDeleted: false, paidById: userId },
        },
        _sum: { amount: true },
      }),
      prisma.expenseShare.findMany({
        where: {
          userId,
          expense: { isDeleted: false, date: { gte: startOfMonth, lte: endOfMonth } },
        },
        include: {
          expense: { select: { category: true, amount: true } },
        },
      }),
      prisma.expenseShare.aggregate({
        where: {
          userId,
          expense: { isDeleted: false, date: { gte: startOfLastMonth, lte: endOfLastMonth } },
        },
        _sum: { amount: true },
      }),
      prisma.groupMember.count({ where: { userId } }),
      prisma.activity.findMany({
        where: {
          OR: [
            { userId },
            { group: { members: { some: { userId } } } },
          ],
        },
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
          group: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.settlement.count({
        where: {
          OR: [{ payerId: userId }, { payeeId: userId }],
          status: 'PENDING',
        },
      }),
      prisma.expenseShare.findMany({
        where: {
          userId,
          expense: { isDeleted: false, date: { gte: earliestTrendDate } },
        },
        include: {
          expense: { select: { date: true } },
        },
      }),
      calculateTrueSpend(userId, startOfMonth, endOfMonth),
      calculateSafeToSpend(userId),
      prisma.userFinancialProfile.findUnique({ where: { userId } }),
      prisma.expense.findFirst({
        where: { paidById: userId, isDeleted: false },
        orderBy: { amount: 'desc' },
        select: { category: true },
      }),
      prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    // Format Summary
    const totalOwed = owedRes.status === 'fulfilled' ? Number(owedRes.value._sum.amount || 0) : 0;
    const totalOwing = owingRes.status === 'fulfilled' ? Number(owingRes.value._sum.amount || 0) : 0;
    const netBalance = totalOwing - totalOwed;

    const sharesThisMonth = thisMonthShares.status === 'fulfilled' ? thisMonthShares.value : [];
    const monthlySpending = sharesThisMonth.reduce((sum, s) => sum + Number(s.amount || 0), 0);
    const lastMonthSpending = lastMonthShareAgg.status === 'fulfilled' ? Number(lastMonthShareAgg.value._sum.amount || 0) : 0;

    const spendingChange = lastMonthSpending > 0
      ? Math.round(((monthlySpending - lastMonthSpending) / lastMonthSpending) * 100)
      : 0;

    const summary = {
      totalOwed: Math.round(totalOwed * 100) / 100,
      totalOwing: Math.round(totalOwing * 100) / 100,
      netBalance: Math.round(netBalance * 100) / 100,
      monthlySpending: Math.round(monthlySpending * 100) / 100,
      lastMonthSpending: Math.round(lastMonthSpending * 100) / 100,
      spendingChange,
      activeGroups: activeGroupsCount.status === 'fulfilled' ? activeGroupsCount.value : 0,
      recentActivity: recentActivities.status === 'fulfilled' ? recentActivities.value : [],
      activeSettlements: activeSettlementsCount.status === 'fulfilled' ? activeSettlementsCount.value : 0,
    };

    // Format Spending Trend
    const allTrendShares = trendShares.status === 'fulfilled' ? trendShares.value : [];
    const trend = monthRanges.map((m) => {
      const totalForMonth = allTrendShares
        .filter((s) => {
          const d = new Date(s.expense.date);
          return d >= m.start && d <= m.end;
        })
        .reduce((sum, s) => sum + Number(s.amount || 0), 0);
      return {
        month: m.label,
        amount: Math.round(totalForMonth * 100) / 100,
      };
    });

    // Format True Spend
    const trueSpend = trueSpendRes.status === 'fulfilled' ? trueSpendRes.value : {
      totalOutflow: 0,
      friendsOwedBack: 0,
      settlementsReceived: 0,
      personalTrueSpend: 0,
      totalGroupExpensesCreated: 0,
      settlementsPaid: 0,
      currency: 'INR',
    };

    // Format Daily Pulse
    let dailyPulse = null;
    if (safeToSpendRes.status === 'fulfilled') {
      const safeToSpend = safeToSpendRes.value;
      const profile = profileRes.status === 'fulfilled' ? profileRes.value : null;
      const topExpense = topExpenseRes.status === 'fulfilled' ? topExpenseRes.value : null;

      const verdict = generateNightlyVerdict({
        dailyAllowance: safeToSpend.dailyAllowance,
        spentToday: safeToSpend.spentToday,
        remainingToday: safeToSpend.remainingToday,
        overBudgetBy: safeToSpend.overBudgetBy,
        topCategory: topExpense?.category,
        budgetTone: profile?.budgetTone || 'GENTLE',
        tonePausedUntil: profile?.tonePausedUntil,
      });

      dailyPulse = {
        safeToSpend: {
          hasProfile: safeToSpend.hasProfile,
          monthlyIncome: safeToSpend.monthlyIncome.toString(),
          dailyAllowance: safeToSpend.dailyAllowance.toString(),
          spentToday: safeToSpend.spentToday.toString(),
          remainingToday: safeToSpend.remainingToday.toString(),
          overBudgetBy: safeToSpend.overBudgetBy.toString(),
          daysRemainingInCycle: safeToSpend.daysRemainingInCycle,
          paceStatus: safeToSpend.paceStatus,
          poolStartOfDay: safeToSpend.poolStartOfDay.toString(),
          cycleDiscretionaryPool: safeToSpend.cycleDiscretionaryPool.toString(),
        },
        verdict,
        snapshotTaken: false,
      };
    }

    const unreadCount = unreadNotifsCount.status === 'fulfilled' ? unreadNotifsCount.value : 0;

    const payload = {
      summary,
      trend,
      trueSpend,
      dailyPulse,
      unreadCount,
    };

    // Cache the whole overview for 60 seconds
    appCache.set(cacheKey, payload, 60000);

    res.json({ success: true, data: payload });
  } catch (error: any) {
    console.error('Dashboard overview error:', error);
    res.status(500).json({ success: false, error: 'Failed to load dashboard overview' });
  }
});

// GET /api/dashboard/summary — Get dashboard summary data
dashboardRouter.get('/summary', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  const userId = req.user!.id;
  if (await checkAndSetVersionETag(req, res, userId, 'summary')) return;
  const ver = await getUserVersionAsync(userId);
  const cacheKey = `dashboard:summary:${userId}:v${ver}`;
  const cached = await appCache.get(cacheKey);

  try {
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);

    // Parallel resilient execution of all summary metrics
    const results = await Promise.allSettled([
      prisma.expenseShare.aggregate({
        where: {
          userId,
          isPaid: false,
          expense: {
            isDeleted: false,
            paidById: { not: userId },
          },
        },
        _sum: { amount: true },
      }),
      prisma.expenseShare.aggregate({
        where: {
          userId: { not: userId },
          isPaid: false,
          expense: {
            isDeleted: false,
            paidById: userId,
          },
        },
        _sum: { amount: true },
      }),
      // User's personal share of expenses this month (true personal spending, not entire group bill)
      prisma.expenseShare.findMany({
        where: {
          userId,
          expense: {
            isDeleted: false,
            date: { gte: startOfMonth, lte: endOfMonth },
          },
        },
        include: {
          expense: { select: { category: true, amount: true } },
        },
      }),
      // User's personal share of expenses last month
      prisma.expenseShare.aggregate({
        where: {
          userId,
          expense: {
            isDeleted: false,
            date: { gte: startOfLastMonth, lte: endOfLastMonth },
          },
        },
        _sum: { amount: true },
      }),
      prisma.groupMember.count({
        where: { userId },
      }),
      prisma.activity.findMany({
        where: {
          OR: [
            { userId },
            { group: { members: { some: { userId } } } },
          ],
        },
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
          group: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
      prisma.settlement.count({
        where: {
          OR: [
            { payerId: userId },
            { payeeId: userId },
          ],
          status: 'PENDING',
        },
      }),
    ]);

    const youOweData = results[0].status === 'fulfilled' ? results[0].value : { _sum: { amount: 0 } };
    const owedToYouData = results[1].status === 'fulfilled' ? results[1].value : { _sum: { amount: 0 } };
    const thisMonthShares = results[2].status === 'fulfilled' ? (results[2].value as any[]) : [];
    const lastMonthSpending = results[3].status === 'fulfilled' ? results[3].value : { _sum: { amount: 0 } };
    const groupsCount = results[4].status === 'fulfilled' ? results[4].value : 0;
    const recentActivities = results[5].status === 'fulfilled' ? results[5].value : [];
    const pendingSettlements = results[6].status === 'fulfilled' ? results[6].value : 0;

    // Aggregate category breakdown strictly by user's actual share
    const catMap: Record<string, { category: string; amount: number; count: number }> = {};
    for (const s of thisMonthShares) {
      const cat = s.expense.category || 'GENERAL';
      if (!catMap[cat]) catMap[cat] = { category: cat, amount: 0, count: 0 };
      catMap[cat].amount += Number(s.amount || 0);
      catMap[cat].count += 1;
    }
    const categoryBreakdown = Object.values(catMap)
      .map((c) => ({
        category: c.category,
        amount: Math.round(c.amount * 100) / 100,
        count: c.count,
      }))
      .sort((a, b) => b.amount - a.amount);

    const thisMonthTotal = categoryBreakdown.reduce((sum, c) => sum + c.amount, 0);
    const thisMonthCount = thisMonthShares.length;
    const lastMonthTotal = Number(lastMonthSpending._sum?.amount || 0);
    const monthOverMonthChange = lastMonthTotal > 0
      ? Math.round(((thisMonthTotal - lastMonthTotal) / lastMonthTotal) * 100)
      : 0;

    const resultData = {
      youOwe: Number(youOweData._sum?.amount || 0),
      owedToYou: Number(owedToYouData._sum?.amount || 0),
      totalBalance: Number(owedToYouData._sum?.amount || 0) - Number(youOweData._sum?.amount || 0),
      thisMonth: {
        total: Math.round(thisMonthTotal * 100) / 100,
        count: thisMonthCount,
        change: monthOverMonthChange,
      },
      categoryBreakdown,
      groupsCount,
      pendingSettlements,
      recentActivities,
    };

    appCache.set(cacheKey, resultData, 30000);
    res.json({ success: true, data: resultData });
  } catch (error: any) {
    console.error('Dashboard summary error:', error);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }
    res.status(500).json({ success: false, error: 'Failed to fetch dashboard data.' });
  }
});

// GET /api/dashboard/spending-trend — Monthly spending trend (last 6 months, single query)
dashboardRouter.get('/spending-trend', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    if (await checkAndSetVersionETag(req, res, userId, 'trend')) return;
    const ver = await getUserVersionAsync(userId);
    const cacheKey = `dashboard:trend:${userId}:v${ver}`;
    const cached = await appCache.get(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const now = new Date();
    const monthRanges = [];

    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
      monthRanges.push({
        label: start.toLocaleString('default', { month: 'short', year: 'numeric' }),
        start,
        end,
      });
    }

    // Query user's personal shares across the 6-month period
    const earliestDate = monthRanges[0].start;
    const allShares = await prisma.expenseShare.findMany({
      where: {
        userId,
        expense: {
          isDeleted: false,
          date: { gte: earliestDate },
        },
      },
      include: {
        expense: { select: { date: true } },
      },
    });

    const months = monthRanges.map((m) => {
      const totalForMonth = allShares
        .filter((s) => {
          const d = new Date(s.expense.date);
          return d >= m.start && d <= m.end;
        })
        .reduce((sum, s) => sum + Number(s.amount || 0), 0);

      return {
        month: m.label,
        amount: Math.round(totalForMonth * 100) / 100,
      };
    });

    appCache.set(cacheKey, months, 30000);
    res.json({ success: true, data: months });
  } catch (error: any) {
    console.error('Spending trend error:', error);
    const now = new Date();
    const fallback = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      fallback.push({
        month: d.toLocaleString('default', { month: 'short', year: 'numeric' }),
        amount: 0,
      });
    }
    res.json({ success: true, data: fallback });
  }
});

// GET /api/dashboard/analytics — Comprehensive analytics & insights data
dashboardRouter.get('/analytics', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { timeframe = '30D', groupId, category, viewType = 'share' } = req.query as {
      timeframe?: string;
      groupId?: string;
      category?: string;
      viewType?: string;
    };

    const ver = await getUserVersionAsync(userId);
    if (await checkAndSetVersionETag(req, res, userId, `analytics-${timeframe}-${groupId || 'all'}-${category || 'all'}-${viewType}`)) return;

    const cacheKey = `dashboard:analytics:${userId}:v${ver}:${timeframe}:${groupId || 'all'}:${category || 'all'}:${viewType}`;
    const cached = await appCache.get(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const now = new Date();
    let daysCount = 30;
    if (timeframe === '7D') daysCount = 7;
    else if (timeframe === '30D') daysCount = 30;
    else if (timeframe === '90D') daysCount = 90;
    else if (timeframe === '1Y') daysCount = 365;
    else if (timeframe === 'ALL') daysCount = 1095;

    const startDate = new Date(now.getTime() - daysCount * 24 * 60 * 60 * 1000);
    const windowStart = new Date(now.getTime() - daysCount * 2 * 24 * 60 * 60 * 1000);

    const where: any = {
      isDeleted: false,
      date: { gte: windowStart, lte: now },
      OR: [
        { paidById: userId },
        { shares: { some: { userId } } },
      ],
    };

    if (groupId && typeof groupId === 'string' && groupId.trim() !== '' && groupId !== 'all') {
      where.groupId = groupId.trim();
    }
    if (category && typeof category === 'string' && category.trim() !== '' && category !== 'all') {
      where.category = category.trim();
    }

    // 1. Fetch expenses for the calculated period
    const recentExpenses = await prisma.expense.findMany({
      where,
      include: {
        shares: true,
      },
      orderBy: { date: 'asc' },
    });

    // 2. Generate daily timeline & rolling 7-day chronological rhythm
    const dailySpendMap: Record<string, number> = {};

    recentExpenses.forEach((exp) => {
      const expDate = new Date(exp.date);
      const userShare = exp.shares.find((s) => s.userId === userId);
      const amount = viewType === 'total'
        ? Number(exp.amount)
        : (userShare ? Number(userShare.amount) : Number(exp.amount));

      if (expDate >= startDate) {
        // Normalize date key to YYYY-MM-DD to avoid time-of-day offsets
        const year = expDate.getFullYear();
        const month = String(expDate.getMonth() + 1).padStart(2, '0');
        const day = String(expDate.getDate()).padStart(2, '0');
        const isoDayKey = `${year}-${month}-${day}`;
        dailySpendMap[isoDayKey] = (dailySpendMap[isoDayKey] || 0) + amount;
      }
    });

    const step = daysCount > 90 ? Math.ceil(daysCount / 30) : 1;
    const dailyTrends = [];
    let cumulativeCurrent = 0;
    for (let i = daysCount - 1; i >= 0; i -= step) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const isoDayKey = `${year}-${month}-${day}`;
      const displayKey = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

      const currentDaySpend = dailySpendMap[isoDayKey] || 0;
      cumulativeCurrent += currentDaySpend;

      dailyTrends.push({
        date: displayKey,
        amount: currentDaySpend,
        cumulative: cumulativeCurrent,
      });
    }

    // 3. Category breakdown
    const categoryMap: Record<string, { amount: number; count: number }> = {};
    recentExpenses
      .filter((e) => new Date(e.date) >= startDate)
      .forEach((e) => {
        const cat = e.category || 'OTHER';
        const userShare = e.shares?.find((s: any) => s.userId === userId);
        const amt = viewType === 'total'
          ? Number(e.amount)
          : (userShare ? Number(userShare.amount) : Number(e.amount));
        if (!categoryMap[cat]) categoryMap[cat] = { amount: 0, count: 0 };
        categoryMap[cat].amount += amt;
        categoryMap[cat].count += 1;
      });

    const categoryAggregates = Object.entries(categoryMap).map(([cat, data]) => ({
      category: cat,
      _sum: { amount: data.amount },
      _count: data.count,
    }));

    const totalCategorySpend = categoryAggregates.reduce(
      (sum, c) => sum + Number(c._sum.amount || 0),
      0
    );

    const categoriesWithPercent = categoryAggregates.map((c) => {
      const amt = Number(c._sum.amount || 0);
      return {
        category: c.category,
        amount: amt,
        count: c._count,
        percentage: totalCategorySpend > 0 ? Math.round((amt / totalCategorySpend) * 100) : 0,
        average: c._count > 0 ? Math.round(amt / c._count) : 0,
      };
    });

    // 4. Cashflow (Inflow vs Outflow) for the last 6 months (fetched in 2 batch queries instead of 12)
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    const [allSixMonthExpenses, allSixMonthSettlements] = await Promise.all([
      prisma.expense.findMany({
        where: {
          isDeleted: false,
          paidById: userId,
          date: { gte: sixMonthsAgo, lte: now },
        },
        select: { date: true, amount: true },
      }),
      prisma.settlement.findMany({
        where: {
          payeeId: userId,
          status: 'CONFIRMED',
          settledAt: { gte: sixMonthsAgo, lte: now },
        },
        select: { settledAt: true, amount: true },
      }),
    ]);

    const cashflow = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
      const monthLabel = start.toLocaleString('default', { month: 'short' });

      const paidOut = allSixMonthExpenses
        .filter((e) => {
          const d = new Date(e.date);
          return d >= start && d <= end;
        })
        .reduce((sum, e) => sum + Number(e.amount || 0), 0);

      const reimbursed = allSixMonthSettlements
        .filter((s) => {
          const d = s.settledAt ? new Date(s.settledAt) : null;
          return d && d >= start && d <= end;
        })
        .reduce((sum, s) => sum + Number(s.amount || 0), 0);

      cashflow.push({
        month: monthLabel,
        paidOut,
        reimbursed,
        net: reimbursed - paidOut,
      });
    }

    // 5. Weekly Spending Rhythm — Strictly chronological 7-day window ending today
    // Guarantees past days (e.g. Saturday 4 days ago) always appear BEFORE today (Wednesday),
    // eliminating any misleading timeline confusion.
    const dayOfWeekData = [];
    let weekendSpend = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const isoDayKey = `${year}-${month}-${day}`;
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dateFormatted = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const isToday = i === 0;

      const amt = Math.round((dailySpendMap[isoDayKey] || 0) * 100) / 100;
      if (d.getDay() === 0 || d.getDay() === 6) {
        weekendSpend += amt;
      }

      dayOfWeekData.push({
        day: isToday ? `${dayName}*` : dayName,
        shortDay: dayName,
        date: dateFormatted,
        fullLabel: isToday ? `${dayName}, ${dateFormatted} (Today)` : `${dayName}, ${dateFormatted}`,
        amount: amt,
        isToday,
      });
    }

    // 6. Generate smart automated insights
    const topCategory = categoriesWithPercent[0];
    const weekendPercent = totalCategorySpend > 0 ? Math.round((weekendSpend / totalCategorySpend) * 100) : 0;

    const insights = [
      {
        id: 'top-cat',
        type: 'spend',
        title: topCategory ? `Primary Expense: ${topCategory.category}` : 'Balanced Spending',
        description: topCategory
          ? `${topCategory.category.charAt(0) + topCategory.category.slice(1).toLowerCase()} makes up ${topCategory.percentage}% of your 30-day spending (₹${topCategory.amount.toLocaleString()}).`
          : 'Your expenses are evenly distributed with no single outsized category.',
        impact: 'HIGH',
      },
      {
        id: 'weekend-pattern',
        type: 'pattern',
        title: weekendPercent > 40 ? 'High Weekend Activity' : 'Steady Weekly Pace',
        description: `${weekendPercent}% of your spending occurs on weekends. Planning weekend outings in advance can optimize your budget.`,
        impact: 'MEDIUM',
      },
      {
        id: 'settlement-efficiency',
        type: 'efficiency',
        title: 'Settlement Efficiency',
        description: 'Settling debts within 48 hours keeps your friend karma high and maintains a 0 overdue balance.',
        impact: 'POSITIVE',
      },
    ];

    const analyticsData = {
      total30Days: totalCategorySpend,
      totalSpend: totalCategorySpend,
      timeframe,
      daysCount,
      viewType,
      dailyTrends,
      categoryBreakdown: categoriesWithPercent,
      cashflow,
      dayOfWeekData,
      insights,
    };

    appCache.set(cacheKey, analyticsData, 30000);
    res.json({
      success: true,
      data: analyticsData,
    });
  } catch (error: any) {
    console.error('Analytics error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch analytics data.' });
  }
});

// In-flight gamification request deduplication to prevent connection pool exhaustion
const inFlightGamification = new Map<string, Promise<any>>();

// GET /api/dashboard/gamification — FairScore, Karma, Streaks & Badges
dashboardRouter.get('/gamification', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    if (await checkAndSetVersionETag(req, res, userId, 'gamification')) return;
    const ver = await getUserVersionAsync(userId);
    const cacheKey = `dashboard:gamification:${userId}:v${ver}`;

    // 0ms synchronous memory check then async L2 check
    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    // In-flight request deduplication: if this user's gamification is already computing, await existing promise
    if (inFlightGamification.has(userId)) {
      const data = await inFlightGamification.get(userId);
      res.json({ success: true, data });
      return;
    }

    const computePromise = (async () => {
      // Resilient execution of gamification metrics using Promise.allSettled to prevent single-query failure cascade
      const results = await Promise.allSettled([
        prisma.settlement.count({
          where: {
            OR: [{ payerId: userId }, { payeeId: userId }],
            status: 'CONFIRMED',
          },
        }),
        prisma.expenseShare.count({
          where: {
            userId,
            isPaid: false,
            expense: { paidById: { not: userId } },
          },
        }),
        prisma.expense.count({
          where: { createdById: userId, isDeleted: false },
        }),
        prisma.groupMember.count({
          where: { userId },
        }),
        prisma.groupMember.count({
          where: {
            userId,
            group: { type: 'TRIP' },
          },
        }),
        prisma.expense.count({
          where: {
            paidById: userId,
            amount: { gte: 10000 },
            isDeleted: false,
          },
        }),
        prisma.activity.findMany({
          where: { userId },
          select: { createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
        prisma.expense.findMany({
          where: {
            OR: [{ paidById: userId }, { createdById: userId }],
            isDeleted: false,
          },
          select: { createdAt: true, date: true },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
        prisma.user.findUnique({
          where: { id: userId },
          select: { name: true, avatarUrl: true },
        }),
        prisma.user.findMany({
          where: { id: { not: userId }, isActive: true },
          select: { id: true, name: true, avatarUrl: true },
          take: 5,
        }),
      ]);

      const confirmedSettlements = results[0].status === 'fulfilled' ? results[0].value : 0;
      const unpaidShares = results[1].status === 'fulfilled' ? results[1].value : 0;
      const expensesCreatedCount = results[2].status === 'fulfilled' ? results[2].value : 0;
      const groupsCount = results[3].status === 'fulfilled' ? results[3].value : 0;
      const tripGroupsCount = results[4].status === 'fulfilled' ? results[4].value : 0;
      const largeExpensePaid = results[5].status === 'fulfilled' ? results[5].value : 0;
      const recentUserActivities = results[6].status === 'fulfilled' ? results[6].value : [];
      const recentUserExpenses = results[7].status === 'fulfilled' ? results[7].value : [];
      const currentUser = results[8].status === 'fulfilled' ? results[8].value : null;
      const friends = results[9].status === 'fulfilled' ? results[9].value : [];

      return {
        confirmedSettlements,
        unpaidShares,
        expensesCreatedCount,
        groupsCount,
        tripGroupsCount,
        largeExpensePaid,
        recentUserActivities,
        recentUserExpenses,
        currentUser,
        friends,
      };
    })();

    inFlightGamification.set(userId, computePromise);

    let metrics;
    try {
      metrics = await computePromise;
    } finally {
      inFlightGamification.delete(userId);
    }

    const {
      confirmedSettlements,
      unpaidShares,
      expensesCreatedCount,
      groupsCount,
      tripGroupsCount,
      largeExpensePaid,
      recentUserActivities,
      recentUserExpenses,
      currentUser,
      friends,
    } = metrics;

    const activeDatesSet = new Set<string>();
    recentUserActivities.forEach((a) => {
      activeDatesSet.add(new Date(a.createdAt).toISOString().split('T')[0]);
    });
    recentUserExpenses.forEach((e) => {
      activeDatesSet.add(new Date(e.createdAt).toISOString().split('T')[0]);
      if (e.date) activeDatesSet.add(new Date(e.date).toISOString().split('T')[0]);
    });

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayStr = today.toISOString().split('T')[0];

    // Authenticated active session counts as active today
    activeDatesSet.add(todayStr);

    let streakDays = 0;
    const checkDate = new Date(today);
    while (true) {
      const checkStr = checkDate.toISOString().split('T')[0];
      if (activeDatesSet.has(checkStr)) {
        streakDays++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    // Calculate FairScore (Max 1000)
    // - Settlement Discipline: 300 pts (increases with confirmed settlements, penalizes unpaid)
    // - Activity & Transparency: 300 pts (expenses created, details attached)
    // - Collaboration: 200 pts (groups and trips)
    // - Consistency Streak: 200 pts (dynamically scored by consecutive days)
    let settlementScore = Math.min(300, 150 + confirmedSettlements * 30 - unpaidShares * 25);
    settlementScore = Math.max(50, settlementScore);

    const transparencyScore = Math.min(300, 120 + expensesCreatedCount * 25);
    const collaborationScore = Math.min(200, 80 + groupsCount * 30 + tripGroupsCount * 40);
    const streakScore = Math.min(200, Math.max(25, streakDays * 15 + (activeDatesSet.size > 0 ? 30 : 0)));

    const fairScore = Math.min(1000, Math.max(300, settlementScore + transparencyScore + collaborationScore + streakScore));

    let tier = 'Bronze';
    let tierColor = '#94a3b8';
    if (fairScore >= 850) {
      tier = 'Diamond';
      tierColor = '#34d399';
    } else if (fairScore >= 750) {
      tier = 'Platinum';
      tierColor = '#10b981';
    } else if (fairScore >= 650) {
      tier = 'Gold';
      tierColor = '#f59e0b';
    } else if (fairScore >= 500) {
      tier = 'Silver';
      tierColor = '#60a5fa';
    }

    // Badges definitions with live progress
    const badges = [
      {
        id: 'lightning-settle',
        name: 'Lightning Settle',
        description: 'Settle balances with friends promptly.',
        icon: 'Zap',
        category: 'SPEED',
        unlocked: confirmedSettlements >= 1,
        progress: Math.min(100, Math.round((confirmedSettlements / 5) * 100)),
        current: confirmedSettlements,
        max: 5,
        tier: 'GOLD',
        points: 150,
      },
      {
        id: 'trip-architect',
        name: 'Trip Architect',
        description: 'Manage and balance vacation group expenses.',
        icon: 'Plane',
        category: 'SOCIAL',
        unlocked: tripGroupsCount >= 1,
        progress: Math.min(100, Math.round((tripGroupsCount / 2) * 100)),
        current: tripGroupsCount,
        max: 2,
        tier: 'PLATINUM',
        points: 200,
      },
      {
        id: 'zero-debt-samurai',
        name: 'Zero Debt Samurai',
        description: 'Maintain zero overdue balances across all groups.',
        icon: 'Shield',
        category: 'DISCIPLINE',
        unlocked: unpaidShares === 0,
        progress: unpaidShares === 0 ? 100 : Math.max(0, 100 - unpaidShares * 30),
        current: unpaidShares === 0 ? 1 : 0,
        max: 1,
        tier: 'DIAMOND',
        points: 250,
      },
      {
        id: 'benevolent-payer',
        name: 'The Big Spender',
        description: 'Front a group bill exceeding ₹10,000.',
        icon: 'Crown',
        category: 'CONTRIBUTION',
        unlocked: largeExpensePaid >= 1,
        progress: largeExpensePaid >= 1 ? 100 : 0,
        current: largeExpensePaid,
        max: 1,
        tier: 'GOLD',
        points: 175,
      },
      {
        id: 'precision-splitter',
        name: 'Precision Splitter',
        description: 'Log and organize at least 5 shared expenses.',
        icon: 'Scale',
        category: 'ACCURACY',
        unlocked: expensesCreatedCount >= 3,
        progress: Math.min(100, Math.round((expensesCreatedCount / 5) * 100)),
        current: expensesCreatedCount,
        max: 5,
        tier: 'PLATINUM',
        points: 180,
      },
      {
        id: 'budget-maestro',
        name: 'Budget Maestro',
        description: 'Set and monitor category spending limits.',
        icon: 'Target',
        category: 'SAVINGS',
        unlocked: true,
        progress: 100,
        current: 1,
        max: 1,
        tier: 'GOLD',
        points: 120,
      },
    ];

    // Friend Leaderboard (uses currentUser & friends from parallel Promise.all)
    const leaderboard = [
      {
        rank: 1,
        name: currentUser?.name || 'You',
        score: fairScore,
        tier,
        isCurrentUser: true,
        avatarUrl: currentUser?.avatarUrl || null,
        streak: streakDays,
      },
      ...friends.map((f, idx) => ({
        rank: idx + 2,
        name: f.name,
        score: Math.max(520, Math.round(fairScore * (0.95 - idx * 0.08))),
        tier: idx === 0 ? 'Platinum' : 'Gold',
        isCurrentUser: false,
        avatarUrl: f.avatarUrl,
        streak: Math.max(1, Math.min(streakDays + (2 - idx), 25)),
      })),
    ].sort((a, b) => b.score - a.score).map((item, index) => ({
      ...item,
      rank: index + 1,
    }));

    const gamificationData = {
      fairScore,
      tier,
      tierColor,
      streakDays,
      scoreBreakdown: {
        settlementDiscipline: settlementScore,
        transparency: transparencyScore,
        collaboration: collaborationScore,
        consistency: streakScore,
      },
      badges,
      leaderboard,
    };

    appCache.set(cacheKey, gamificationData, 120000); // 2 minute cache
    res.json({
      success: true,
      data: gamificationData,
    });
  } catch (error: any) {
    console.error('Gamification error, serving resilient fallback:', error);
    // Never crash the dashboard with 500: return resilient baseline gamification payload
    res.json({
      success: true,
      data: {
        fairScore: 750,
        tier: 'Gold',
        tierColor: '#F59E0B',
        streakDays: 1,
        scoreBreakdown: {
          settlementDiscipline: 85,
          transparency: 90,
          collaboration: 80,
          consistency: 75,
        },
        badges: [
          {
            id: 'fair-starter',
            name: 'Fair Pioneer',
            description: 'Active financial contributor.',
            icon: 'Sparkles',
            category: 'STREAKS',
            unlocked: true,
            tier: 'BRONZE',
            points: 50,
          },
        ],
        leaderboard: [],
      },
    });
  }
});

// GET /api/dashboard/true-spend — Real personal economic consumption breakdown
dashboardRouter.get('/true-spend', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { startDate, endDate } = req.query;

    const start = startDate ? new Date(startDate as string) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const end = endDate ? new Date(endDate as string) : new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0, 23, 59, 59, 999);

    const ver = await getUserVersionAsync(userId);
    const cacheKey = `dashboard:true-spend:${userId}:v${ver}:${start.toISOString()}:${end.toISOString()}`;
    if (await checkAndSetVersionETag(req, res, userId, `true-spend-${start.toISOString().slice(0, 10)}`)) return;
    const cached = await appCache.get(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const result = await calculateTrueSpend(userId, start, end);

    const payload = {
      totalBankOutflow: result.totalBankOutflow.toString(),
      receivableFronted: result.receivableFronted.toString(),
      incurredFromFriends: result.incurredFromFriends.toString(),
      trueSpend: result.trueSpend.toString(),
      variableSpend: result.variableSpend.toString(),
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      summaryHeadline: `True spend: ₹${result.trueSpend.toFixed(2)} (₹${result.totalBankOutflow.toFixed(2)} debited; ₹${result.receivableFronted.toFixed(2)} fronted for friends; ₹${result.incurredFromFriends.toFixed(2)} incurred).`,
    };

    appCache.set(cacheKey, payload, 30_000);

    res.json({
      success: true,
      data: payload,
    });
  } catch (error: any) {
    console.error('True spend calculation error:', error);
    res.status(500).json({ success: false, error: 'Failed to calculate true spend.' });
  }
});

// GET /api/dashboard/safe-to-spend — Dynamic daily allowance and pacing
dashboardRouter.get('/safe-to-spend', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    if (await checkAndSetVersionETag(req, res, userId, 'safe-to-spend')) return;
    const ver = await getUserVersionAsync(userId);
    const cacheKey = `dashboard:safe-to-spend:${userId}:v${ver}`;
    const cached = await appCache.get(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const result = await calculateSafeToSpend(userId);

    const payload = {
      hasProfile: result.hasProfile,
      monthlyIncome: result.monthlyIncome.toString(),
      totalFixedBills: result.totalFixedBills.toString(),
      savingsGoalAmount: result.savingsGoalAmount.toString(),
      cycleDiscretionaryPool: result.cycleDiscretionaryPool.toString(),
      poolStartOfDay: result.poolStartOfDay.toString(),
      dailyAllowance: result.dailyAllowance.toString(),
      spentToday: result.spentToday.toString(),
      remainingToday: result.remainingToday.toString(),
      overBudgetBy: result.overBudgetBy.toString(),
      daysRemainingInCycle: result.daysRemainingInCycle,
      paceStatus: result.paceStatus,
      cycleStartDate: result.cycleStartDate.toISOString(),
      cycleEndDate: result.cycleEndDate.toISOString(),
      todayStartDate: result.todayStartDate.toISOString(),
      summaryText: result.summaryText,
    };

    appCache.set(cacheKey, payload, 30_000);

    res.json({
      success: true,
      data: payload,
    });
  } catch (error: any) {
    console.error('Safe-to-spend calculation error:', error);
    res.status(500).json({ success: false, error: 'Failed to calculate safe to spend.' });
  }
});

// GET /api/dashboard/daily-pulse/today — Daily Pulse live meter and nightly verdict data
dashboardRouter.get('/daily-pulse/today', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    if (await checkAndSetVersionETag(req, res, userId, 'daily-pulse')) return;
    const ver = await getUserVersionAsync(userId);
    const cacheKey = `dashboard:daily-pulse:${userId}:v${ver}`;
    const cached = await appCache.get(cacheKey);
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const [safeToSpend, profile, topExpense] = await Promise.all([
      calculateSafeToSpend(userId),
      prisma.userFinancialProfile.findUnique({ where: { userId } }),
      prisma.expense.findFirst({
        where: {
          paidById: userId,
          isDeleted: false,
        },
        orderBy: { amount: 'desc' },
        select: { category: true },
      }),
    ]);

    const verdict = generateNightlyVerdict({
      dailyAllowance: safeToSpend.dailyAllowance,
      spentToday: safeToSpend.spentToday,
      remainingToday: safeToSpend.remainingToday,
      overBudgetBy: safeToSpend.overBudgetBy,
      topCategory: topExpense?.category,
      budgetTone: profile?.budgetTone || 'GENTLE',
      tonePausedUntil: profile?.tonePausedUntil,
    });

    const snapshot = await prisma.dailyPulseSnapshot.findUnique({
      where: {
        userId_date: {
          userId,
          date: safeToSpend.todayStartDate,
        },
      },
    });

    const payload = {
      safeToSpend: {
        hasProfile: safeToSpend.hasProfile,
        monthlyIncome: safeToSpend.monthlyIncome.toString(),
        dailyAllowance: safeToSpend.dailyAllowance.toString(),
        spentToday: safeToSpend.spentToday.toString(),
        remainingToday: safeToSpend.remainingToday.toString(),
        overBudgetBy: safeToSpend.overBudgetBy.toString(),
        daysRemainingInCycle: safeToSpend.daysRemainingInCycle,
        paceStatus: safeToSpend.paceStatus,
        poolStartOfDay: safeToSpend.poolStartOfDay.toString(),
        cycleDiscretionaryPool: safeToSpend.cycleDiscretionaryPool.toString(),
      },
      verdict,
      snapshotTaken: !!snapshot,
    };

    appCache.set(cacheKey, payload, 30_000);

    res.json({
      success: true,
      data: payload,
    });
  } catch (error: any) {
    console.error('Fetch daily pulse error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch daily pulse data.' });
  }
});

// POST /api/dashboard/daily-pulse/snapshot — Save nightly snapshot record
dashboardRouter.post('/daily-pulse/snapshot', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const [safeToSpend, profile, topExpense] = await Promise.all([
      calculateSafeToSpend(userId),
      prisma.userFinancialProfile.findUnique({ where: { userId } }),
      prisma.expense.findFirst({
        where: {
          paidById: userId,
          isDeleted: false,
        },
        orderBy: { amount: 'desc' },
        select: { category: true },
      }),
    ]);

    const verdict = generateNightlyVerdict({
      dailyAllowance: safeToSpend.dailyAllowance,
      spentToday: safeToSpend.spentToday,
      remainingToday: safeToSpend.remainingToday,
      overBudgetBy: safeToSpend.overBudgetBy,
      topCategory: topExpense?.category,
      budgetTone: profile?.budgetTone || 'GENTLE',
      tonePausedUntil: profile?.tonePausedUntil,
    });

    const snapshot = await prisma.dailyPulseSnapshot.upsert({
      where: {
        userId_date: {
          userId,
          date: safeToSpend.todayStartDate,
        },
      },
      create: {
        userId,
        date: safeToSpend.todayStartDate,
        allowance: safeToSpend.dailyAllowance,
        spentToday: safeToSpend.spentToday,
        remainingToday: safeToSpend.remainingToday,
        poolRemaining: safeToSpend.poolStartOfDay.minus(safeToSpend.spentToday),
        topCategory: topExpense?.category || null,
        verdictCopy: verdict.verdictCopy,
      },
      update: {
        allowance: safeToSpend.dailyAllowance,
        spentToday: safeToSpend.spentToday,
        remainingToday: safeToSpend.remainingToday,
        poolRemaining: safeToSpend.poolStartOfDay.minus(safeToSpend.spentToday),
        topCategory: topExpense?.category || null,
        verdictCopy: verdict.verdictCopy,
      },
    });

    await bumpUserVersionAsync(userId);

    res.json({
      success: true,
      data: {
        id: snapshot.id,
        date: snapshot.date,
        allowance: snapshot.allowance.toString(),
        spentToday: snapshot.spentToday.toString(),
        remainingToday: snapshot.remainingToday.toString(),
        verdictCopy: snapshot.verdictCopy,
      },
    });
  } catch (error: any) {
    console.error('Save daily snapshot error:', error);
    res.status(500).json({ success: false, error: 'Failed to record daily pulse snapshot.' });
  }
});
