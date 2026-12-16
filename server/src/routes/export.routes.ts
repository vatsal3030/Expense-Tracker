import { Router, Response } from 'express';
import { randomUUID } from 'crypto';
import { authenticate, AuthenticatedRequest } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { Prisma, ExpenseCategory, GroupType, SettlementStatus } from '@prisma/client';
import { z } from 'zod';
import prisma from '../lib/prisma';
import { buildCsvDocument, buildJsonEnvelope } from '../lib/exportFormatters';
import {
  computeLedgerBalanceMap,
  computeUserLedgerBalances,
  runGreedySimplification,
} from '../lib/balances';
import { isValidUuid } from '../lib/validators';
import { computeCategorySpendFromExpenses, getPeriodDateRange } from './budget.routes';
import { buildDailyTrendsBuckets } from './dashboard.routes';
import { formatPdfDate, round2, sanitizeFilenamePart } from '../lib/pdf/tokens';
import {
  buildAccountSummaryPdf,
  buildAnalyticsReportPdf,
  buildBudgetReportPdf,
  buildExpenseLedgerPdf,
  buildFinancialStatementPdf,
  buildGroupStatementPdf,
  buildRecurringReportPdf,
  buildSettlementReceiptPdf,
  buildSettlementStatementPdf,
} from '../lib/pdf/templates';

export const exportRouter = Router();
exportRouter.use(authenticate);

// =============================================================================
// SHARED VALIDATION & HELPERS
// =============================================================================

const EXPENSE_CATEGORIES = [
  'FOOD', 'TRANSPORT', 'ENTERTAINMENT', 'SHOPPING', 'UTILITIES', 'RENT',
  'HEALTH', 'EDUCATION', 'TRAVEL', 'GROCERIES', 'SUBSCRIPTIONS', 'INSURANCE',
  'GIFTS', 'DONATIONS', 'INVESTMENTS', 'SALARY', 'FREELANCE', 'GENERAL', 'OTHER',
] as const;

const SETTLEMENT_STATUSES = ['PENDING', 'CONFIRMED', 'REJECTED'] as const;
const TIMEFRAMES = ['7D', '30D', '90D', '1Y', 'ALL'] as const;
const EXPENSE_SORT_OPTIONS = ['date_desc', 'date_asc', 'amount_desc', 'amount_asc', 'category_asc'] as const;

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isValidDateInput(raw: string): boolean {
  const m = YMD_RE.exec(raw);
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) return false;
    const probe = new Date(Date.UTC(year, month - 1, day));
    return (
      probe.getUTCFullYear() === year &&
      probe.getUTCMonth() === month - 1 &&
      probe.getUTCDate() === day
    );
  }
  const ts = Date.parse(raw);
  return !Number.isNaN(ts);
}

const dateParamSchema = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine(isValidDateInput, 'Invalid date format. Use YYYY-MM-DD or ISO-8601.');

const optionalGroupIdSchema = z
  .string()
  .trim()
  .transform((v) => (v === '' || v === 'all' ? undefined : v))
  .refine((v) => v === undefined || isValidUuid(v), 'Invalid groupId UUID format.')
  .optional();

const optionalCategorySchema = z
  .string()
  .trim()
  .transform((v) => (v === '' || v.toLowerCase() === 'all' ? undefined : v.toUpperCase()))
  .refine(
    (v) => v === undefined || (EXPENSE_CATEGORIES as readonly string[]).includes(v),
    'Invalid expense category.',
  )
  .optional();

const formatParamSchema = z.enum(['csv', 'json']).default('csv');

function parseStartDate(raw?: string): Date | undefined {
  if (!raw) return undefined;
  if (YMD_RE.test(raw)) {
    return new Date(`${raw}T00:00:00.000+05:30`);
  }
  return new Date(raw);
}

function parseEndDate(raw?: string): Date | undefined {
  if (!raw) return undefined;
  if (YMD_RE.test(raw)) {
    return new Date(`${raw}T23:59:59.999+05:30`);
  }
  return new Date(raw);
}

function buildDateFilter(from?: string, to?: string): { gte?: Date; lte?: Date } | null {
  const filter: { gte?: Date; lte?: Date } = {};
  const start = parseStartDate(from);
  const end = parseEndDate(to);
  if (start) filter.gte = start;
  if (end) filter.lte = end;
  if (start && end && start.getTime() > end.getTime()) {
    return null;
  }
  return filter;
}

function sendZodQueryError(res: Response, parsedError: z.ZodError): void {
  const issue = parsedError.issues[0];
  res.status(400).json({
    success: false,
    error: issue?.message || 'Invalid query parameters.',
  });
}

function sendPdf(res: Response, buffer: Buffer, filename: string): void {
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Length', String(buffer.length));
  res.send(buffer);
}

function resolveUserShareAmount(
  exp: {
    paidById: string;
    amount: unknown;
    shares: Array<{ userId: string; amount: unknown }>;
  },
  userId: string,
): number {
  const myShare = exp.shares.find((s) => s.userId === userId);
  if (myShare) return Number(myShare.amount || 0);
  if (exp.shares.length === 0 && exp.paidById === userId) return Number(exp.amount || 0);
  return 0;
}

async function ensureGroupMembership(groupId: string, userId: string): Promise<boolean> {
  const membership = await prisma.groupMember.findFirst({
    where: { groupId, userId },
    select: { id: true },
  });
  return Boolean(membership);
}

async function loadGroupStatementPayload(groupId: string, requesterId: string) {
  const group = await prisma.group.findUnique({
    where: { id: groupId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
        },
        orderBy: { joinedAt: 'asc' },
      },
      expenses: {
        where: { isDeleted: false },
        orderBy: { date: 'desc' },
        include: {
          paidBy: { select: { id: true, name: true, avatarUrl: true } },
          shares: {
            include: {
              user: { select: { id: true, name: true, avatarUrl: true } },
            },
          },
        },
      },
      settlements: {
        orderBy: { createdAt: 'desc' },
        include: {
          payer: { select: { id: true, name: true, avatarUrl: true } },
          payee: { select: { id: true, name: true, avatarUrl: true } },
        },
      },
    },
  });

  if (!group) return null;

  const balanceMap = computeLedgerBalanceMap(group.expenses, group.settlements);
  const memberEntries = group.members.map((m) => ({
    user: m.user,
    balance: round2(balanceMap[m.userId] || 0),
  }));
  const simplifiedDebts = runGreedySimplification(memberEntries);

  // Per-member contribution breakdown matching computeLedgerBalanceMap exactly
  const paidMap = new Map<string, number>();
  const shareMap = new Map<string, number>();
  const settledNetMap = new Map<string, number>();

  for (const exp of group.expenses) {
    if (exp.shares.length > 0) {
      for (const s of exp.shares) {
        const amt = Number(s.amount || 0);
        paidMap.set(exp.paidById, round2((paidMap.get(exp.paidById) || 0) + amt));
        shareMap.set(s.userId, round2((shareMap.get(s.userId) || 0) + amt));
      }
    } else {
      const amt = Number(exp.amount || 0);
      paidMap.set(exp.paidById, round2((paidMap.get(exp.paidById) || 0) + amt));
      shareMap.set(exp.paidById, round2((shareMap.get(exp.paidById) || 0) + amt));
    }
  }

  for (const st of group.settlements) {
    if (st.status !== 'CONFIRMED') continue;
    const amt = Number(st.amount || 0);
    settledNetMap.set(st.payerId, round2((settledNetMap.get(st.payerId) || 0) + amt));
    settledNetMap.set(st.payeeId, round2((settledNetMap.get(st.payeeId) || 0) - amt));
  }

  const requester = await prisma.user.findUnique({
    where: { id: requesterId },
    select: { name: true },
  });

  return {
    group,
    requesterName: requester?.name || 'Member',
    members: group.members.map((m) => ({
      id: m.userId,
      name: m.user.name,
      role: m.role,
      paid: paidMap.get(m.userId) || 0,
      share: shareMap.get(m.userId) || 0,
      settledNet: settledNetMap.get(m.userId) || 0,
      netBalance: round2(balanceMap[m.userId] || 0),
    })),
    simplifiedDebts: simplifiedDebts.map((d) => ({
      fromName: d.from.name,
      toName: d.to.name,
      amount: d.amount,
    })),
  };
}

