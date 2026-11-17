import prisma from './prisma';
import { ExpenseCategory, Prisma } from '@prisma/client';

export interface LeakSummary {
  microLeaks: Array<{
    merchant: string;
    totalAmount: string;
    count: number;
    category: ExpenseCategory;
    averageAmount: string;
  }>;
  potentialSubscriptions: Array<{
    merchant: string;
    amount: string;
    category: ExpenseCategory;
    occurrences: number;
  }>;
  totalLeakDrain: string;
}

const DEFAULT_CATEGORY_KEYWORDS: Record<string, ExpenseCategory> = {
  swiggy: 'FOOD',
  zomato: 'FOOD',
  mcdonald: 'FOOD',
  starbucks: 'FOOD',
  chai: 'FOOD',
  tea: 'FOOD',
  cafe: 'FOOD',
  coffee: 'FOOD',
  restaurant: 'FOOD',
  eatclub: 'FOOD',
  kfc: 'FOOD',
  domino: 'FOOD',
  pizza: 'FOOD',
  subway: 'FOOD',
  uber: 'TRANSPORT',
  ola: 'TRANSPORT',
  rapido: 'TRANSPORT',
  metro: 'TRANSPORT',
  irctc: 'TRANSPORT',
  indigo: 'TRANSPORT',
  airindia: 'TRANSPORT',
  fastag: 'TRANSPORT',
  fuel: 'TRANSPORT',
  petrol: 'TRANSPORT',
  blinkit: 'GROCERIES',
  zepto: 'GROCERIES',
  instamart: 'GROCERIES',
  bigbasket: 'GROCERIES',
  dmart: 'GROCERIES',
  nature: 'GROCERIES',
  supermarket: 'GROCERIES',
  grocery: 'GROCERIES',
  netflix: 'ENTERTAINMENT',
  spotify: 'ENTERTAINMENT',
  prime: 'ENTERTAINMENT',
  hotstar: 'ENTERTAINMENT',
  youtube: 'ENTERTAINMENT',
  bookmyshow: 'ENTERTAINMENT',
  pvr: 'ENTERTAINMENT',
  inox: 'ENTERTAINMENT',
  amazon: 'SHOPPING',
  flipkart: 'SHOPPING',
  myntra: 'SHOPPING',
  ajio: 'SHOPPING',
  nykaa: 'SHOPPING',
  zara: 'SHOPPING',
  airtel: 'UTILITIES',
  jio: 'UTILITIES',
  bescom: 'UTILITIES',
  electricity: 'UTILITIES',
  water: 'UTILITIES',
  gas: 'UTILITIES',
  broadband: 'UTILITIES',
  wifi: 'UTILITIES',
  apollo: 'HEALTH',
  pharm: 'HEALTH',
  practo: 'HEALTH',
  hospital: 'HEALTH',
  clinic: 'HEALTH',
  gym: 'HEALTH',
  cult: 'HEALTH',
  coursera: 'EDUCATION',
  udemy: 'EDUCATION',
  book: 'EDUCATION',
};

/**
 * Normalizes merchant names / transaction descriptions into matchable patterns.
 */
export function extractMerchantPattern(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/[0-9]/g, '')
    .replace(/[^\w\s]/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const words = cleaned.split(' ').filter((w) => w.length > 2);
  return words[0] || cleaned.slice(0, 15);
}

/**
 * Matches a transaction description against user-learned rules, then falls back to heuristics.
 */
