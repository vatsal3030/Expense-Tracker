'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileJson,
  FileSpreadsheet,
  FileText,
  Handshake,
  Receipt,
  RotateCcw,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { ReceiptEdge } from '@/components/ui/ReceiptEdge';
import { StatStrip } from '@/components/ui/StatStrip';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  PageHeaderSkeleton,
  StatStripSkeleton,
  ListRowsSkeleton,
} from '@/components/ui/Skeletons';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import CategoryIcon from '@/components/common/CategoryIcon';
import { showToast } from '@/components/feedback/Toast';
import { useAuth } from '@/providers/AuthProvider';
import { exportApi, groupApi, settlementApi } from '@/lib/api';
import { useDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import {
  buildCsvDocument,
  buildLedgerJsonExport,
  extractBlobErrorMessage,
  saveBlobFromResponse,
  triggerBlobDownload,
} from '@/lib/exportLedger';
import {
  loadPageFilters,
  readUrlDateParam,
  readUrlEnumParam,
  readUrlIntParam,
  savePageFilters,
  updateUrlParams,
} from '@/lib/useUrlState';
import { cn, formatINR, shortName, sortGroups } from '@/lib/utils';

type PeriodPreset = 'last30' | 'thisMonth' | 'lastMonth' | 'thisYear' | 'allTime' | 'custom';

interface ReportShare {
  userId: string;
  name?: string;
  email?: string;
  amount: number;
}

interface ReportExpense {
  id: string;
  date: string;
  description: string;
  category: string;
  amount: number;
  totalBill?: number;
  userShare?: number;
  isSplit?: boolean;
  splitCount?: number;
  currency?: string;
  paidBy?: string;
  paidById?: string;
  isPaidByMe?: boolean;
  group?: string;
  groupId?: string | null;
  shares?: ReportShare[];
}

interface ReportPayload {
  reportDate?: string;
  period?: { from?: string | null; to?: string | null };
  summary?: {
    totalExpenses: number;
    totalAmount: number;
    averagePerExpense: number;
    categoryBreakdown?: Record<string, number>;
    monthlyBreakdown?: Record<string, number>;
  };
  expenses?: ReportExpense[];
}

interface GroupOption {
  id: string;
  name: string;
  type?: string;
  isPersonal?: boolean;
  lastActivityAt?: string;
  updatedAt?: string;
  createdAt?: string;
}

interface SettlementRow {
  id: string;
  groupId?: string | null;
  amount: number | string;
  status: string;
  settledAt?: string | null;
  createdAt?: string;
}

const PERIOD_OPTIONS = [
  { value: 'last30', label: '30D' },
  { value: 'thisMonth', label: 'Month', shortLabel: '1M' },
  { value: 'lastMonth', label: 'Last Mo', shortLabel: 'Prev' },
  { value: 'thisYear', label: 'Year', shortLabel: '1Y' },
  { value: 'allTime', label: 'All' },
] as const;

const CATEGORY_OPTIONS = [
  { value: 'ALL', label: 'All Categories' },
  { value: 'FOOD', label: 'Food & Dining' },
  { value: 'GROCERIES', label: 'Groceries' },
  { value: 'TRANSPORT', label: 'Transportation' },
  { value: 'SHOPPING', label: 'Shopping' },
  { value: 'ENTERTAINMENT', label: 'Entertainment' },
  { value: 'UTILITIES', label: 'Utilities' },
  { value: 'RENT', label: 'Rent & Housing' },
  { value: 'HEALTH', label: 'Healthcare' },
  { value: 'TRAVEL', label: 'Travel' },
  { value: 'EDUCATION', label: 'Education' },
  { value: 'SUBSCRIPTIONS', label: 'Subscriptions' },
  { value: 'GENERAL', label: 'General' },
  { value: 'OTHER', label: 'Other' },
] as const;

const CHART_PALETTE = [
  '#10B981',
  '#818CF8',
  '#FBBF24',
  '#FB7185',
  '#38BDF8',
  '#A78BFA',
] as const;

function toLocalDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getPresetRange(preset: Exclude<PeriodPreset, 'custom'>): { from: string; to: string } {
  if (preset === 'allTime') {
    return { from: '', to: '' };
  }
  const now = new Date();
  let from = new Date(now);
  let to = new Date(now);

  if (preset === 'thisMonth') {
    from = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (preset === 'last30') {
    from.setDate(now.getDate() - 30);
  } else if (preset === 'lastMonth') {
    from = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    to = new Date(now.getFullYear(), now.getMonth(), 0);
  } else if (preset === 'thisYear') {
    from = new Date(now.getFullYear(), 0, 1);
  }

  return { from: toLocalDateStr(from), to: toLocalDateStr(to) };
}

function formatCategoryLabel(category?: string | null): string {
  const norm = (category || 'GENERAL').toUpperCase();
  const found = CATEGORY_OPTIONS.find((c) => c.value === norm);
  if (found) return found.label;
  return norm.charAt(0) + norm.slice(1).toLowerCase();
}

function formatShortDate(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const PERIOD_PRESET_VALUES: readonly PeriodPreset[] = [
  'last30',
  'thisMonth',
  'lastMonth',
  'thisYear',
  'allTime',
  'custom',
];

const CATEGORY_VALUES = CATEGORY_OPTIONS.map((c) => c.value);
const ROWS_PER_PAGE_VALUES = ['25', '50', '100', 'all'] as const;
const REPORT_URL_DEFAULTS = {
  group: 'personal',
  preset: 'last30',
  category: 'ALL',
  page: '1',
  rows: '25',
};

function parseRowsPerPage(raw: string): number | 'all' {
  if (raw === 'all') return 'all';
  const num = Number(raw);
  return num === 50 || num === 100 ? num : 25;
}

function readReportUrlState(params: { get: (key: string) => string | null }) {
  const preset = readUrlEnumParam(params, 'preset', PERIOD_PRESET_VALUES, 'last30');
  const fallbackRange = getPresetRange('last30');
  const range =
    preset === 'custom'
      ? {
          from: readUrlDateParam(params, 'from', fallbackRange.from),
          to: readUrlDateParam(params, 'to', fallbackRange.to),
        }
      : getPresetRange(preset);

  return {
    preset,
    from: range.from,
    to: range.to,
    group: params.get('group') || 'personal',
    category: readUrlEnumParam(params, 'category', CATEGORY_VALUES, 'ALL'),
    page: readUrlIntParam(params, 'page', 1, 1, 10000),
    rows: parseRowsPerPage(readUrlEnumParam(params, 'rows', ROWS_PER_PAGE_VALUES, '25')),
  };
}

function hasExplicitReportParams(params: { get: (key: string) => string | null }): boolean {
  return Boolean(
    params.get('preset') ||
      params.get('from') ||
      params.get('to') ||
      params.get('group') ||
      params.get('category') ||
      params.get('page') ||
      params.get('rows'),
  );
}

interface SavedReportFilters {
  preset?: PeriodPreset;
  from?: string;
  to?: string;
  group?: string;
  category?: string;
  rows?: number | 'all';
}

function ReportsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const userKey = profile?.id ?? user?.id ?? null;

  const initialUrlState = readReportUrlState(searchParams);
  const [periodPreset, setPeriodPreset] = useState<PeriodPreset>(initialUrlState.preset);
  const [dateFrom, setDateFrom] = useState<string>(initialUrlState.from);
  const [dateTo, setDateTo] = useState<string>(initialUrlState.to);
  const [selectedGroup, setSelectedGroup] = useState<string>(initialUrlState.group);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialUrlState.category);
  const [reportPage, setReportPage] = useState<number>(initialUrlState.page);
  const [rowsPerPage, setRowsPerPage] = useState<number | 'all'>(initialUrlState.rows);
  const [exporting, setExporting] = useState<{ pdf: boolean; csv: boolean; json: boolean }>({
    pdf: false,
    csv: false,
    json: false,
  });
  const exportingRef = useRef<{ pdf: boolean; csv: boolean; json: boolean }>({
    pdf: false,
    csv: false,
    json: false,
  });
  const [printDateLabel, setPrintDateLabel] = useState<string>('');

  const restoredFiltersForRef = useRef<string | null>(null);

  const applyUrlState = useCallback((params: { get: (key: string) => string | null }) => {
    if (!hasExplicitReportParams(params)) return;
    const next = readReportUrlState(params);
    setPeriodPreset(next.preset);
    setDateFrom(next.from);
    setDateTo(next.to);
    setSelectedGroup(next.group);
    setSelectedCategory(next.category);
    setReportPage(next.page);
    setRowsPerPage(next.rows);
  }, []);

  useEffect(() => {
    applyUrlState(searchParams);
  }, [searchParams, applyUrlState]);

  useEffect(() => {
    const onPopState = () => {
      const next = readReportUrlState(new URLSearchParams(window.location.search));
      setPeriodPreset(next.preset);
      setDateFrom(next.from);
      setDateTo(next.to);
      setSelectedGroup(next.group);
      setSelectedCategory(next.category);
      setReportPage(next.page);
      setRowsPerPage(next.rows);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!userKey || restoredFiltersForRef.current === userKey) return;
    restoredFiltersForRef.current = userKey;
    if (hasExplicitReportParams(searchParams)) return;
    const saved = loadPageFilters<SavedReportFilters>('reports', userKey);
    if (!saved) return;
    if (saved.preset && PERIOD_PRESET_VALUES.includes(saved.preset)) {
      setPeriodPreset(saved.preset);
      if (saved.preset === 'custom') {
        if (typeof saved.from === 'string') setDateFrom(saved.from);
        if (typeof saved.to === 'string') setDateTo(saved.to);
      } else {
        const range = getPresetRange(saved.preset);
        setDateFrom(range.from);
        setDateTo(range.to);
      }
    }
    if (typeof saved.group === 'string' && saved.group) {
      setSelectedGroup(saved.group);
    }
    if (
      typeof saved.category === 'string' &&
      (CATEGORY_VALUES as readonly string[]).includes(saved.category)
    ) {
      setSelectedCategory(saved.category);
    }
    if (
      saved.rows === 'all' ||
      saved.rows === 25 ||
      saved.rows === 50 ||
      saved.rows === 100
    ) {
      setRowsPerPage(saved.rows);
    }
  }, [userKey, searchParams]);

  const persistReportFilters = useCallback(
    (patch: Partial<SavedReportFilters>) => {
      if (!userKey) return;
      savePageFilters('reports', userKey, {
        preset: patch.preset ?? periodPreset,
        from: patch.from ?? dateFrom,
        to: patch.to ?? dateTo,
        group: patch.group ?? selectedGroup,
        category: patch.category ?? selectedCategory,
        rows: patch.rows ?? rowsPerPage,
      });
    },
    [userKey, periodPreset, dateFrom, dateTo, selectedGroup, selectedCategory, rowsPerPage],
  );

  useEffect(() => {
    setPrintDateLabel(
      new Date().toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
    );
  }, []);

  const groupsQuery = useQuery<GroupOption[]>({
    queryKey: ['reports', 'groups', userKey],
    enabled: Boolean(userKey),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await groupApi.list();
      const raw: GroupOption[] = Array.isArray(res.data?.data) ? res.data.data : [];
      return sortGroups(
        raw.map((g) => ({
          ...g,
          isPersonal:
            g.isPersonal ??
            (g.type === 'PERSONAL' || g.name?.toLowerCase() === 'personal'),
          lastActivityAt: g.lastActivityAt ?? g.updatedAt ?? g.createdAt,
        })),
      );
    },
  });

  const reportQuery = useQuery<ReportPayload>({
    queryKey: ['reports', 'statement', userKey, selectedGroup, selectedCategory, dateFrom, dateTo],
    enabled: Boolean(userKey),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params: { from?: string; to?: string; groupId?: string; category?: string } = {};
      if (dateFrom) params.from = dateFrom;
      if (dateTo) params.to = dateTo;
      if (selectedGroup !== 'personal') params.groupId = selectedGroup;
      if (selectedCategory !== 'ALL') params.category = selectedCategory;

      const res = await exportApi.report(params);
      const data = res.data?.data as ReportPayload | undefined;
      if (!data || typeof data !== 'object') {
        return {
          summary: {
            totalExpenses: 0,
            totalAmount: 0,
            averagePerExpense: 0,
            categoryBreakdown: {},
          },
          expenses: [],
        };
      }
      return {
        ...data,
        expenses: Array.isArray(data.expenses) ? data.expenses : [],
      };
    },
  });

  const settlementsQuery = useQuery<SettlementRow[]>({
    queryKey: ['reports', 'settlements', userKey, selectedGroup],
    enabled: Boolean(userKey),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await settlementApi.list({
        status: 'CONFIRMED',
        limit: 50,
        ...(selectedGroup !== 'personal' ? { groupId: selectedGroup } : {}),
      });
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  useDataRefresh(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ['reports'] });
    }, [queryClient]),
  );

  const handlePresetChange = (next: string) => {
    const preset = next as Exclude<PeriodPreset, 'custom'>;
    const range = getPresetRange(preset);
    setPeriodPreset(preset);
    setDateFrom(range.from);
    setDateTo(range.to);
    setReportPage(1);
    persistReportFilters({ preset, from: range.from, to: range.to });
    updateUrlParams(
      { preset, from: null, to: null, page: 1 },
      { mode: 'push', defaults: REPORT_URL_DEFAULTS },
    );
  };

  const handleResetFilters = () => {
    const range = getPresetRange('last30');
    setPeriodPreset('last30');
    setDateFrom(range.from);
    setDateTo(range.to);
    setSelectedGroup('personal');
    setSelectedCategory('ALL');
    setReportPage(1);
    setRowsPerPage(25);
    persistReportFilters({
      preset: 'last30',
      from: range.from,
      to: range.to,
      group: 'personal',
      category: 'ALL',
      rows: 25,
    });
    updateUrlParams(
      {
        group: 'personal',
        preset: 'last30',
        from: null,
        to: null,
        category: 'ALL',
        page: 1,
        rows: 25,
      },
      { mode: 'push', defaults: REPORT_URL_DEFAULTS },
    );
  };

  const handleDownloadPdf = async () => {
    if (exportingRef.current.pdf) return;
    exportingRef.current.pdf = true;
    setExporting((prev) => ({ ...prev, pdf: true }));
    try {
      const params: { from?: string; to?: string; groupId?: string; category?: string } = {};
      if (dateFrom) params.from = dateFrom;
      if (dateTo) params.to = dateTo;
      if (selectedGroup !== 'personal') params.groupId = selectedGroup;
      if (selectedCategory !== 'ALL') params.category = selectedCategory;

      const response = await exportApi.reportPdf(params);
      await saveBlobFromResponse(
        response.data,
        `owino_report_${toLocalDateStr(new Date())}.pdf`,
        response.headers?.['content-disposition'],
        'application/pdf',
      );
      showToast('Report PDF downloaded.', 'success');
    } catch (err: unknown) {
      const message = await extractBlobErrorMessage(err, 'Failed to export report PDF.');
      showToast(message, 'error');
    } finally {
      exportingRef.current.pdf = false;
      setExporting((prev) => ({ ...prev, pdf: false }));
    }
  };

  // Filter strictly to bills where the authenticated user paid or holds a positive split share
  const expensesList = useMemo(() => {
    const rawExpenses = reportQuery.data?.expenses ?? [];
    const dbId = profile?.id;
    const sbId = user?.id;
    const userEmail = (user?.email || profile?.email)?.toLowerCase();

    return rawExpenses.filter((exp) => {
      const isPaidByMe = Boolean(
        exp.isPaidByMe ||
          (dbId && exp.paidById === dbId) ||
          (sbId && exp.paidById === sbId),
      );
      const userShareNum = Number(exp.userShare || 0);
      const hasPositiveShare =
        userShareNum > 0 ||
        Boolean(
          exp.shares?.some((s) => {
            const sAmt = Number(s.amount || 0);
            if (sAmt <= 0) return false;
            if (dbId && s.userId === dbId) return true;
            if (sbId && s.userId === sbId) return true;
            if (userEmail && s.email && s.email.toLowerCase() === userEmail) return true;
            return false;
          }),
        );
      return isPaidByMe || hasPositiveShare;
    });
  }, [reportQuery.data?.expenses, profile?.id, profile?.email, user?.id, user?.email]);

  const filteredExpensesList = useMemo(() => {
    if (selectedCategory === 'ALL') return expensesList;
    return expensesList.filter(
      (exp) => (exp.category || 'GENERAL').toUpperCase() === selectedCategory.toUpperCase(),
    );
  }, [expensesList, selectedCategory]);

  const summary = useMemo(() => {
    let totalAmount = 0;
    const catBreakdown: Record<string, number> = {};

    for (const exp of filteredExpensesList) {
      const share = Number(exp.userShare ?? 0);
      const amt =
        exp.userShare !== undefined && share > 0
          ? share
          : Number(exp.amount || 0);
      totalAmount += amt;
      const cat = (exp.category || 'GENERAL').toUpperCase();
      catBreakdown[cat] = (catBreakdown[cat] || 0) + amt;
    }

    const totalExpenses = filteredExpensesList.length;
    return {
      totalExpenses,
      totalAmount: Math.round(totalAmount * 100) / 100,
      averagePerExpense: totalExpenses > 0 ? Math.round(totalAmount / totalExpenses) : 0,
      categoryBreakdown: catBreakdown,
    };
  }, [filteredExpensesList]);

  const categoryEntries = useMemo(() => {
    return Object.entries(summary.categoryBreakdown)
      .sort(([, a], [, b]) => b - a)
      .map(([cat, amount], index) => ({
        category: cat,
        label: formatCategoryLabel(cat),
        amount,
        pct: summary.totalAmount > 0 ? (amount / summary.totalAmount) * 100 : 0,
        color: CHART_PALETTE[index % CHART_PALETTE.length],
      }));
  }, [summary.categoryBreakdown, summary.totalAmount]);

  const analytics = useMemo(() => {
    const startTs = dateFrom ? new Date(dateFrom).getTime() : NaN;
    const endTs = dateTo ? new Date(dateTo).getTime() : NaN;

    let diffDays = 1;
    if (!Number.isNaN(startTs) && !Number.isNaN(endTs)) {
      diffDays = Math.max(1, Math.round(Math.abs(endTs - startTs) / 86_400_000) + 1);
    } else if (filteredExpensesList.length >= 2) {
      const timestamps = filteredExpensesList
        .map((e) => new Date(e.date).getTime())
        .filter((t) => !Number.isNaN(t));
      if (timestamps.length >= 2) {
        const minTs = Math.min(...timestamps);
        const maxTs = Math.max(...timestamps);
        diffDays = Math.max(1, Math.round((maxTs - minTs) / 86_400_000) + 1);
      }
    }

    const dailyBurnRate = Math.round(summary.totalAmount / diffDays);
    return { diffDays, dailyBurnRate };
  }, [dateFrom, dateTo, filteredExpensesList, summary.totalAmount]);

  const settlementMetrics = useMemo(() => {
    const rows = settlementsQuery.data ?? [];
    const fromBoundary = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toBoundary = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;

    let confirmedTotal = 0;
    let confirmedCount = 0;

    for (const row of rows) {
      if (selectedGroup !== 'personal' && row.groupId !== selectedGroup) continue;
      if (selectedGroup === 'personal' && !row.groupId) continue;

      const dateVal = row.settledAt || row.createdAt;
      if (dateVal && (fromBoundary || toBoundary)) {
        const ts = new Date(dateVal).getTime();
        if (!Number.isNaN(ts)) {
          if (fromBoundary && ts < fromBoundary) continue;
          if (toBoundary && ts > toBoundary) continue;
        }
      }
      confirmedTotal += Number(row.amount || 0);
      confirmedCount += 1;
    }

    return {
      confirmedTotal: Math.round(confirmedTotal * 100) / 100,
      confirmedCount,
    };
  }, [settlementsQuery.data, dateFrom, dateTo, selectedGroup]);

  const totalPages =
    rowsPerPage === 'all'
      ? 1
      : Math.max(1, Math.ceil(filteredExpensesList.length / rowsPerPage));

  const safePage = Math.min(reportPage, totalPages);

  const paginatedExpenses = useMemo(() => {
    if (rowsPerPage === 'all') return filteredExpensesList;
    const start = (safePage - 1) * rowsPerPage;
    return filteredExpensesList.slice(start, start + rowsPerPage);
  }, [filteredExpensesList, safePage, rowsPerPage]);

  const groups = groupsQuery.data ?? [];
  const selectedGroupName =
    selectedGroup === 'personal'
      ? 'Personal Expenses'
      : groups.find((g) => g.id === selectedGroup)?.name || 'Group Ledger';

  const handleDownloadCsv = async () => {
    if (exportingRef.current.csv) return;
    if (filteredExpensesList.length === 0) {
      showToast('No filtered entries available for CSV export.', 'info');
      return;
    }
    exportingRef.current.csv = true;
    setExporting((prev) => ({ ...prev, csv: true }));
    try {
      const headers = [
        'Date',
        'Description',
        'Category',
        'Scope',
        'Paid By',
        'Total Bill',
        'Currency',
        'Your Outflow Share',
      ];
      const rows = filteredExpensesList.map((exp) => {
        const displayShare =
          exp.userShare !== undefined && Number(exp.userShare) > 0
            ? Number(exp.userShare)
            : Number(exp.amount || 0);
        return [
          exp.date ? new Date(exp.date).toISOString().slice(0, 10) : '',
          exp.description ?? 'Expense',
          (exp.category || 'GENERAL').toUpperCase(),
          exp.group || 'Personal',
          exp.isPaidByMe ? 'You' : exp.paidBy || 'Member',
          Number(exp.totalBill ?? exp.amount ?? 0).toFixed(2),
          exp.currency || 'INR',
          displayShare.toFixed(2),
        ];
      });
      const csv = buildCsvDocument(headers, rows);
      triggerBlobDownload(
        csv,
        'text/csv;charset=utf-8;',
        `owino_report_${toLocalDateStr(new Date())}.csv`,
      );
      showToast('Report CSV exported successfully.', 'success');
    } catch {
      showToast('Failed to export report CSV.', 'error');
    } finally {
      exportingRef.current.csv = false;
      setExporting((prev) => ({ ...prev, csv: false }));
    }
  };

  const handleDownloadJson = () => {
    if (exportingRef.current.json) return;
    if (filteredExpensesList.length === 0) {
      showToast('No filtered entries available for JSON export.', 'info');
      return;
    }
    exportingRef.current.json = true;
    setExporting((prev) => ({ ...prev, json: true }));
    try {
      const payload = buildLedgerJsonExport({
        scopeLabel: selectedGroupName,
        period: {
          from: dateFrom || 'start',
          to: dateTo || 'present',
        },
        summary: {
          totalExpenses: summary.totalExpenses,
          totalAmount: Number(summary.totalAmount.toFixed(2)),
          averagePerExpense: Number(summary.averagePerExpense.toFixed(2)),
          categoryBreakdown: { ...summary.categoryBreakdown },
          confirmedSettlementsCount: settlementsQuery.data?.length ?? 0,
        },
        records: filteredExpensesList.map((exp) => ({
          id: exp.id ?? null,
          date: exp.date ?? null,
          description: exp.description ?? 'Expense',
          category: (exp.category || 'GENERAL').toUpperCase(),
          group: exp.group || 'Personal',
          paidBy: exp.isPaidByMe ? 'You' : exp.paidBy || 'Member',
          userShare: Number(exp.userShare ?? exp.amount ?? 0),
          totalBill: Number(exp.totalBill ?? exp.amount ?? 0),
        })),
        extra: {
          filters: {
            group: selectedGroup,
            category: selectedCategory,
            preset: periodPreset,
            from: dateFrom || null,
            to: dateTo || null,
          },
        },
      });
      triggerBlobDownload(
        JSON.stringify(payload, null, 2),
        'application/json',
        `owino_report_${toLocalDateStr(new Date())}.json`,
      );
      showToast('Structured JSON ledger exported.', 'success');
    } catch {
      showToast('Failed to export JSON ledger.', 'error');
    } finally {
      exportingRef.current.json = false;
      setExporting((prev) => ({ ...prev, json: false }));
    }
  };

  const hasCustomFilters =
    selectedGroup !== 'personal' ||
    selectedCategory !== 'ALL' ||
    periodPreset !== 'last30';

  const periodControlValue =
    periodPreset === 'custom' ? 'last30' : periodPreset;

  const isInitialLoading = reportQuery.isLoading && !reportQuery.data;
  const isUpdatingFilter = reportQuery.isPlaceholderData && reportQuery.isFetching;

  return (
    <AppLayout>
      <div id="print-report-container" className="space-y-4 sm:space-y-5">
        {/* Print-Only Statement Header */}
        <div className="hidden print:block pb-4 mb-4 text-slate-900">
          <div className="flex items-start justify-between gap-4 border-b border-slate-300 pb-3">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">Owino</h1>
              <p className="text-xs font-medium text-slate-600 mt-0.5">
                Financial Statement &amp; Outflow Ledger
              </p>
            </div>
            <div className="text-right text-xs text-slate-600 space-y-0.5">
              <div>
                <strong className="text-slate-900">Generated:</strong> {printDateLabel || 'Today'}
              </div>
              <div>
                <strong className="text-slate-900">Scope:</strong> {selectedGroupName}
              </div>
              <div>
                <strong className="text-slate-900">Period:</strong>{' '}
                {dateFrom || 'Start'} to {dateTo || 'Present'}
              </div>
            </div>
          </div>
          <ReceiptEdge position="bottom" className="mt-0" />
        </div>

        {/* Interactive Header */}
        <div className="no-print print:hidden">
          <PageHeader
            title="Reports"
            subtitle="Itemized statements, category breakdown, and PDF/CSV exports"
            actions={
              <>
                <HeaderActionButton
                  icon={FileText}
                  label={exporting.pdf ? 'Exporting PDF...' : 'Export PDF'}
                  variant="secondary"
                  hideLabelOnMobile
                  loading={exporting.pdf}
                  onClick={() => void handleDownloadPdf()}
                />
                <HeaderActionButton
                  icon={FileJson}
                  label={exporting.json ? 'Exporting JSON...' : 'Export JSON'}
                  variant="secondary"
                  hideLabelOnMobile
                  loading={exporting.json}
                  onClick={handleDownloadJson}
                />
                <HeaderActionButton
                  icon={Download}
                  label={exporting.csv ? 'Exporting CSV...' : 'Export CSV'}
                  variant="primary"
                  hideLabelOnMobile
                  loading={exporting.csv}
                  onClick={() => void handleDownloadCsv()}
                />
              </>
            }
          />
        </div>

        {/* Filter Strip with dedicated range row so tooltips never overlap subtitle */}
        <Card className="p-3.5 sm:p-4 space-y-3 no-print print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--line-subtle,rgba(232,245,238,0.07))]">
            <span className="text-xs font-medium text-[var(--text-2,#B6C2BB)]">
              Date range
            </span>
            <SegmentedControl
              options={PERIOD_OPTIONS}
              value={periodControlValue}
              onChange={handlePresetChange}
              size="sm"
              aria-label="Report period selector"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end">
            <div className="lg:col-span-3 space-y-1">
              <label
                htmlFor="report-group-select"
                className="block text-xs font-medium text-[var(--text-2,#B6C2BB)]"
              >
                Scope / group
              </label>
              <select
                id="report-group-select"
                value={selectedGroup}
                onChange={(e) => {
                  const nextGroup = e.target.value;
                  setSelectedGroup(nextGroup);
                  setReportPage(1);
                  persistReportFilters({ group: nextGroup });
                  updateUrlParams(
                    { group: nextGroup, page: 1 },
                    { mode: 'push', defaults: REPORT_URL_DEFAULTS },
                  );
                }}
                className="h-10 w-full rounded-[6px] bg-[var(--surface-2,#111915)] border border-[var(--line,rgba(232,245,238,0.12))] hover:border-white/[0.18] focus:border-[var(--brand,#2FD39A)]/60 focus:ring-2 focus:ring-[var(--brand,#2FD39A)]/20 focus:outline-none px-3 text-base sm:text-[13px] text-[var(--text-1,#F2F7F4)] transition-colors"
              >
                <option value="personal">Personal Expenses</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3 space-y-1">
              <label
                htmlFor="report-category-select"
                className="block text-xs font-medium text-[var(--text-2,#B6C2BB)]"
              >
                Category
              </label>
              <select
                id="report-category-select"
                value={selectedCategory}
                onChange={(e) => {
                  const nextCategory = e.target.value;
                  setSelectedCategory(nextCategory);
                  setReportPage(1);
                  persistReportFilters({ category: nextCategory });
                  updateUrlParams(
                    { category: nextCategory, page: 1 },
                    { mode: 'push', defaults: REPORT_URL_DEFAULTS },
                  );
                }}
                className="h-10 w-full rounded-[6px] bg-[var(--surface-2,#111915)] border border-[var(--line,rgba(232,245,238,0.12))] hover:border-white/[0.18] focus:border-[var(--brand,#2FD39A)]/60 focus:ring-2 focus:ring-[var(--brand,#2FD39A)]/20 focus:outline-none px-3 text-base sm:text-[13px] text-[var(--text-1,#F2F7F4)] transition-colors"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label
                htmlFor="report-date-from"
                className="block text-xs font-medium text-[var(--text-2,#B6C2BB)]"
              >
                From date
              </label>
              <div className="relative">
                <input
                  id="report-date-from"
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    const nextFrom = e.target.value;
                    setDateFrom(nextFrom);
                    setPeriodPreset('custom');
                    setReportPage(1);
                    persistReportFilters({ preset: 'custom', from: nextFrom, to: dateTo });
                    updateUrlParams(
                      { preset: 'custom', from: nextFrom || null, to: dateTo || null, page: 1 },
                      { mode: 'replace', defaults: REPORT_URL_DEFAULTS },
                    );
                  }}
                  className="h-10 w-full rounded-[6px] bg-[var(--surface-2,#111915)] border border-[var(--line,rgba(232,245,238,0.12))] hover:border-white/[0.2] focus:border-[var(--brand,#2FD39A)]/70 focus:ring-2 focus:ring-[var(--brand,#2FD39A)]/20 focus:outline-none px-3 text-base sm:text-[13px] text-[var(--text-1,#F2F7F4)] tabular-nums transition-colors [color-scheme:dark]"
                />
              </div>
            </div>

            <div className="lg:col-span-2 space-y-1">
              <label
                htmlFor="report-date-to"
                className="block text-xs font-medium text-[var(--text-2,#B6C2BB)]"
              >
                To date
              </label>
              <div className="relative">
                <input
                  id="report-date-to"
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    const nextTo = e.target.value;
                    setDateTo(nextTo);
                    setPeriodPreset('custom');
                    setReportPage(1);
                    persistReportFilters({ preset: 'custom', from: dateFrom, to: nextTo });
                    updateUrlParams(
                      { preset: 'custom', from: dateFrom || null, to: nextTo || null, page: 1 },
                      { mode: 'replace', defaults: REPORT_URL_DEFAULTS },
                    );
                  }}
                  className="h-10 w-full rounded-[6px] bg-[var(--surface-2,#111915)] border border-[var(--line,rgba(232,245,238,0.12))] hover:border-white/[0.2] focus:border-[var(--brand,#2FD39A)]/70 focus:ring-2 focus:ring-[var(--brand,#2FD39A)]/20 focus:outline-none px-3 text-base sm:text-[13px] text-[var(--text-1,#F2F7F4)] tabular-nums transition-colors [color-scheme:dark]"
                />
              </div>
            </div>

            <div className="sm:col-span-2 lg:col-span-2 flex items-center gap-2">
              {hasCustomFilters ? (
                <Button
                  variant="secondary"
                  size="md"
                  onClick={handleResetFilters}
                  className="w-full h-10"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </Button>
              ) : (
                <div className="h-10 w-full rounded-[6px] bg-[var(--surface-2,#111915)] border border-[var(--line-subtle,rgba(232,245,238,0.07))] px-3 flex items-center justify-center gap-1.5 text-xs text-[var(--text-2,#B6C2BB)]">
                  <Calendar className="h-3.5 w-3.5 text-[var(--credit,#2FD39A)] shrink-0" />
                  <span className="truncate tabular-nums">
                    {analytics.diffDays}d window
                  </span>
                </div>
              )}
            </div>
          </div>
        </Card>

        {isInitialLoading ? (
          <div className="space-y-4 sm:space-y-5">
            <StatStripSkeleton columns={3} />
            <ListRowsSkeleton rows={5} />
          </div>
        ) : reportQuery.isError ? (
          <ErrorState
            title="Unable to load report statement"
            message="We couldn't fetch your financial ledger for this period. Please try again."
            onRetry={() => void reportQuery.refetch()}
            retrying={reportQuery.isRefetching}
          />
        ) : filteredExpensesList.length === 0 ? (
          <div className={cn('space-y-4 sm:space-y-5 transition-opacity duration-150', isUpdatingFilter && 'opacity-65')}>
            <StatStrip
              columns={3}
              items={[
                {
                  label: 'Total Spend',
                  value: formatINR(0),
                  tone: 'default',
                  hint: `${selectedGroupName} · ${analytics.diffDays}d window`,
                },
                {
                  label: 'Group Settlements',
                  value: formatINR(settlementMetrics.confirmedTotal),
                  tone: settlementMetrics.confirmedCount > 0 ? 'emerald' : 'muted',
                  icon: <Handshake className="h-3.5 w-3.5 text-[#34D399]" />,
                  hint: `${settlementMetrics.confirmedCount} confirmed ${settlementMetrics.confirmedCount === 1 ? 'payout' : 'payouts'}`,
                },
                {
                  label: 'Bill Count',
                  value: 0,
                  tone: 'muted',
                  icon: <Receipt className="h-3.5 w-3.5" />,
                  hint: 'No matching entries',
                },
              ]}
            />
            <EmptyState
              icon={FileSpreadsheet}
              title={
                hasCustomFilters
                  ? 'No ledger entries match these filters'
                  : 'No expenses in this period'
              }
              description={
                hasCustomFilters
                  ? 'Try expanding the date window, switching to All categories, or changing the selected group.'
                  : 'Log a personal or shared expense to generate itemized category breakdowns and printable statements.'
              }
              actionLabel={hasCustomFilters ? 'Reset Filters' : 'Add Expense'}
              onAction={hasCustomFilters ? handleResetFilters : undefined}
              actionHref={hasCustomFilters ? undefined : routes.expenseNew}
              secondaryLabel={hasCustomFilters ? 'View All Time' : undefined}
              onSecondaryAction={
                hasCustomFilters ? () => handlePresetChange('allTime') : undefined
              }
            />
          </div>
        ) : (
          <div className={cn('space-y-4 sm:space-y-5 transition-opacity duration-150', isUpdatingFilter && 'opacity-65')}>
            {/* 3-Column StatStrip */}
            <StatStrip
              columns={3}
              items={[
                {
                  label: 'Total Spend',
                  value: formatINR(summary.totalAmount),
                  tone: 'rose',
                  hint: `${formatINR(analytics.dailyBurnRate)}/day · ${analytics.diffDays}d window`,
                },
                {
                  label: 'Group Settlements',
                  value: formatINR(settlementMetrics.confirmedTotal),
                  tone: settlementMetrics.confirmedCount > 0 ? 'emerald' : 'default',
                  highlight: settlementMetrics.confirmedCount > 0,
                  icon: <Handshake className="h-3.5 w-3.5 text-[#34D399]" />,
                  hint: `${settlementMetrics.confirmedCount} confirmed ${settlementMetrics.confirmedCount === 1 ? 'payout' : 'payouts'}`,
                },
                {
                  label: 'Bill Count',
                  value: summary.totalExpenses,
                  tone: 'indigo',
                  icon: <Receipt className="h-3.5 w-3.5 text-[#818CF8]" />,
                  hint: `Avg ${formatINR(summary.averagePerExpense)} per bill`,
                },
              ]}
            />

            {/* Category Distribution Breakdown */}
            {categoryEntries.length > 0 ? (
              <Card>
                <CardHeader className="pb-3 flex-row items-center justify-between gap-2 space-y-0">
                  <div>
                    <CardTitle>Category Distribution</CardTitle>
                    <CardDescription className="mt-0.5">
                      Spend across {categoryEntries.length} active{' '}
                      {categoryEntries.length === 1 ? 'category' : 'categories'}
                    </CardDescription>
                  </div>
                  {categoryEntries[0] ? (
                    <Badge variant="emerald" className="tabular-nums">
                      Top: {categoryEntries[0].label} ({categoryEntries[0].pct.toFixed(0)}%)
                    </Badge>
                  ) : null}
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {categoryEntries.map((entry) => {
                      const pct = Number.isFinite(entry.pct) ? entry.pct : 0;
                      const barWidth = Math.min(100, Math.max(pct > 0 ? 2 : 0, pct));
                      return (
                        <div
                          key={entry.category}
                          className="rounded-xl bg-[#141418] border border-white/[0.08] p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/[0.10] bg-white/[0.04]"
                                style={{ color: entry.color }}
                              >
                                <CategoryIcon category={entry.category} size={14} />
                              </span>
                              <span className="text-xs font-semibold text-[#F5F5F7] truncate">
                                {entry.label}
                              </span>
                            </div>
                            <span className="text-xs font-bold text-[#F5F5F7] tabular-nums shrink-0">
                              {formatINR(entry.amount)}
                            </span>
                          </div>

                          <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${barWidth}%`,
                                backgroundColor: entry.color,
                              }}
                            />
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-[#71717A] tabular-nums">
                            <span>{entry.pct.toFixed(1)}% of total</span>
                            <span>
                              {(() => {
                                const cnt = filteredExpensesList.filter(
                                  (e) =>
                                    (e.category || 'GENERAL').toUpperCase() ===
                                    entry.category,
                                ).length;
                                return `${cnt} ${cnt === 1 ? 'bill' : 'bills'}`;
                              })()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ) : null}

            {/* Ledger Section: Desktop Table + Mobile Spending-Style ListRows */}
            <Card className="overflow-hidden">
              <CardHeader className="pb-3 flex-row items-center justify-between gap-2 space-y-0">
                <div>
                  <CardTitle>Expense Ledger</CardTitle>
                  <CardDescription className="mt-0.5">
                    Showing {paginatedExpenses.length} of {filteredExpensesList.length} matching{' '}
                    {filteredExpensesList.length === 1 ? 'entry' : 'entries'}
                  </CardDescription>
                </div>
                <Badge variant="secondary" className="tabular-nums">
                  {selectedGroupName}
                </Badge>
              </CardHeader>

              {/* Mobile Spending-Style ListRow Cards */}
              <div className="md:hidden print:hidden divide-y divide-white/[0.07] border-t border-white/[0.07]">
                {paginatedExpenses.map((exp, idx) => {
                  const userShare = Number(exp.userShare ?? exp.amount ?? 0);
                  const totalBill = Number(exp.totalBill ?? exp.amount ?? 0);
                  const isSplitExpense =
                    Boolean(
                      exp.isSplit ||
                        (exp.shares && exp.shares.length > 1) ||
                        (exp.group && exp.group !== 'Personal'),
                    ) && totalBill > userShare;
                  const displayAmount =
                    exp.userShare !== undefined && Number(exp.userShare) > 0
                      ? Number(exp.userShare)
                      : Number(exp.amount || 0);
                  const cat = (exp.category || 'GENERAL').toUpperCase();

                  return (
                    <ListRow
                      key={exp.id || idx}
                      href={exp.id ? routes.expenseDetail(exp.id) : undefined}
                      leading={
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] border border-white/[0.09] text-[#A1A1AA]">
                          <CategoryIcon category={cat} size={16} />
                        </div>
                      }
                      title={exp.description || 'Expense'}
                      badges={
                        isSplitExpense ? (
                          <Badge variant="emerald">Split</Badge>
                        ) : undefined
                      }
                      subtitle={`${formatShortDate(exp.date)} · ${exp.group || 'Personal'} · ${
                        exp.isPaidByMe ? 'You paid' : shortName(exp.paidBy) || 'Member'
                      }`}
                      amount={`−${formatINR(displayAmount)}`}
                      amountTone="rose"
                      meta={
                        isSplitExpense
                          ? `Bill ${formatINR(totalBill)}`
                          : formatCategoryLabel(cat)
                      }
                    />
                  );
                })}
              </div>

              {/* Desktop & Print Table */}
              <div className="hidden md:block print:block overflow-x-auto border-t border-white/[0.07]">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#141418]/80 border-b border-white/[0.08] text-xs font-semibold text-[#B6C2BB]">
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Scope</th>
                      <th className="py-3 px-4">Paid by</th>
                      <th className="py-3 px-4 text-right">Outflow share</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06] text-[13px]">
                    {paginatedExpenses.map((exp, idx) => {
                      const userShare = Number(exp.userShare ?? exp.amount ?? 0);
                      const totalBill = Number(exp.totalBill ?? exp.amount ?? 0);
                      const isSplitExpense =
                        Boolean(
                          exp.isSplit ||
                            (exp.shares && exp.shares.length > 1) ||
                            (exp.group && exp.group !== 'Personal'),
                        ) && totalBill > userShare;
                      const displayAmount =
                        exp.userShare !== undefined && Number(exp.userShare) > 0
                          ? Number(exp.userShare)
                          : Number(exp.amount || 0);
                      const cat = (exp.category || 'GENERAL').toUpperCase();

                      return (
                        <tr
                          key={exp.id || idx}
                          onClick={() => exp.id && router.push(routes.expenseDetail(exp.id))}
                          className={cn(
                            'transition-colors',
                            exp.id && 'cursor-pointer hover:bg-white/[0.035]',
                          )}
                        >
                          <td className="py-3 px-4 text-xs text-[#A1A1AA] tabular-nums whitespace-nowrap">
                            {formatShortDate(exp.date)}
                          </td>
                          <td className="py-3 px-4 font-medium text-[#F5F5F7]">
                            <div className="flex items-center gap-2">
                              <span className="truncate max-w-[260px]">
                                {exp.description || 'Expense'}
                              </span>
                              {isSplitExpense ? (
                                <Badge variant="emerald">Split</Badge>
                              ) : null}
                              {exp.id ? (
                                <Link
                                  href={routes.expenseDetail(exp.id)}
                                  onClick={(e) => e.stopPropagation()}
                                  aria-label={`Open ${exp.description}`}
                                  className="text-[#52525B] hover:text-[#34D399] print:hidden"
                                >
                                  <ExternalLink className="h-3.5 w-3.5" />
                                </Link>
                              ) : null}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1.5 rounded-md bg-[#141418] border border-white/[0.09] px-2 py-0.5 text-[11px] font-medium text-[#E4E4E7] print:bg-slate-100 print:border-slate-300 print:text-slate-900">
                              <CategoryIcon category={cat} size={12} className="text-[#A1A1AA]" />
                              <span>{formatCategoryLabel(cat)}</span>
                            </span>
                          </td>
                          <td className="py-3 px-4 text-xs text-[#A1A1AA] whitespace-nowrap">
                            {exp.group || 'Personal'}
                          </td>
                          <td className="py-3 px-4 text-xs text-[#E4E4E7] whitespace-nowrap">
                            {exp.isPaidByMe ? 'You' : shortName(exp.paidBy) || 'Member'}
                          </td>
                          <td className="py-3 px-4 text-right tabular-nums whitespace-nowrap">
                            <div className="font-semibold text-[#FB7185]">
                              −{formatINR(displayAmount)}
                            </div>
                            {isSplitExpense ? (
                              <div className="text-[11px] text-[#71717A]">
                                Total {formatINR(totalBill)}
                              </div>
                            ) : null}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination Bar */}
              <div className="no-print print:hidden flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-white/[0.08] bg-[#0A0A0D]">
                <div className="flex items-center gap-2.5 text-xs text-[#A1A1AA]">
                  <span>Rows:</span>
                  <select
                    aria-label="Rows per page"
                    value={String(rowsPerPage)}
                    onChange={(e) => {
                      const v = e.target.value === 'all' ? 'all' : Number(e.target.value);
                      setRowsPerPage(v);
                      setReportPage(1);
                      persistReportFilters({ rows: v });
                      updateUrlParams(
                        { rows: String(v), page: 1 },
                        { mode: 'replace', defaults: REPORT_URL_DEFAULTS },
                      );
                    }}
                    className="h-8 rounded-lg bg-[#141418] border border-white/[0.10] px-2 text-xs text-[#F5F5F7] focus:outline-none focus:border-[#10B981]/60"
                  >
                    <option value="25">25</option>
                    <option value="50">50</option>
                    <option value="100">100</option>
                    <option value="all">All ({filteredExpensesList.length})</option>
                  </select>
                  <span className="tabular-nums text-[#71717A]">
                    {rowsPerPage === 'all'
                      ? `1–${filteredExpensesList.length}`
                      : `${(safePage - 1) * rowsPerPage + 1}–${Math.min(
                          safePage * rowsPerPage,
                          filteredExpensesList.length,
                        )}`}{' '}
                    of {filteredExpensesList.length}
                  </span>
                </div>

                {rowsPerPage !== 'all' && totalPages > 1 ? (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="secondary"
                      size="xs"
                      disabled={safePage <= 1}
                      onClick={() => {
                        const nextPage = Math.max(1, safePage - 1);
                        setReportPage(nextPage);
                        updateUrlParams(
                          { page: nextPage },
                          { mode: 'replace', defaults: REPORT_URL_DEFAULTS },
                        );
                      }}
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      <span>Prev</span>
                    </Button>
                    <span className="text-xs font-medium text-[#A1A1AA] tabular-nums px-1">
                      {safePage} / {totalPages}
                    </span>
                    <Button
                      variant="secondary"
                      size="xs"
                      disabled={safePage >= totalPages}
                      onClick={() => {
                        const nextPage = Math.min(totalPages, safePage + 1);
                        setReportPage(nextPage);
                        updateUrlParams(
                          { page: nextPage },
                          { mode: 'replace', defaults: REPORT_URL_DEFAULTS },
                        );
                      }}
                    >
                      <span>Next</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : null}
              </div>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

export default function ReportsPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <div className="space-y-4 sm:space-y-5">
            <PageHeaderSkeleton />
            <StatStripSkeleton columns={3} />
            <ListRowsSkeleton rows={5} />
          </div>
        </AppLayout>
      }
    >
      <ReportsContent />
    </Suspense>
  );
}