// Query schemas
const groupExportQuerySchema = z.object({
  format: formatParamSchema,
});

const dateRangeQuerySchema = z.object({
  from: dateParamSchema.optional(),
  to: dateParamSchema.optional(),
  format: formatParamSchema,
});

const reportQuerySchema = z.object({
  from: dateParamSchema.optional(),
  to: dateParamSchema.optional(),
  groupId: optionalGroupIdSchema,
  category: optionalCategorySchema,
});

const expensesPdfQuerySchema = z.object({
  from: dateParamSchema.optional(),
  to: dateParamSchema.optional(),
  groupId: optionalGroupIdSchema,
  category: optionalCategorySchema,
  search: z.string().trim().max(120).optional(),
  sortBy: z.enum(EXPENSE_SORT_OPTIONS).default('date_desc'),
});

const settlementsPdfQuerySchema = z.object({
  from: dateParamSchema.optional(),
  to: dateParamSchema.optional(),
  groupId: optionalGroupIdSchema,
  status: z
    .string()
    .trim()
    .transform((v) => (v === '' || v.toLowerCase() === 'all' ? undefined : v.toUpperCase()))
    .refine(
      (v) => v === undefined || (SETTLEMENT_STATUSES as readonly string[]).includes(v),
      'Invalid settlement status.',
    )
    .optional(),
});

const budgetsPdfQuerySchema = z
  .object({
    year: z.coerce.number().int().min(2000).max(2100).optional(),
    month: z.coerce.number().int().min(1).max(12).optional(),
  })
  .refine(
    (q) => (q.year === undefined) === (q.month === undefined),
    'Provide both year and month together.',
  );

const analyticsPdfQuerySchema = z.object({
  timeframe: z.enum(TIMEFRAMES).default('30D'),
  viewType: z.enum(['share', 'total']).default('share'),
  groupId: optionalGroupIdSchema,
  category: optionalCategorySchema,
});