export async function categorizeMerchant(
  userId: string,
  rawText: string
): Promise<{ category: ExpenseCategory; isShared: boolean; matchedPattern?: string }> {
  const pattern = extractMerchantPattern(rawText);

  if (pattern) {
    const userRule = await prisma.merchantRule.findFirst({
      where: {
        userId,
        pattern: {
          contains: pattern,
          mode: 'insensitive',
        },
      },
    });

    if (userRule) {
      return {
        category: userRule.category,
        isShared: userRule.isShared,
        matchedPattern: userRule.pattern,
      };
    }
  }

  // Heuristic matching
  const lower = rawText.toLowerCase();
  for (const [kw, cat] of Object.entries(DEFAULT_CATEGORY_KEYWORDS)) {
    if (lower.includes(kw)) {
      return { category: cat, isShared: false, matchedPattern: kw };
    }
  }

  return { category: 'GENERAL', isShared: false };
}

/**
 * Teaches Owino a custom merchant classification rule.
 */
export async function learnMerchantRule(
  userId: string,
  rawText: string,
  category: ExpenseCategory,
  isShared = false
): Promise<void> {
  const pattern = extractMerchantPattern(rawText);
  if (!pattern || pattern.length < 2) return;

  await prisma.merchantRule.upsert({
    where: {
      userId_pattern: {
        userId,
        pattern,
      },
    },
    create: {
      userId,
      pattern,
      category,
      isShared,
    },
    update: {
      category,
      isShared,
    },
  });
}

/**
 * Leak Finder Aggregator: detects micro-drains (< ₹250 repeated ≥ 4x)
 * and potential monthly recurring subscriptions.
 */
export async function findSpendingLeaks(
  userId: string,
  lookbackDays = 30
): Promise<LeakSummary> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - lookbackDays);

  const expenses = await prisma.expense.findMany({
    where: {
      createdById: userId,
      isDeleted: false,
      date: { gte: cutoff },
    },
    select: {
      id: true,
      description: true,
      merchant: true,
      amount: true,
      category: true,
      date: true,
    },
  });

  // Group by extracted merchant pattern
  const merchantMap = new Map<
    string,
    {
      displayName: string;
      amounts: Prisma.Decimal[];
      category: ExpenseCategory;
      dates: Date[];
    }
  >();

  for (const exp of expenses) {
    const rawName = exp.merchant || exp.description;
    const pattern = extractMerchantPattern(rawName);
    if (!pattern) continue;

    const existing = merchantMap.get(pattern) || {
      displayName: exp.merchant || exp.description,
      amounts: [],
      category: exp.category,
      dates: [],
    };

    existing.amounts.push(exp.amount);
    existing.dates.push(exp.date);
    merchantMap.set(pattern, existing);
  }

  const microLeaks: LeakSummary['microLeaks'] = [];
  const potentialSubscriptions: LeakSummary['potentialSubscriptions'] = [];
  let totalLeakDecimal = new Prisma.Decimal(0);

  merchantMap.forEach((data) => {
    const total = data.amounts.reduce(
      (sum, a) => sum.add(a),
      new Prisma.Decimal(0)
    );
    const count = data.amounts.length;
    const avg = total.dividedBy(count);

    // Micro leak condition: avg <= 250 AND count >= 4 in 30 days
    if (avg.lessThanOrEqualTo(250) && count >= 4) {
      microLeaks.push({
        merchant: data.displayName,
        totalAmount: total.toFixed(2),
        count,
        category: data.category,
        averageAmount: avg.toFixed(2),
      });
      totalLeakDecimal = totalLeakDecimal.add(total);
    }

    // Subscription condition: exact same amount >= 2 times across different weeks
    if (count >= 2 && data.amounts.every((a) => a.equals(data.amounts[0]))) {
      const amountVal = data.amounts[0].toNumber();
      if (amountVal >= 99) {
        potentialSubscriptions.push({
          merchant: data.displayName,
          amount: data.amounts[0].toFixed(2),
          category: data.category,
          occurrences: count,
        });
      }
    }
  });

  // Sort microLeaks by total drained descending
  microLeaks.sort((a, b) => parseFloat(b.totalAmount) - parseFloat(a.totalAmount));

  return {
    microLeaks,
    potentialSubscriptions,
    totalLeakDrain: totalLeakDecimal.toFixed(2),
  };
}
