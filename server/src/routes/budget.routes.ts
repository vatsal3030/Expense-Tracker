import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { Decimal } from '@prisma/client/runtime/library';
import appCache, { bumpUserVersionAsync, getUserVersionAsync } from '../lib/cache';
import { checkAndSetVersionETag } from '../lib/httpCache';
import { getZonedDateParts } from '../lib/safeToSpend';

const IST_TIMEZONE = 'Asia/Kolkata';
const IST_OFFSET_MS = 330 * 60 * 1000; // UTC+05:30 (no DST)

export interface BudgetExpenseInput {
  category: string;
  amount: unknown;
  paidById: string;
  shares: Array<{ amount: unknown; userId?: string }>;
}

/**
 * Pure helper: aggregate a user's personal category spend from expenses using their share
 * (falling back to paid amount only when no share rows are present for the expense).
 */
export function computeCategorySpendFromExpenses(
  userId: string,
  expenses: BudgetExpenseInput[],
): Map<string, number> {
  const catMap = new Map<string, number>();
  for (const exp of expenses) {
    const hasUserIds = exp.shares.some((s) => s.userId !== undefined);
    const matchingShare = hasUserIds
      ? exp.shares.find((s) => s.userId === userId)
      : exp.shares[0];
    const shareAmt = matchingShare
      ? Number(matchingShare.amount || 0)
      : !hasUserIds && exp.paidById === userId
        ? Number(exp.amount || 0)
        : 0;
    if (shareAmt > 0) {
      catMap.set(
        exp.category,
        Math.round(((catMap.get(exp.category) ?? 0) + shareAmt) * 100) / 100,
      );
    }
  }
  return catMap;
}

function istStartOfDay(year: number, month0: number, day: number): Date {
  return new Date(Date.UTC(year, month0, day, 0, 0, 0, 0) - IST_OFFSET_MS);
}

function istEndOfDay(year: number, month0: number, day: number): Date {
  return new Date(Date.UTC(year, month0, day, 23, 59, 59, 999) - IST_OFFSET_MS);
}

async function getCategorySpendByPeriod(
  userId: string,
  periods: string[],
  refMonth?: { year: number; month: number },
) {
  const uniquePeriods = Array.from(new Set(periods));
  const map = new Map<string, Map<string, number>>();
  await Promise.all(
    uniquePeriods.map(async (period) => {
      const { start, end } = getPeriodDateRange(period, refMonth);
      // Aggregate the user's actual share (personal spend), falling back to paid amount only when no share exists
      const expenses = await prisma.expense.findMany({
        where: {
          isDeleted: false,
          date: { gte: start, lte: end },
          OR: [{ paidById: userId }, { shares: { some: { userId } } }],
        },
        select: {
          category: true,
          amount: true,
          paidById: true,
          shares: {
            where: { userId },
            select: { amount: true },
          },
        },
      });
      map.set(period, computeCategorySpendFromExpenses(userId, expenses));
    })
  );
  return map;
}

export const budgetRouter = Router();
budgetRouter.use(authenticate);

// POST /api/budgets — Create a budget
const createBudgetSchema = z.object({
  category: z.enum([
    'FOOD', 'TRANSPORT', 'ENTERTAINMENT', 'SHOPPING', 'UTILITIES', 'RENT',
    'HEALTH', 'EDUCATION', 'TRAVEL', 'GROCERIES', 'SUBSCRIPTIONS', 'INSURANCE',
    'GIFTS', 'DONATIONS', 'INVESTMENTS', 'SALARY', 'FREELANCE', 'GENERAL', 'OTHER',
  ]),
  amount: z.number().positive('Budget amount must be positive').min(1, 'Minimum budget is ₹1').max(10000000, 'Budget amount cannot exceed ₹10,000,000'),
  currency: z.string().trim().length(3).default('INR'),
  period: z.enum(['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY']).default('MONTHLY'),
  alertAt: z.number().int().min(1, 'Alert threshold must be at least 1%').max(100, 'Alert threshold cannot exceed 100%').default(80),
});