// =============================================================================
// GET /api/export/group/:groupId — Export group expenses as CSV or JSON
// =============================================================================
exportRouter.get('/group/:groupId', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const groupId = String(req.params.groupId);
    if (!isValidUuid(groupId)) {
      res.status(400).json({ success: false, error: 'Invalid groupId identifier format.' });
      return;
    }

    const qParsed = groupExportQuerySchema.safeParse(req.query);
    if (!qParsed.success) {
      sendZodQueryError(res, qParsed.error);
      return;
    }

    const isMember = await ensureGroupMembership(groupId, req.user!.id);
    if (!isMember) {
      res.status(403).json({ success: false, error: 'You are not a member of this group.' });
      return;
    }

    const group = await prisma.group.findUnique({
      where: { id: groupId },
      include: {
        expenses: {
          where: { isDeleted: false },
          orderBy: { date: 'desc' },
          include: {
            paidBy: { select: { id: true, name: true } },
            shares: {
              include: {
                user: { select: { id: true, name: true } },
              },
            },
          },
        },
        members: {
          include: {
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    if (!group) {
      res.status(404).json({ success: false, error: 'Group not found.' });
      return;
    }

    const safeFileName = sanitizeFilenamePart(group.name, 'group');

    if (qParsed.data.format === 'json') {
      const totalAmount = round2(group.expenses.reduce((s, e) => s + Number(e.amount), 0));
      const envelope = buildJsonEnvelope({
        scope: 'group',
        period: {
          from: group.expenses[group.expenses.length - 1]?.date || null,
          to: group.expenses[0]?.date || null,
        },
        filters: { groupId },
        summary: {
          groupName: group.name,
          currency: group.currency,
          memberCount: group.members.length,
          expenseCount: group.expenses.length,
          totalAmount,
        },
        records: group.expenses.map((exp) => ({
          id: exp.id,
          date: new Date(exp.date).toISOString(),
          description: exp.description,
          category: exp.category,
          amount: Number(exp.amount),
          currency: exp.currency,
          paidBy: exp.paidBy.name,
          splitType: exp.splitType,
          shares: exp.shares.map((s) => ({
            name: s.user.name,
            amount: Number(s.amount),
          })),
        })),
        extra: {
          members: group.members.map((m) => ({
            id: m.user.id,
            name: m.user.name,
            role: m.role,
          })),
        },
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, data: envelope });
      return;
    }

    // Generate RFC 4180 CSV with UTF-8 BOM & formula sanitization
    const headers = ['Date', 'Description', 'Category', 'Amount', 'Currency', 'Paid By', 'Split Type', 'Shares'];
    const rows = group.expenses.map((exp) => {
      const shares = exp.shares
        .map((s) => `${s.user.name}: ${exp.currency} ${Number(s.amount).toFixed(2)}`)
        .join(' | ');

      return [
        new Date(exp.date).toISOString().slice(0, 10),
        exp.description,
        exp.category,
        Number(exp.amount).toFixed(2),
        exp.currency,
        exp.paidBy.name,
        exp.splitType,
        shares,
      ];
    });

    const csvBuffer = buildCsvDocument(headers, rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${safeFileName}_expenses.csv"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(csvBuffer);
  } catch (error: any) {
    console.error('Export group error:', error);
    res.status(500).json({ success: false, error: 'Failed to export group expenses.' });
  }
});

// =============================================================================
// GET /api/export/personal — Export personal expenses as CSV or JSON
// =============================================================================
exportRouter.get('/personal', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const qParsed = dateRangeQuerySchema.safeParse(req.query);
    if (!qParsed.success) {
      sendZodQueryError(res, qParsed.error);
      return;
    }
    const { from, to, format } = qParsed.data;
    const dateFilter = buildDateFilter(from, to);
    if (!dateFilter) {
      res.status(400).json({ success: false, error: '`from` date must not be after `to` date.' });
      return;
    }

    const expenses = await prisma.expense.findMany({
      where: {
        isDeleted: false,
        OR: [
          { paidById: req.user!.id },
          { shares: { some: { userId: req.user!.id, amount: { gt: 0 } } } },
        ],
        ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
      },
      orderBy: { date: 'desc' },
      include: {
        paidBy: { select: { name: true } },
        group: { select: { name: true } },
        shares: {
          include: { user: { select: { name: true } } },
        },
      },
    });

    const currentUserId = req.user!.id;

    if (format === 'json') {
      const totalBills = round2(expenses.reduce((s, e) => s + Number(e.amount), 0));
      const totalUserShare = round2(
        expenses.reduce((s, e) => s + resolveUserShareAmount(e, currentUserId), 0),
      );
      const envelope = buildJsonEnvelope({
        scope: 'personal',
        period: {
          from: dateFilter.gte || expenses[expenses.length - 1]?.date || null,
          to: dateFilter.lte || expenses[0]?.date || null,
        },
        filters: { from: from || null, to: to || null },
        summary: {
          expenseCount: expenses.length,
          totalBills,
          totalUserShare,
        },
        records: expenses.map((exp) => ({
          id: exp.id,
          date: new Date(exp.date).toISOString(),
          description: exp.description,
          category: exp.category,
          totalBill: Number(exp.amount),
          userShare: resolveUserShareAmount(exp, currentUserId),
          currency: exp.currency,
          paidBy: exp.paidBy.name,
          group: exp.group?.name || 'Personal',
        })),
      });
      res.setHeader('Cache-Control', 'no-store');
      res.json({ success: true, data: envelope });
      return;
    }

    const headers = ['Date', 'Description', 'Category', 'Total Bill', 'Currency', 'Paid By', 'Group', 'Your Outflow Share'];
    const rows = expenses.map((exp) => {
      const userShareAmount = resolveUserShareAmount(exp, currentUserId);
      return [
        new Date(exp.date).toISOString().slice(0, 10),
        exp.description,
        exp.category,
        Number(exp.amount).toFixed(2),
        exp.currency,
        exp.paidBy.name,
        exp.group?.name || 'Personal',
        userShareAmount.toFixed(2),
      ];
    });

    const csvBuffer = buildCsvDocument(headers, rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="owino_ledger_${new Date().toISOString().slice(0, 10)}.csv"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(csvBuffer);
  } catch (error: any) {
    console.error('Export personal error:', error);
    res.status(500).json({ success: false, error: 'Failed to export expenses.' });
  }
});

// =============================================================================
// GET /api/export/report — Generate JSON report (preserved for clients)
// =============================================================================
exportRouter.get('/report', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const qParsed = reportQuerySchema.safeParse(req.query);
    if (!qParsed.success) {
      sendZodQueryError(res, qParsed.error);
      return;
    }
    const { from, to, groupId, category } = qParsed.data;
    const dateFilter = buildDateFilter(from, to);
    if (!dateFilter) {
      res.status(400).json({ success: false, error: '`from` date must not be after `to` date.' });
      return;
    }

    const whereClause: Prisma.ExpenseWhereInput = {
      isDeleted: false,
      ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
      ...(category ? { category: category as ExpenseCategory } : {}),
    };

    if (groupId) {
      const isMember = await ensureGroupMembership(groupId, req.user!.id);
      if (!isMember) {
        res.status(403).json({ success: false, error: 'Access denied: You are not a member of this group.' });
        return;
      }
      whereClause.groupId = groupId;
    } else {
      whereClause.OR = [
        { paidById: req.user!.id },
        { shares: { some: { userId: req.user!.id, amount: { gt: 0 } } } },
      ];
    }

    const [expenses, user] = await Promise.all([
      prisma.expense.findMany({
        where: whereClause,
        orderBy: { date: 'desc' },
        include: {
          paidBy: { select: { name: true } },
          group: { select: { name: true } },
          shares: {
            include: { user: { select: { name: true } } },
          },
        },
      }),
      prisma.user.findUnique({
        where: { id: req.user!.id },
        select: { name: true, email: true },
      }),
    ]);

    const currentUserId = req.user!.id;
    const isPersonalScope = !groupId;

    const activeExpenses = isPersonalScope
      ? expenses.filter((exp) => {
          const shareAmt = resolveUserShareAmount(exp, currentUserId);
          return exp.paidById === currentUserId || shareAmt > 0;
        })
      : expenses;

    const categoryBreakdown: Record<string, number> = {};
    const monthlyBreakdown: Record<string, number> = {};
    let totalAmount = 0;

    activeExpenses.forEach((exp) => {
      const userShareAmount = resolveUserShareAmount(exp, currentUserId);
      const amt = isPersonalScope ? userShareAmount : Number(exp.amount);
      totalAmount = round2(totalAmount + amt);
      categoryBreakdown[exp.category] = round2((categoryBreakdown[exp.category] || 0) + amt);
      const month = new Date(exp.date).toLocaleDateString('en-IN', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: 'short',
      });
      monthlyBreakdown[month] = round2((monthlyBreakdown[month] || 0) + amt);
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      success: true,
      data: {
        schemaVersion: 'owino.ledger.v1',
        scope: groupId ? 'group' : 'personal',
        reportDate: new Date().toISOString(),
        generatedBy: user,
        period: {
          from: from || activeExpenses[activeExpenses.length - 1]?.date || null,
          to: to || activeExpenses[0]?.date || null,
        },
        summary: {
          totalExpenses: activeExpenses.length,
          totalAmount,
          averagePerExpense: activeExpenses.length > 0 ? Math.round(totalAmount / activeExpenses.length) : 0,
          categoryBreakdown,
          monthlyBreakdown,
        },
        expenses: activeExpenses.map((exp) => {
          const userShareAmount = resolveUserShareAmount(exp, currentUserId);
          const totalBill = Number(exp.amount);
          return {
            id: exp.id,
            date: exp.date,
            description: exp.description,
            category: exp.category,
            amount: isPersonalScope ? userShareAmount : totalBill,
            totalBill,
            userShare: userShareAmount,
            isSplit: exp.shares.length > 1,
            splitCount: exp.shares.length,
            currency: exp.currency,
            paidBy: exp.paidBy?.name || 'Unknown',
            paidById: exp.paidById,
            isPaidByMe: exp.paidById === currentUserId,
            group: exp.group?.name || 'Personal',
            groupId: exp.groupId,
            shares: exp.shares.map((s) => ({
              userId: s.userId,
              name: s.user?.name || 'Unknown',
              amount: Number(s.amount),
            })),
          };
        }),
      },
    });
  } catch (error: any) {
    console.error('Generate report error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate report.' });
  }
});

// =============================================================================
// PDF EXPORT ENDPOINTS (9 Pure-Node.js PDFKit Document Generators)
// =============================================================================

