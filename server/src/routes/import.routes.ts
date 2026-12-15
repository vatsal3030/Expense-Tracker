import { Router, Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import prisma from '../lib/prisma';
import {
  categorizeMerchant,
  learnMerchantRule,
  findSpendingLeaks,
} from '../lib/merchantLearner';
import { ExpenseCategory, Prisma } from '@prisma/client';
import { bumpUserVersionAsync } from '../lib/cache';

export const importRouter = Router();
importRouter.use(authenticate);

interface RawParsedRow {
  date: string;
  amount: number;
  description: string;
  merchant?: string;
  type?: 'DEBIT' | 'CREDIT';
}

/**
 * Generates deterministic deduplication hash for a transaction.
 */
export function generateExternalRef(
  userId: string,
  dateStr: string,
  amount: number,
  merchantOrDesc: string
): string {
  const normDate = new Date(dateStr).toISOString().slice(0, 10);
  const normAmount = amount.toFixed(2);
  const normMerchant = merchantOrDesc.trim().toLowerCase().slice(0, 30);
  return crypto
    .createHash('sha256')
    .update(`${userId}:${normDate}:${normAmount}:${normMerchant}`)
    .digest('hex')
    .slice(0, 24);
}

// POST /api/import/parse — Parse statement transactions and flag duplicates
importRouter.post('/parse', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { rows } = req.body as { rows: RawParsedRow[] };

    if (!Array.isArray(rows) || rows.length === 0) {
      res.status(400).json({ success: false, error: 'No transaction rows provided.' });
      return;
    }

    // Process up to 500 rows per batch
    const candidateRows = rows.slice(0, 500).filter((r) => r.amount > 0 && r.type !== 'CREDIT');

    // 1. Generate external refs and categorize
    const analyzed = await Promise.all(
      candidateRows.map(async (row) => {
        const merchant = row.merchant || row.description;
        const externalRef = generateExternalRef(userId, row.date, row.amount, merchant);
        const { category, isShared } = await categorizeMerchant(userId, merchant);

        return {
          date: row.date,
          amount: row.amount,
          description: row.description,
          merchant,
          category,
          isShared,
          externalRef,
        };
      })
    );

    // 2. Batch check for existing external refs
    const refs = analyzed.map((a) => a.externalRef);
    const existingExpenses = await prisma.expense.findMany({
      where: {
        createdById: userId,
        externalRef: { in: refs },
        isDeleted: false,
      },
      select: { externalRef: true },
    });

    const existingRefSet = new Set(existingExpenses.map((e) => e.externalRef));

    const results = analyzed.map((item) => ({
      ...item,
      isDuplicate: existingRefSet.has(item.externalRef),
    }));

    res.json({
      success: true,
      data: {
        totalParsed: results.length,
        duplicateCount: results.filter((r) => r.isDuplicate).length,
        newCount: results.filter((r) => !r.isDuplicate).length,
        transactions: results,
      },
    });
  } catch (error: any) {
    console.error('Import parse error:', error);
    res.status(500).json({ success: false, error: 'Failed to parse statement transactions.' });
  }
});

const commitImportSchema = z.object({
  items: z.array(
    z.object({
      date: z.string().trim().min(1).max(64).refine((d) => !Number.isNaN(new Date(d).getTime()), 'Invalid transaction date'),
      amount: z.number().finite().positive('Amount must be positive').min(0.01).max(100000000),
      description: z.string().trim().min(1, 'Description is required').max(150),
      merchant: z.string().trim().max(150).nullish(),
      category: z.enum([
        'FOOD', 'TRANSPORT', 'ENTERTAINMENT', 'SHOPPING', 'UTILITIES', 'RENT',
        'HEALTH', 'EDUCATION', 'TRAVEL', 'GROCERIES', 'SUBSCRIPTIONS', 'INSURANCE',
        'GIFTS', 'DONATIONS', 'INVESTMENTS', 'SALARY', 'FREELANCE', 'GENERAL', 'OTHER',
      ]).default('GENERAL'),
      isShared: z.boolean().optional(),
      externalRef: z.string().trim().min(1, 'externalRef is required').max(128),
    })
  ).min(1, 'No items to commit.').max(500, 'Maximum 500 transactions per commit.'),
  learnRules: z.boolean().default(true),
});

