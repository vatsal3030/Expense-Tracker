import { Router, Response } from 'express';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { Prisma } from '@prisma/client';
import appCache, { bumpUserVersionAsync, getUserVersionAsync } from '../lib/cache';
import { checkAndSetVersionETag } from '../lib/httpCache';

export const financeRouter = Router();
financeRouter.use(authenticate);

const profileSchema = z.object({
  monthlyIncome: z.number().positive('Monthly income must be positive').max(100000000, 'Income exceeds maximum limit'),
  savingsGoalRate: z.number().int().min(0, 'Savings goal rate cannot be negative').max(90, 'Savings goal rate cannot exceed 90%').default(20),
  budgetCycleDay: z.number().int().min(1, 'Cycle day must be between 1 and 31').max(31, 'Cycle day must be between 1 and 31').default(1),
  budgetTone: z.enum(['GENTLE', 'STRAIGHT', 'ROAST']).default('GENTLE'),
  morningBriefTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format must be HH:mm').default('08:30'),
  nightlyVerdictTime: z.string().regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Format must be HH:mm').default('21:30'),
  pushEnabled: z.boolean().default(true),
  emailEnabled: z.boolean().default(false),
});

const fixedBillSchema = z.object({
  name: z.string().trim().min(1, 'Name is required').max(100, 'Name cannot exceed 100 characters'),
  amount: z.number().positive('Amount must be positive').max(10000000, 'Amount cannot exceed ₹10,000,000'),
  dueDay: z.number().int().min(1, 'Due day must be between 1 and 31').max(31, 'Due day must be between 1 and 31'),
  category: z.enum([
    'FOOD', 'TRANSPORT', 'ENTERTAINMENT', 'SHOPPING', 'UTILITIES', 'RENT',
    'HEALTH', 'EDUCATION', 'TRAVEL', 'GROCERIES', 'SUBSCRIPTIONS', 'INSURANCE',
    'GIFTS', 'DONATIONS', 'INVESTMENTS', 'SALARY', 'FREELANCE', 'GENERAL', 'OTHER',
  ]).default('GENERAL'),
  isAutoPaid: z.boolean().default(false),
});

// GET /api/finance/profile — Get user financial profile and fixed bills (Cached + ETag)
financeRouter.get('/profile', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    if (await checkAndSetVersionETag(req, res, userId, 'fin-profile')) return;
    const ver = await getUserVersionAsync(userId);

    const cacheKey = `finance:profile:${userId}:v${ver}`;
    const cached = appCache.getSync(cacheKey) || (await appCache.get(cacheKey));
    if (cached) {
      res.json({ success: true, data: cached });
      return;
    }

    const [profile, fixedBills] = await Promise.all([
      prisma.userFinancialProfile.findUnique({ where: { userId } }),
      prisma.fixedBill.findMany({
        where: { userId, isActive: true },
        orderBy: { dueDay: 'asc' },
      }),
    ]);

    const payload = {
      profile: profile ? {
        ...profile,
        monthlyIncome: profile.monthlyIncome.toString(),
      } : null,
      fixedBills: fixedBills.map((fb) => ({
        ...fb,
        amount: fb.amount.toString(),
      })),
    };
    appCache.set(cacheKey, payload, 60000);

    res.json({
      success: true,
      data: payload,
    });
  } catch (error: any) {
    console.error('Fetch finance profile error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch financial profile.' });
  }
});

// PUT /api/finance/profile — Upsert financial profile
financeRouter.put(
  '/profile',
  validate({ body: profileSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user!.id;
      const {
        monthlyIncome,
        savingsGoalRate,
        budgetCycleDay,
        budgetTone,
        morningBriefTime,
        nightlyVerdictTime,
        pushEnabled,
        emailEnabled,
      } = req.body;

      const profile = await prisma.userFinancialProfile.upsert({
        where: { userId },
        create: {
          userId,
          monthlyIncome: new Prisma.Decimal(monthlyIncome),
          savingsGoalRate,
          budgetCycleDay,
          budgetTone,
          morningBriefTime,
          nightlyVerdictTime,
          pushEnabled,
          emailEnabled,
        },
        update: {
          monthlyIncome: new Prisma.Decimal(monthlyIncome),
          savingsGoalRate,
          budgetCycleDay,
          budgetTone,
          morningBriefTime,
          nightlyVerdictTime,
          pushEnabled,
          emailEnabled,
        },
      });

      await appCache.delAsync(`finance:profile:${userId}`, `user:onboarding:${userId}`);
      await bumpUserVersionAsync(userId);

      res.json({
        success: true,
        data: {
          ...profile,
          monthlyIncome: profile.monthlyIncome.toString(),
        },
      });
    } catch (error: any) {
      console.error('Upsert finance profile error:', error);
      res.status(500).json({ success: false, error: 'Failed to update financial profile.' });
    }
  }
);