// 1. GET /api/export/pdf/report
exportRouter.get('/pdf/report', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const qParsed = reportQuerySchema.safeParse(req.query);
    if (!qParsed.success) {
      sendZodQueryError(res, qParsed.error);
      return;
    }
    const { from, to, groupId, category } = qParsed.data;
    const dateFilter = buildDateFilter(from, to);
    if (!dateFilter) {
      res.status(400).json({ success: false, error: '`from` date must not be after `to` date.' });
      return;
    }

    let groupName: string | undefined;
    const currentUserId = req.user!.id;
    const whereClause: Prisma.ExpenseWhereInput = {
      isDeleted: false,
      ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
      ...(category ? { category: category as ExpenseCategory } : {}),
    };

    if (groupId) {
      const isMember = await ensureGroupMembership(groupId, currentUserId);
      if (!isMember) {
        res.status(403).json({ success: false, error: 'Access denied: You are not a member of this group.' });
        return;
      }
      whereClause.groupId = groupId;
      const grp = await prisma.group.findUnique({ where: { id: groupId }, select: { name: true } });
      groupName = grp?.name || undefined;
    } else {
      whereClause.OR = [
        { paidById: currentUserId },
        { shares: { some: { userId: currentUserId, amount: { gt: 0 } } } },
      ];
    }

    const settlementWhere: Prisma.SettlementWhereInput = {
      status: 'CONFIRMED',
      ...(groupId
        ? { groupId }
        : { OR: [{ payerId: currentUserId }, { payeeId: currentUserId }] }),
      ...(Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {}),
    };

    const [expenses, settlements, user] = await Promise.all([
      prisma.expense.findMany({
        where: whereClause,
        orderBy: { date: 'desc' },
        include: {
          paidBy: { select: { name: true } },
          group: { select: { name: true } },
          shares: { select: { userId: true, amount: true } },
        },
      }),
      prisma.settlement.findMany({
        where: settlementWhere,
        select: { amount: true },
      }),
      prisma.user.findUnique({
        where: { id: currentUserId },
        select: { name: true, email: true, defaultCurrency: true },
      }),
    ]);

    const activeExpenses = groupId
      ? expenses
      : expenses.filter(
          (exp) => exp.paidById === currentUserId || resolveUserShareAmount(exp, currentUserId) > 0,
        );

    const confirmedSettlementsTotal = round2(
      settlements.reduce((sum, s) => sum + Number(s.amount || 0), 0),
    );

    const pdf = await buildFinancialStatementPdf({
      scope: groupId ? 'group' : 'personal',
      accountName: user?.name || 'Account Holder',
      accountEmail: groupId ? undefined : user?.email,
      groupName,
      currency: user?.defaultCurrency || 'INR',
      periodFrom: dateFilter.gte || null,
      periodTo: dateFilter.lte || null,
      expenses: activeExpenses.map((exp) => ({
        date: exp.date,
        description: exp.description,
        category: exp.category,
        paidBy: exp.paidBy?.name || 'Unknown',
        group: exp.group?.name || 'Personal',
        totalBill: Number(exp.amount),
        userShare: resolveUserShareAmount(exp, currentUserId),
        currency: exp.currency,
        isSplit: exp.shares.length > 1,
        splitCount: exp.shares.length,
      })),
      confirmedSettlementsTotal,
      confirmedSettlementsCount: settlements.length,
    });

    const slug = groupName ? `owino_statement_${sanitizeFilenamePart(groupName, 'group')}` : 'owino_financial_statement';
    sendPdf(res, pdf, `${slug}_${new Date().toISOString().slice(0, 10)}.pdf`);
  } catch (error: any) {
    console.error('Export PDF report error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate PDF financial statement.' });
  }
});

// 2. GET /api/export/pdf/group/:groupId
exportRouter.get('/pdf/group/:groupId', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const groupId = String(req.params.groupId);
    if (!isValidUuid(groupId)) {
      res.status(400).json({ success: false, error: 'Invalid groupId identifier format.' });
      return;
    }

    const isMember = await ensureGroupMembership(groupId, req.user!.id);
    if (!isMember) {
      res.status(403).json({ success: false, error: 'You are not a member of this group.' });
      return;
    }

    const payload = await loadGroupStatementPayload(groupId, req.user!.id);
    if (!payload) {
      res.status(404).json({ success: false, error: 'Group not found.' });
      return;
    }

    const { group, requesterName, members, simplifiedDebts } = payload;

    const pdf = await buildGroupStatementPdf({
      groupName: group.name,
      groupType: group.type,
      currency: group.currency || 'INR',
      generatedByName: requesterName,
      members,
      simplifiedDebts,
      expenses: group.expenses.map((exp) => ({
        date: exp.date,
        description: exp.description,
        category: exp.category,
        paidBy: exp.paidBy.name,
        splitType: exp.splitType,
        amount: Number(exp.amount),
        currency: exp.currency,
        sharesSummary: exp.shares
          .map((s) => `${s.user.name}: ${Number(s.amount).toFixed(2)}`)
          .join(' · '),
      })),
      settlements: group.settlements.map((st) => ({
        date: st.settledAt || st.createdAt,
        fromName: st.payer.name,
        toName: st.payee.name,
        status: st.status,
        notes: st.notes,
        amount: Number(st.amount),
        currency: st.currency,
      })),
    });

    sendPdf(res, pdf, `owino_group_${sanitizeFilenamePart(group.name, 'group')}.pdf`);
  } catch (error: any) {
    console.error('Export PDF group error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate group PDF statement.' });
  }
});

// 3. GET /api/export/pdf/expenses
exportRouter.get('/pdf/expenses', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const qParsed = expensesPdfQuerySchema.safeParse(req.query);
    if (!qParsed.success) {
      sendZodQueryError(res, qParsed.error);
      return;
    }
    const { from, to, groupId, category, search, sortBy } = qParsed.data;
    const dateFilter = buildDateFilter(from, to);
    if (!dateFilter) {
      res.status(400).json({ success: false, error: '`from` date must not be after `to` date.' });
      return;
    }

    const currentUserId = req.user!.id;
    const where: Prisma.ExpenseWhereInput = {
      isDeleted: false,
      ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {}),
      ...(category ? { category: category as ExpenseCategory } : {}),
      ...(search
        ? { description: { contains: search, mode: 'insensitive' } }
        : {}),
    };

    if (groupId) {
      const isMember = await ensureGroupMembership(groupId, currentUserId);
      if (!isMember) {
        res.status(403).json({ success: false, error: 'Access denied: You are not a member of this group.' });
        return;
      }
      where.groupId = groupId;
    } else {
      where.OR = [
        { paidById: currentUserId },
        { shares: { some: { userId: currentUserId, amount: { gt: 0 } } } },
      ];
    }

    let orderBy: Prisma.ExpenseOrderByWithRelationInput = { date: 'desc' };
    switch (sortBy) {
      case 'date_asc':
        orderBy = { date: 'asc' };
        break;
      case 'amount_desc':
        orderBy = { amount: 'desc' };
        break;
      case 'amount_asc':
        orderBy = { amount: 'asc' };
        break;
      case 'category_asc':
        orderBy = { category: 'asc' };
        break;
      default:
        orderBy = { date: 'desc' };
    }

    const [expenses, user] = await Promise.all([
      prisma.expense.findMany({
        where,
        orderBy,
        include: {
          paidBy: { select: { name: true } },
          group: { select: { name: true } },
          shares: { select: { userId: true, amount: true } },
        },
      }),
      prisma.user.findUnique({
        where: { id: currentUserId },
        select: { name: true, defaultCurrency: true },
      }),
    ]);

    const filterParts: string[] = [];
    if (category) filterParts.push(`Category: ${category}`);
    if (groupId) filterParts.push('Scoped to selected group');
    if (search) filterParts.push(`Search: "${search}"`);
    filterParts.push(`Sort: ${sortBy}`);

    const pdf = await buildExpenseLedgerPdf({
      accountName: user?.name || 'Account Holder',
      currency: user?.defaultCurrency || 'INR',
      periodFrom: dateFilter.gte || null,
      periodTo: dateFilter.lte || null,
      filterSummary: filterParts.join(' · '),
      expenses: expenses.map((exp) => ({
        date: exp.date,
        description: exp.description,
        category: exp.category,
        group: exp.group?.name || 'Personal',
        paidBy: exp.paidBy?.name || 'Unknown',
        splitType: exp.splitType,
        totalBill: Number(exp.amount),
        userShare: resolveUserShareAmount(exp, currentUserId),
        currency: exp.currency,
      })),
    });

    sendPdf(res, pdf, `owino_expense_ledger_${new Date().toISOString().slice(0, 10)}.pdf`);
  } catch (error: any) {
    console.error('Export PDF expenses error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate expense ledger PDF.' });
  }
});