budgetRouter.post(
  '/',
  validate({ body: createBudgetSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { category, amount, currency, period, alertAt } = req.body;

      // Check if budget already exists for this category and period
      const existing = await prisma.budget.findUnique({
        where: {
          userId_category_period: {
            userId: req.user!.id,
            category,
            period,
          },
        },
      });

      if (existing) {
        res.status(409).json({
          success: false,
          error: `A ${period.toLowerCase()} budget for ${category.toLowerCase()} already exists.`,
        });
        return;
      }

      const budget = await prisma.budget.create({
        data: {
          userId: req.user!.id,
          category,
          amount: new Decimal(amount),
          currency,
          period,
          alertAt,
        },
      });

      const budgetAmount = Number(budget.amount);
      const budgetData = {
        ...budget,
        spent: 0,
        remaining: budgetAmount,
        percentage: 0,
        isOverBudget: false,
        isAlerted: false,
      };

      await bumpUserVersionAsync(req.user!.id);
      res.status(201).json({ success: true, data: budgetData });
    } catch (error: any) {
      console.error('Create budget error:', error);
      res.status(500).json({ success: false, error: 'Failed to create budget.' });
    }
  }
);

// GET /api/budgets — Get all budgets with spending progress (Cached + ETag & Parallelized)
budgetRouter.get('/', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const rawYear = Number.parseInt(String(req.query.year || ''), 10);
    const rawMonth = Number.parseInt(String(req.query.month || ''), 10);
    const refMonth =
      Number.isFinite(rawYear) &&
      Number.isFinite(rawMonth) &&
      rawYear >= 2000 &&
      rawYear <= 2100 &&
      rawMonth >= 1 &&
      rawMonth <= 12
        ? { year: rawYear, month: rawMonth - 1 }
        : undefined;
    const scopeSuffix = refMonth ? `:${refMonth.year}-${refMonth.month + 1}` : '';

    if (!refMonth && (await checkAndSetVersionETag(req, res, userId, 'budgets'))) return;
    const ver = await getUserVersionAsync(userId);

    const cacheKey = `budgets:list:${userId}:v${ver}${scopeSuffix}`;
    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const budgets = await prisma.budget.findMany({
      where: { userId, isActive: true },
      orderBy: { category: 'asc' },
    });

    const spendByPeriod = await getCategorySpendByPeriod(
      userId,
      budgets.map((b) => b.period),
      refMonth,
    );

    const budgetsWithSpending = budgets.map((budget) => {
      const { start, end } = getPeriodDateRange(budget.period, refMonth);
      const spent = spendByPeriod.get(budget.period)?.get(budget.category) ?? 0;
      const budgetAmount = Number(budget.amount);
      const percentage = budgetAmount > 0 ? Math.round((spent / budgetAmount) * 100) : 0;

      return {
        ...budget,
        spent,
        remaining: Math.max(budgetAmount - spent, 0),
        percentage,
        isOverBudget: spent > budgetAmount,
        isAlerted: percentage >= budget.alertAt,
        periodRange: { start, end },
      };
    });

    appCache.set(cacheKey, budgetsWithSpending, 30000);
    res.json({ success: true, data: budgetsWithSpending });
  } catch (error: any) {
    console.error('Get budgets error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch budgets.' });
  }
});

// PUT /api/budgets/:id — Update budget
const updateBudgetSchema = z.object({
  amount: z.number().positive('Budget amount must be positive').min(1, 'Minimum budget is ₹1').max(10000000, 'Budget amount cannot exceed ₹10,000,000').optional(),
  alertAt: z.number().int().min(1, 'Alert threshold must be between 1% and 100%').max(100, 'Alert threshold cannot exceed 100%').optional(),
  period: z.enum(['WEEKLY', 'MONTHLY', 'QUARTERLY', 'YEARLY']).optional(),
  isActive: z.boolean().optional(),
});