// POST /api/import/commit — Commit approved transactions to ledger
importRouter.post(
  '/commit',
  validate({ body: commitImportSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const { items, learnRules } = req.body as z.infer<typeof commitImportSchema>;

    // Deduplicate within the submitted batch first
    const seenBatchRefs = new Set<string>();
    const uniqueItems = items.filter((i) => {
      if (seenBatchRefs.has(i.externalRef)) return false;
      seenBatchRefs.add(i.externalRef);
      return true;
    });

    // Filter out already existing externalRefs to guarantee idempotency
    const refs = uniqueItems.map((i) => i.externalRef);
    const existing = await prisma.expense.findMany({
      where: {
        createdById: userId,
        externalRef: { in: refs },
        isDeleted: false,
      },
      select: { externalRef: true },
    });
    const existingSet = new Set(existing.map((e) => e.externalRef));

    const toInsert = uniqueItems.filter((i) => !existingSet.has(i.externalRef));

    if (toInsert.length === 0) {
      res.json({ success: true, count: 0, message: 'All items were already imported.' });
      return;
    }

    // Insert in chunks within a transaction
    await prisma.$transaction(
      toInsert.map((item) => {
        const expenseDate = new Date(item.date);
        return prisma.expense.create({
          data: {
            createdById: userId,
            paidById: userId,
            description: item.description,
            merchant: item.merchant || null,
            amount: new Prisma.Decimal(item.amount),
            category: item.category,
            source: 'STATEMENT_IMPORT',
            externalRef: item.externalRef,
            isShared: Boolean(item.isShared),
            date: isNaN(expenseDate.getTime()) ? new Date() : expenseDate,
            shares: {
              create: [
                {
                  userId,
                  amount: new Prisma.Decimal(item.amount),
                  isPaid: true,
                },
              ],
            },
          },
        });
      })
    );

    if (learnRules) {
      await Promise.all(
        toInsert
          .filter((item) => Boolean(item.merchant || item.description))
          .map((item) =>
            learnMerchantRule(
              userId,
              item.merchant || item.description,
              item.category,
              Boolean(item.isShared)
            )
          )
      );
    }

    await bumpUserVersionAsync(userId);

    res.json({
      success: true,
      count: toInsert.length,
      message: `Successfully imported ${toInsert.length} transactions.`,
    });
  } catch (error: any) {
    console.error('Import commit error:', error);
    res.status(500).json({ success: false, error: 'Failed to commit imported transactions.' });
  }
  }
);

// GET /api/import/leaks — Leak finder analysis
importRouter.get('/leaks', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const leaks = await findSpendingLeaks(userId, 30);
    res.json({ success: true, data: leaks });
  } catch (error: any) {
    console.error('Leak finder error:', error);
    res.status(500).json({ success: false, error: 'Failed to calculate spending leaks.' });
  }
});

// GET /api/import/rules — List learned merchant rules
importRouter.get('/rules', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const rules = await prisma.merchantRule.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: rules });
  } catch (error: any) {
    console.error('Get merchant rules error:', error);
    res.status(500).json({ success: false, error: 'Failed to fetch rules.' });
  }
});

// DELETE /api/import/rules/:id — Delete a merchant rule
importRouter.delete('/rules/:id', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const id = req.params.id as string;

    await prisma.merchantRule.deleteMany({
      where: { id, userId },
    });

    res.json({ success: true, message: 'Rule removed.' });
  } catch (error: any) {
    console.error('Delete merchant rule error:', error);
    res.status(500).json({ success: false, error: 'Failed to delete rule.' });
  }
});