// 4. GET /api/export/pdf/settlements
exportRouter.get('/pdf/settlements', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const qParsed = settlementsPdfQuerySchema.safeParse(req.query);
    if (!qParsed.success) {
      sendZodQueryError(res, qParsed.error);
      return;
    }
    const { from, to, groupId, status } = qParsed.data;
    const dateFilter = buildDateFilter(from, to);
    if (!dateFilter) {
      res.status(400).json({ success: false, error: '`from` date must not be after `to` date.' });
      return;
    }

    const currentUserId = req.user!.id;
    if (groupId) {
      const isMember = await ensureGroupMembership(groupId, currentUserId);
      if (!isMember) {
        res.status(403).json({ success: false, error: 'Access denied: You are not a member of this group.' });
        return;
      }
    }

    const where: Prisma.SettlementWhereInput = {
      OR: [{ payerId: currentUserId }, { payeeId: currentUserId }],
      ...(groupId ? { groupId } : {}),
      ...(status ? { status: status as SettlementStatus } : {}),
      ...(Object.keys(dateFilter).length > 0 ? { createdAt: dateFilter } : {}),
    };

    const [settlements, user] = await Promise.all([
      prisma.settlement.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        include: {
          payer: { select: { name: true } },
          payee: { select: { name: true } },
          group: { select: { name: true } },
        },
      }),
      prisma.user.findUnique({
        where: { id: currentUserId },
        select: { name: true, defaultCurrency: true },
      }),
    ]);

    const filterParts: string[] = [];
    if (status) filterParts.push(`Status: ${status}`);
    if (groupId) filterParts.push('Scoped to selected group');

    const pdf = await buildSettlementStatementPdf({
      accountName: user?.name || 'Account Holder',
      currency: user?.defaultCurrency || 'INR',
      periodFrom: dateFilter.gte || null,
      periodTo: dateFilter.lte || null,
      filterSummary: filterParts.length > 0 ? filterParts.join(' · ') : undefined,
      settlements: settlements.map((s) => ({
        date: s.settledAt || s.createdAt,
        fromName: s.payer.name,
        toName: s.payee.name,
        group: s.group?.name || 'Direct',
        status: s.status,
        notes: s.notes,
        amount: Number(s.amount),
        currency: s.currency,
        direction: s.payeeId === currentUserId ? 'IN' : 'OUT',
      })),
    });

    sendPdf(res, pdf, `owino_settlements_${new Date().toISOString().slice(0, 10)}.pdf`);
  } catch (error: any) {
    console.error('Export PDF settlements error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate settlement statement PDF.' });
  }
});

// 5. GET /api/export/pdf/settlement/:id/receipt
exportRouter.get('/pdf/settlement/:id/receipt', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const id = String(req.params.id);
    if (!isValidUuid(id)) {
      res.status(400).json({ success: false, error: 'Invalid settlement id identifier format.' });
      return;
    }

    const settlement = await prisma.settlement.findUnique({
      where: { id },
      include: {
        payer: { select: { id: true, name: true } },
        payee: { select: { id: true, name: true } },
        group: { select: { name: true } },
      },
    });

    if (!settlement) {
      res.status(404).json({ success: false, error: 'Settlement not found.' });
      return;
    }

    // Strict anti-IDOR: only payer or payee may download receipt
    if (settlement.payerId !== req.user!.id && settlement.payeeId !== req.user!.id) {
      res.status(403).json({
        success: false,
        error: 'Access denied: You are not a participant in this settlement.',
      });
      return;
    }

    const pdf = await buildSettlementReceiptPdf({
      id: settlement.id,
      amount: Number(settlement.amount),
      currency: settlement.currency,
      status: settlement.status,
      payerName: settlement.payer.name,
      payeeName: settlement.payee.name,
      groupName: settlement.group?.name || null,
      createdAt: settlement.createdAt,
      settledAt: settlement.settledAt,
      notes: settlement.notes,
    });

    sendPdf(res, pdf, `owino_receipt_${settlement.id.slice(0, 8)}.pdf`);
  } catch (error: any) {
    console.error('Export PDF receipt error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate settlement receipt PDF.' });
  }
});

// 6. GET /api/export/pdf/budgets
exportRouter.get('/pdf/budgets', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const qParsed = budgetsPdfQuerySchema.safeParse(req.query);
    if (!qParsed.success) {
      sendZodQueryError(res, qParsed.error);
      return;
    }

    const userId = req.user!.id;
    const refMonth =
      qParsed.data.year !== undefined && qParsed.data.month !== undefined
        ? { year: qParsed.data.year, month: qParsed.data.month - 1 }
        : undefined;

    const [budgets, user] = await Promise.all([
      prisma.budget.findMany({
        where: { userId, isActive: true },
        orderBy: { category: 'asc' },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, defaultCurrency: true },
      }),
    ]);

    const uniquePeriods = Array.from(new Set(budgets.map((b) => b.period)));
    const spendByPeriod = new Map<string, Map<string, number>>();
    await Promise.all(
      uniquePeriods.map(async (period) => {
        const { start, end } = getPeriodDateRange(period, refMonth);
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
              select: { userId: true, amount: true },
            },
          },
        });
        spendByPeriod.set(period, computeCategorySpendFromExpenses(userId, expenses));
      }),
    );

    const monthlyRefRange = getPeriodDateRange('MONTHLY', refMonth);
    const periodLabel = refMonth
      ? `${formatPdfDate(monthlyRefRange.start)} – ${formatPdfDate(monthlyRefRange.end)}`
      : 'Current Active Budget Cycles (IST)';

    const pdf = await buildBudgetReportPdf({
      accountName: user?.name || 'Account Holder',
      periodLabel,
      currency: user?.defaultCurrency || 'INR',
      budgets: budgets.map((b) => {
        const spent = spendByPeriod.get(b.period)?.get(b.category) ?? 0;
        const limit = Number(b.amount);
        const pct = limit > 0 ? Math.round((spent / limit) * 100) : 0;
        return {
          category: b.category,
          period: b.period,
          budgetAmount: limit,
          spent,
          remaining: Math.max(round2(limit - spent), 0),
          percentage: pct,
          alertAt: b.alertAt,
          isOverBudget: spent > limit,
          isAlerted: pct >= b.alertAt,
          currency: b.currency,
        };
      }),
    });

    sendPdf(res, pdf, `owino_budget_report_${new Date().toISOString().slice(0, 10)}.pdf`);
  } catch (error: any) {
    console.error('Export PDF budgets error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate budget report PDF.' });
  }
});