// POST /api/finance/fixed-bills — Add a fixed bill commitment
financeRouter.post(
  '/fixed-bills',
  validate({ body: fixedBillSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user!.id;
      const { name, amount, dueDay, category, isAutoPaid } = req.body;

      const bill = await prisma.fixedBill.create({
        data: {
          userId,
          name,
          amount: new Prisma.Decimal(amount),
          dueDay,
          category,
          isAutoPaid,
        },
      });

      await bumpUserVersionAsync(userId);

      res.status(201).json({
        success: true,
        data: {
          ...bill,
          amount: bill.amount.toString(),
        },
      });
    } catch (error: any) {
      console.error('Create fixed bill error:', error);
      res.status(500).json({ success: false, error: 'Failed to create fixed bill.' });
    }
  }
);

// PUT /api/finance/fixed-bills/:id — Update a fixed bill
financeRouter.put(
  '/fixed-bills/:id',
  validate({ body: fixedBillSchema.partial() }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const userId = req.user!.id;
      const id = req.params.id as string;

      const existing = await prisma.fixedBill.findFirst({
        where: { id, userId },
      });

      if (!existing) {
        res.status(404).json({ success: false, error: 'Fixed bill not found.' });
        return;
      }

      const updateData: any = { ...req.body };
      if (req.body.amount !== undefined) {
        updateData.amount = new Prisma.Decimal(req.body.amount);
      }

      const updated = await prisma.fixedBill.update({
        where: { id },
        data: updateData,
      });

      await bumpUserVersionAsync(userId);

      res.json({
        success: true,
        data: {
          ...updated,
          amount: updated.amount.toString(),
        },
      });
    } catch (error: any) {
      console.error('Update fixed bill error:', error);
      res.status(500).json({ success: false, error: 'Failed to update fixed bill.' });
    }
  }
);

// DELETE /api/finance/fixed-bills/:id — Deactivate a fixed bill
financeRouter.delete('/fixed-bills/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const id = req.params.id as string;

    const updated = await prisma.fixedBill.updateMany({
      where: { id, userId, isActive: true },
      data: { isActive: false },
    });

    if (updated.count === 0) {
      res.status(404).json({ success: false, error: 'Fixed bill not found.' });
      return;
    }

    await bumpUserVersionAsync(userId);

    res.json({ success: true, message: 'Fixed bill removed.' });
  } catch (error: any) {
    console.error('Delete fixed bill error:', error);
    res.status(500).json({ success: false, error: 'Failed to remove fixed bill.' });
  }
});

// POST /api/finance/tone/pause — 7-day safety pause for roast tone
financeRouter.post('/tone/pause', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const sevenDaysLater = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    const profile = await prisma.userFinancialProfile.update({
      where: { userId },
      data: { tonePausedUntil: sevenDaysLater },
    });

    await bumpUserVersionAsync(userId);

    res.json({
      success: true,
      data: {
        tonePausedUntil: profile.tonePausedUntil,
        message: 'Tone paused for 7 days. Gentle tone active.',
      },
    });
  } catch (error: any) {
    console.error('Pause tone error:', error);
    res.status(500).json({ success: false, error: 'Failed to pause tone.' });
  }
});

// POST /api/finance/tone/resume — Resume normal selected tone
financeRouter.post('/tone/resume', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;

    await prisma.userFinancialProfile.update({
      where: { userId },
      data: { tonePausedUntil: null },
    });

    await bumpUserVersionAsync(userId);

    res.json({
      success: true,
      message: 'Tone resumed.',
    });
  } catch (error: any) {
    console.error('Resume tone error:', error);
    res.status(500).json({ success: false, error: 'Failed to resume tone.' });
  }
});