budgetRouter.put(
  '/:id',
  validate({ body: updateBudgetSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const id = req.params.id as string;
      const budget = await prisma.budget.findFirst({
        where: { id, userId: req.user!.id },
      });

      if (!budget) {
        res.status(404).json({ success: false, error: 'Budget not found.' });
        return;
      }

      if (req.body.period && req.body.period !== budget.period) {
        const conflict = await prisma.budget.findUnique({
          where: {
            userId_category_period: {
              userId: req.user!.id,
              category: budget.category,
              period: req.body.period,
            },
          },
        });
        if (conflict && conflict.id !== id) {
          res.status(409).json({
            success: false,
            error: `A ${req.body.period.toLowerCase()} budget for ${budget.category.toLowerCase()} already exists.`,
          });
          return;
        }
      }

      const updated = await prisma.budget.update({
        where: { id },
        data: {
          ...(req.body.amount && { amount: new Decimal(req.body.amount) }),
          ...(req.body.alertAt !== undefined && { alertAt: req.body.alertAt }),
          ...(req.body.period && { period: req.body.period }),
          ...(req.body.isActive !== undefined && { isActive: req.body.isActive }),
        },
      });

      await bumpUserVersionAsync(req.user!.id);
      res.json({ success: true, data: updated });
    } catch (error: any) {
      console.error('Update budget error:', error);
      res.status(500).json({ success: false, error: 'Failed to update budget.' });
    }
  }
);

// DELETE /api/budgets/:id — Delete budget
budgetRouter.delete('/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const deleted = await prisma.budget.deleteMany({
      where: { id, userId: req.user!.id },
    });
    if (deleted.count === 0) {
      res.status(404).json({ success: false, error: 'Budget not found.' });
      return;
    }
    await bumpUserVersionAsync(req.user!.id);
    res.json({ success: true, message: 'Budget deleted successfully.' });
  } catch (error: any) {
    console.error('Delete budget error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete budget.' });
  }
});

// =============================================================================
// GET /api/budgets/burn-rate — Predictive budget burn rate & daily safe-spend (Cached & Parallelized)
// =============================================================================
budgetRouter.get('/burn-rate', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const ver = await getUserVersionAsync(userId);
    const cacheKey = `budgets:burn-rate:${userId}:v${ver}`;
    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const budgets = await prisma.budget.findMany({
      where: { userId, isActive: true },
      orderBy: { category: 'asc' },
    });

    const now = new Date();
    const burnSpendByPeriod = await getCategorySpendByPeriod(
      userId,
      budgets.map((b) => b.period)
    );
    const burnRates = budgets.map((budget) => {
        const { start, end } = getPeriodDateRange(budget.period);
        const totalDays = Math.max(Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)), 1);
        const elapsedDays = Math.max(Math.ceil((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)), 1);
        const remainingDays = Math.max(Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)), 1);

        const spent = burnSpendByPeriod.get(budget.period)?.get(budget.category) ?? 0;
        const budgetAmount = Number(budget.amount);
        const remaining = Math.max(budgetAmount - spent, 0);
        const percentage = budgetAmount > 0 ? Math.round((spent / budgetAmount) * 100) : 0;

        // Burn rate calculations
        const dailySpendRate = elapsedDays > 0 ? spent / elapsedDays : 0;
        const dailySafeSpend = remainingDays > 0 ? remaining / remainingDays : 0;
        const idealDailySpend = totalDays > 0 ? budgetAmount / totalDays : 0;

        // Projected depletion
        const projectedDepletionDays = dailySpendRate > 0 ? Math.ceil(remaining / dailySpendRate) : Infinity;
        const projectedDepletionDate = projectedDepletionDays !== Infinity
          ? new Date(now.getTime() + projectedDepletionDays * 24 * 60 * 60 * 1000)
          : null;

        // Pacing: how many days ahead or behind the ideal linear spend
        const idealSpentByNow = idealDailySpend * elapsedDays;
        const pacingDelta = idealSpentByNow - spent; // positive = under budget, negative = over
        const pacingStatus: 'on_track' | 'ahead' | 'behind' | 'depleted' =
          remaining <= 0 ? 'depleted' :
          Math.abs(pacingDelta) < idealDailySpend * 0.5 ? 'on_track' :
          pacingDelta > 0 ? 'ahead' : 'behind';

        return {
          budgetId: budget.id,
          category: budget.category,
          period: budget.period,
          budgetAmount,
          spent,
          remaining,
          percentage,
          totalDays,
          elapsedDays,
          remainingDays,
          dailySpendRate: Math.round(dailySpendRate * 100) / 100,
          dailySafeSpend: Math.round(dailySafeSpend * 100) / 100,
          idealDailySpend: Math.round(idealDailySpend * 100) / 100,
          projectedDepletionDays: projectedDepletionDays === Infinity ? null : projectedDepletionDays,
          projectedDepletionDate,
          pacingDelta: Math.round(pacingDelta * 100) / 100,
          pacingStatus,
          alertMessage: generateBurnRateAlert(budget.category, dailySpendRate, remaining, remainingDays, pacingStatus),
          periodRange: { start, end },
        };
      });

    appCache.set(cacheKey, burnRates, 30000);
    res.json({ success: true, data: burnRates });
  } catch (error: any) {
    console.error('Burn rate error:', error);
    res.status(500).json({ success: false, error: 'Failed to calculate burn rate.' });
  }
});