// 7. GET /api/export/pdf/recurring
exportRouter.get('/pdf/recurring', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const [rules, user] = await Promise.all([
      prisma.recurringExpense.findMany({
        where: { userId },
        orderBy: { nextDueDate: 'asc' },
        include: { _count: { select: { expenses: true } } },
      }),
      prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, defaultCurrency: true },
      }),
    ]);

    const pdf = await buildRecurringReportPdf({
      accountName: user?.name || 'Account Holder',
      currency: user?.defaultCurrency || 'INR',
      rules: rules.map((r) => ({
        description: r.description,
        category: r.category,
        frequency: r.frequency,
        amount: Number(r.amount),
        currency: r.currency,
        nextDueDate: r.nextDueDate,
        isActive: r.isActive,
        totalGenerated: r._count.expenses,
      })),
    });

    sendPdf(res, pdf, `owino_recurring_forecast_${new Date().toISOString().slice(0, 10)}.pdf`);
  } catch (error: any) {
    console.error('Export PDF recurring error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate recurring expenses PDF.' });
  }
});

// 8. GET /api/export/pdf/analytics
exportRouter.get('/pdf/analytics', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const qParsed = analyticsPdfQuerySchema.safeParse(req.query);
    if (!qParsed.success) {
      sendZodQueryError(res, qParsed.error);
      return;
    }

    const userId = req.user!.id;
    const { timeframe, viewType, groupId, category } = qParsed.data;

    if (groupId) {
      const isMember = await ensureGroupMembership(groupId, userId);
      if (!isMember) {
        res.status(403).json({ success: false, error: 'Access denied: You are not a member of this group.' });
        return;
      }
    }

    const now = new Date();
    const daysCount =
      timeframe === '7D'
        ? 7
        : timeframe === '90D'
          ? 90
          : timeframe === '1Y'
            ? 365
            : timeframe === 'ALL'
              ? 1095
              : 30;
    const startDate = new Date(now.getTime() - daysCount * 24 * 60 * 60 * 1000);
    const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 5, 1);

    const where: Prisma.ExpenseWhereInput = {
      isDeleted: false,
      date: { gte: startDate, lte: now },
      ...(groupId
        ? { groupId }
        : {
            OR: [
              { paidById: userId },
              { shares: { some: { userId } } },
            ],
          }),
      ...(category ? { category: category as ExpenseCategory } : {}),
    };

    const [expenses, sixMonthPaid, sixMonthReceived, user] = await Promise.all([
      prisma.expense.findMany({
        where,
        orderBy: { date: 'asc' },
        select: {
          date: true,
          category: true,
          amount: true,
          paidById: true,
          shares: { select: { userId: true, amount: true } },
        },
      }),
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
      prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, defaultCurrency: true },
      }),
    ]);

    const dailySpendMap: Record<string, number> = {};
    const categoryMap = new Map<string, { amount: number; count: number }>();
    let totalSpend = 0;

    for (const exp of expenses) {
      const amt =
        viewType === 'total'
          ? Number(exp.amount)
          : resolveUserShareAmount(exp, userId);
      if (amt <= 0) continue;

      totalSpend = round2(totalSpend + amt);
      const d = new Date(exp.date);
      const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      dailySpendMap[dayKey] = round2((dailySpendMap[dayKey] || 0) + amt);

      const cat = exp.category || 'OTHER';
      const entry = categoryMap.get(cat) || { amount: 0, count: 0 };
      entry.amount = round2(entry.amount + amt);
      entry.count += 1;
      categoryMap.set(cat, entry);
    }

    const activeDays = Object.keys(dailySpendMap).length;
    const dailyAverage = daysCount > 0 ? round2(totalSpend / daysCount) : 0;
    const categories = Array.from(categoryMap.entries())
      .map(([cat, info]) => ({
        category: cat,
        amount: info.amount,
        count: info.count,
        percentage: totalSpend > 0 ? Math.round((info.amount / totalSpend) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);

    const periodTrends = buildDailyTrendsBuckets(daysCount, now, dailySpendMap).map((b) => ({
      label: b.date,
      amount: b.amount,
    }));

    const cashflow = [];
    for (let i = 5; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
      const monthLabel = start.toLocaleString('en-IN', { month: 'short', year: 'numeric' });
      const paidOut = round2(
        sixMonthPaid
          .filter((e) => e.date >= start && e.date <= end)
          .reduce((s, e) => s + Number(e.amount || 0), 0),
      );
      const reimbursed = round2(
        sixMonthReceived
          .filter((st) => st.settledAt && st.settledAt >= start && st.settledAt <= end)
          .reduce((s, st) => s + Number(st.amount || 0), 0),
      );
      cashflow.push({
        month: monthLabel,
        paidOut,
        reimbursed,
        net: round2(reimbursed - paidOut),
      });
    }

    const filterParts: string[] = [];
    if (groupId) filterParts.push('Scoped to group');
    if (category) filterParts.push(`Category: ${category}`);

    const pdf = await buildAnalyticsReportPdf({
      accountName: user?.name || 'Account Holder',
      timeframeLabel: timeframe === 'ALL' ? 'Last 3 Years (ALL)' : `Last ${timeframe}`,
      viewType,
      currency: user?.defaultCurrency || 'INR',
      filterSummary: filterParts.length > 0 ? filterParts.join(' · ') : undefined,
      totalSpend,
      activeDays,
      dailyAverage,
      categories,
      periodTrends,
      cashflow,
    });

    sendPdf(res, pdf, `owino_analytics_${timeframe.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.pdf`);
  } catch (error: any) {
    console.error('Export PDF analytics error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate analytics report PDF.' });
  }
});

// 9. GET /api/export/pdf/account-summary
exportRouter.get('/pdf/account-summary', async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const userId = req.user!.id;
    const [
      user,
      ledger,
      memberships,
      recentActivities,
      totalExpensesCount,
      totalSettlementsCount,
      activeBudgetsCount,
      activeRecurringCount,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: {
          name: true,
          email: true,
          defaultCurrency: true,
          timezone: true,
          createdAt: true,
        },
      }),
      computeUserLedgerBalances(userId),
      prisma.groupMember.findMany({
        where: { userId, group: { isActive: true } },
        include: {
          group: {
            select: {
              name: true,
              type: true,
              _count: {
                select: {
                  members: true,
                  expenses: { where: { isDeleted: false } },
                },
              },
            },
          },
        },
        orderBy: { joinedAt: 'desc' },
      }),
      prisma.activity.findMany({
        where: {
          OR: [
            { userId },
            { group: { members: { some: { userId } } } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        take: 25,
        select: {
          createdAt: true,
          type: true,
          message: true,
          group: { select: { name: true } },
        },
      }),
      prisma.expense.count({
        where: {
          isDeleted: false,
          OR: [
            { paidById: userId },
            { shares: { some: { userId } } },
          ],
        },
      }),
      prisma.settlement.count({
        where: {
          OR: [{ payerId: userId }, { payeeId: userId }],
        },
      }),
      prisma.budget.count({ where: { userId, isActive: true } }),
      prisma.recurringExpense.count({ where: { userId, isActive: true } }),
    ]);

    if (!user) {
      res.status(404).json({ success: false, error: 'Account not found.' });
      return;
    }

    const pdf = await buildAccountSummaryPdf({
      name: user.name,
      email: user.email,
      defaultCurrency: user.defaultCurrency || 'INR',
      timezone: user.timezone || 'Asia/Kolkata',
      memberSince: user.createdAt,
      totalOwed: ledger.totalOwed,
      totalOwing: ledger.totalOwing,
      netBalance: ledger.netBalance,
      groups: memberships.map((m) => ({
        name: m.group.name,
        type: m.group.type,
        role: m.role,
        memberCount: m.group._count.members,
        expenseCount: m.group._count.expenses,
      })),
      counterparties: ledger.perCounterparty.map((c) => ({
        name: c.user?.name || 'Participant',
        balance: c.balance,
      })),
      recentActivities: recentActivities.map((a) => ({
        date: a.createdAt,
        type: a.type,
        message: a.message,
        groupName: a.group?.name || null,
      })),
      totalExpensesCount,
      totalSettlementsCount,
      activeBudgetsCount,
      activeRecurringCount,
    });

    sendPdf(res, pdf, `owino_account_summary_${new Date().toISOString().slice(0, 10)}.pdf`);
  } catch (error: any) {
    console.error('Export PDF account summary error:', error);
    res.status(500).json({ success: false, error: 'Failed to generate account summary PDF.' });
  }
});

// =============================================================================
// POST /api/export/import-splitwise — 1-Click Splitwise CSV Migration Engine
// =============================================================================
const importSplitwiseSchema = z.object({
  groupName: z.string().trim().min(1, 'Group name is required').max(100),
  groupType: z.enum(['HOME', 'TRIP', 'COUPLE', 'OFFICE', 'FRIENDS', 'FAMILY', 'PROJECT', 'OTHER']).optional(),
  currency: z.string().trim().min(3).max(3).optional(),
  overwriteDuplicate: z.boolean().optional(),
  membersMapping: z.array(
    z.object({
      columnName: z.string().trim().min(1).max(100),
      isCurrentUser: z.boolean(),
      existingUserId: z.string().uuid().optional(),
      guestEmail: z.string().email().max(150).optional(),
    })
  ).min(2, 'At least 2 members are required to split expenses.').max(50, 'Maximum 50 members supported per import.'),
  expenses: z.array(
    z.object({
      date: z.string().max(64).optional(),
      description: z.string().trim().max(150).default('Expense'),
      category: z.string().max(64).optional(),
      cost: z.number().finite().min(0).max(100000000),
      currency: z.string().trim().max(3).optional(),
      shares: z.record(z.string(), z.number().finite().min(-100000000).max(100000000)),
    })
  ).max(5000, 'Maximum 5,000 expenses per Splitwise import.'),
});

function mapSplitwiseCategory(cat?: string): ExpenseCategory {
  if (!cat) return 'GENERAL';
  const c = cat.toLowerCase();
  if (c.includes('food') || c.includes('dining') || c.includes('restaurant') || c.includes('drink') || c.includes('lunch') || c.includes('dinner')) return 'FOOD';
  if (c.includes('grocer') || c.includes('supermarket') || c.includes('market')) return 'GROCERIES';
  if (c.includes('transport') || c.includes('taxi') || c.includes('cab') || c.includes('uber') || c.includes('fuel') || c.includes('gas') || c.includes('flight') || c.includes('plane') || c.includes('bus') || c.includes('train')) return 'TRANSPORT';
  if (c.includes('entertain') || c.includes('movie') || c.includes('ticket') || c.includes('game') || c.includes('music')) return 'ENTERTAINMENT';
  if (c.includes('rent') || c.includes('housing') || c.includes('hotel') || c.includes('stay') || c.includes('airbnb')) return 'RENT';
  if (c.includes('utilit') || c.includes('electric') || c.includes('water') || c.includes('internet') || c.includes('wifi') || c.includes('phone') || c.includes('bill')) return 'UTILITIES';
  if (c.includes('shop') || c.includes('cloth') || c.includes('mall') || c.includes('electronic')) return 'SHOPPING';
  if (c.includes('health') || c.includes('medic') || c.includes('doctor') || c.includes('pharmacy')) return 'HEALTH';
  if (c.includes('subscript') || c.includes('netflix') || c.includes('spotify') || c.includes('cloud')) return 'SUBSCRIPTIONS';
  if (c.includes('gift')) return 'GIFTS';
  if (c.includes('travel') || c.includes('tour') || c.includes('trip')) return 'TRAVEL';
  return 'GENERAL';
}