function generateBurnRateAlert(
  category: string,
  dailyRate: number,
  remaining: number,
  remainingDays: number,
  status: string,
): string | null {
  const cat = category.charAt(0) + category.slice(1).toLowerCase();
  if (status === 'depleted') {
    return `Your ${cat} budget is fully depleted.`;
  }
  if (status === 'behind' && dailyRate > 0) {
    const daysUntilDepleted = Math.ceil(remaining / dailyRate);
    return `At ₹${Math.round(dailyRate).toLocaleString('en-IN')}/day, your ${cat} budget will deplete in ${daysUntilDepleted} days.`;
  }
  return null;
}

/**
 * Get date range for a budget period in Asia/Kolkata (IST, UTC+05:30).
 */
export function getPeriodDateRange(
  period: string,
  refMonth?: { year: number; month: number },
  referenceDate: Date = new Date(),
): { start: Date; end: Date } {
  const istParts = refMonth
    ? { year: refMonth.year, month: refMonth.month + 1, day: 15 }
    : getZonedDateParts(referenceDate, IST_TIMEZONE);
  const year = istParts.year;
  const month0 = istParts.month - 1;
  const day = istParts.day;

  switch (period) {
    case 'WEEKLY': {
      const dayOfWeek = new Date(Date.UTC(year, month0, day)).getUTCDay();
      const startDay = day - dayOfWeek;
      return {
        start: istStartOfDay(year, month0, startDay),
        end: istEndOfDay(year, month0, startDay + 6),
      };
    }
    case 'MONTHLY':
      return {
        start: istStartOfDay(year, month0, 1),
        end: istEndOfDay(year, month0 + 1, 0),
      };
    case 'QUARTERLY': {
      const quarterStartMonth0 = Math.floor(month0 / 3) * 3;
      return {
        start: istStartOfDay(year, quarterStartMonth0, 1),
        end: istEndOfDay(year, quarterStartMonth0 + 3, 0),
      };
    }
    case 'YEARLY':
      return {
        start: istStartOfDay(year, 0, 1),
        end: istEndOfDay(year, 11, 31),
      };
    default:
      return {
        start: istStartOfDay(year, month0, 1),
        end: istEndOfDay(year, month0 + 1, 0),
      };
  }
}