exportRouter.post(
  '/import-splitwise',
  validate({ body: importSplitwiseSchema }),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      const { groupName, groupType, currency, membersMapping, expenses } = req.body;
      const currentUserId = req.user!.id;

      // 1. Validate that exactly one column is marked as the current logged-in user
      const currentUserMatches = membersMapping.filter((m: any) => m.isCurrentUser);
      if (currentUserMatches.length !== 1) {
        res.status(400).json({ success: false, error: 'Exactly one member must be designated as your account ("You").' });
        return;
      }

      // 2. Resolve members to FairShare User IDs (Pre-resolution outside long transaction)
      const columnNameToUserId: Record<string, string> = {};

      for (const member of membersMapping) {
        if (member.isCurrentUser) {
          columnNameToUserId[member.columnName] = currentUserId;
        } else if (member.existingUserId) {
          const existing = await prisma.user.findUnique({ where: { id: member.existingUserId } });
          if (existing) {
            columnNameToUserId[member.columnName] = existing.id;
          } else {
            throw new Error(`Specified user with ID ${member.existingUserId} not found.`);
          }
        } else {
          // Find or create guest placeholder user
          const guestEmail =
            member.guestEmail ||
            `guest_${member.columnName.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 6)}@fairshare.local`;

          let guestUser = await prisma.user.findFirst({
            where: {
              supabaseId: null,
              OR: [
                { email: guestEmail },
                { name: member.columnName.trim() },
              ],
            },
          });

          if (!guestUser) {
            guestUser = await prisma.user.create({
              data: {
                name: member.columnName.trim(),
                email: guestEmail,
                defaultCurrency: currency || 'INR',
                isActive: true,
              },
            });
          }

          columnNameToUserId[member.columnName] = guestUser.id;
        }
      }

      const uniqueUserIds = Array.from(new Set(Object.values(columnNameToUserId)));

      // 3. Prevent duplicate groups: check if an identical group already exists for this user
      const existingDuplicate = await prisma.group.findFirst({
        where: {
          name: groupName.trim(),
          isActive: true,
          members: { some: { userId: currentUserId } },
        },
        include: { _count: { select: { expenses: true } } },
      });

      // If an existing duplicate exists, only overwrite when explicitly requested by a group ADMIN
      if (existingDuplicate && req.body.overwriteDuplicate === true) {
        const requesterMembership = await prisma.groupMember.findFirst({
          where: { groupId: existingDuplicate.id, userId: currentUserId, role: 'ADMIN' },
          select: { id: true },
        });
        if (!requesterMembership) {
          res.status(403).json({
            success: false,
            error: 'Only an admin of the existing group can overwrite it.',
          });
          return;
        }
        await prisma.group.update({
          where: { id: existingDuplicate.id },
          data: { isActive: false },
        });
      }

      // Create Group and Group Members
      const group = await prisma.group.create({
        data: {
          name: groupName.trim(),
          type: (groupType as GroupType) || 'TRIP',
          currency: currency || 'INR',
          members: {
            create: uniqueUserIds.map((userId) => ({
              userId,
              role: userId === currentUserId ? 'ADMIN' : 'MEMBER',
            })),
          },
        },
      });

      let expensesCreated = 0;
      let settlementsCreated = 0;

      // 4. Separate and prepare expenses & settlements
      const settlementRows: any[] = [];
      const expenseRows: any[] = [];

      for (const row of expenses) {
        const cost = Number(row.cost) || 0;
        const desc = (row.description || '').trim();
        const isSettlement =
          /settle|payment|repay/i.test(desc) ||
          (row.category && row.category.toLowerCase() === 'payment');

        if (isSettlement && cost > 0) {
          settlementRows.push(row);
        } else if (cost > 0) {
          expenseRows.push(row);
        }
      }

      // High-speed bulk preparation for settlements
      const settlementsToCreate: any[] = [];
      for (const row of settlementRows) {
        const cost = Number(row.cost) || 0;
        const desc = (row.description || '').trim();
        let payerCol: string | null = null;
        let payeeCol: string | null = null;

        for (const [col, rawDelta] of Object.entries(row.shares)) {
          const delta = Number(rawDelta) || 0;
          if (delta > 0 && !payerCol) payerCol = col;
          if (delta < 0 && !payeeCol) payeeCol = col;
        }

        if (payerCol && payeeCol && columnNameToUserId[payerCol] && columnNameToUserId[payeeCol]) {
          settlementsToCreate.push({
            id: randomUUID(),
            groupId: group.id,
            payerId: columnNameToUserId[payerCol],
            payeeId: columnNameToUserId[payeeCol],
            amount: new Prisma.Decimal(cost),
            currency: row.currency || currency || 'INR',
            status: 'CONFIRMED',
            notes: desc || 'Imported Splitwise Settlement',
          });
        }
      }

      // Bulk insert settlements in chunks of 500
      const SETTLEMENT_CHUNK_SIZE = 500;
      for (let i = 0; i < settlementsToCreate.length; i += SETTLEMENT_CHUNK_SIZE) {
        const chunk = settlementsToCreate.slice(i, i + SETTLEMENT_CHUNK_SIZE);
        await prisma.settlement.createMany({ data: chunk });
      }
      settlementsCreated = settlementsToCreate.length;

      // High-speed bulk preparation for expenses and expense shares
      const expensesToCreate: any[] = [];
      const sharesToCreate: any[] = [];

      for (const row of expenseRows) {
        const cost = Number(row.cost) || 0;
        const desc = (row.description || '').trim();

        let maxDelta = -Infinity;
        let payerCol: string | null = null;

        for (const [col, rawDelta] of Object.entries(row.shares)) {
          const delta = Number(rawDelta) || 0;
          if (delta > maxDelta) {
            maxDelta = delta;
            payerCol = col;
          }
        }

        const paidById = payerCol && columnNameToUserId[payerCol]
          ? columnNameToUserId[payerCol]
          : currentUserId;

        const rawShares: Array<{ userId: string; amount: number }> = [];

        for (const [col, rawDelta] of Object.entries(row.shares)) {
          const delta = Number(rawDelta) || 0;
          const uId = columnNameToUserId[col];
          if (!uId) continue;

          let shareAmt = 0;
          if (col === payerCol) {
            shareAmt = Math.max(0, cost - maxDelta);
          } else {
            shareAmt = Math.abs(delta);
          }

          if (shareAmt > 0) {
            rawShares.push({ userId: uId, amount: shareAmt });
          }
        }

        let finalShares = rawShares;
        if (finalShares.length === 0) {
          const equalShare = Number((cost / uniqueUserIds.length).toFixed(2));
          finalShares = uniqueUserIds.map((uId) => ({ userId: uId, amount: equalShare }));
        }

        const totalSplitSum = finalShares.reduce((s, item) => s + item.amount, 0);
        const diff = Number((cost - totalSplitSum).toFixed(2));
        if (diff !== 0 && finalShares.length > 0) {
          finalShares[0].amount = Number((finalShares[0].amount + diff).toFixed(2));
        }

        const expDate = row.date ? new Date(row.date) : new Date();
        const expenseId = randomUUID();

        expensesToCreate.push({
          id: expenseId,
          groupId: group.id,
          paidById,
          createdById: currentUserId,
          description: desc || 'Imported Expense',
          amount: new Prisma.Decimal(cost),
          currency: row.currency || currency || 'INR',
          category: mapSplitwiseCategory(row.category),
          splitType: 'EXACT',
          date: isNaN(expDate.getTime()) ? new Date() : expDate,
          notes: 'Imported from Splitwise',
        });

        for (const s of finalShares) {
          sharesToCreate.push({
            id: randomUUID(),
            expenseId,
            userId: s.userId,
            amount: new Prisma.Decimal(s.amount),
          });
        }
      }

      // Bulk insert expenses in chunks of 500
      const EXPENSE_CHUNK_SIZE = 500;
      for (let i = 0; i < expensesToCreate.length; i += EXPENSE_CHUNK_SIZE) {
        const chunk = expensesToCreate.slice(i, i + EXPENSE_CHUNK_SIZE);
        await prisma.expense.createMany({ data: chunk });
      }
      expensesCreated = expensesToCreate.length;

      // Bulk insert expense shares in chunks of 1000
      const SHARE_CHUNK_SIZE = 1000;
      for (let i = 0; i < sharesToCreate.length; i += SHARE_CHUNK_SIZE) {
        const chunk = sharesToCreate.slice(i, i + SHARE_CHUNK_SIZE);
        await prisma.expenseShare.createMany({ data: chunk });
      }

      // Record Activity
      await prisma.activity.create({
        data: {
          userId: currentUserId,
          groupId: group.id,
          type: 'GROUP_CREATED',
          message: `created group "${group.name}" with ${expensesCreated} expenses and ${settlementsCreated} settlements imported from Splitwise`,
        },
      });

      const result = {
        groupId: group.id,
        groupName: group.name,
        expensesCreated,
        settlementsCreated,
        membersCount: uniqueUserIds.length,
      };

      res.status(201).json({
        success: true,
        message: `Successfully migrated "${result.groupName}" to FairShare!`,
        data: result,
      });
    } catch (error: any) {
      console.error('Import Splitwise error:', error);
      res.status(500).json({ success: false, error: 'Failed to import Splitwise data.' });
    }
  }
);
