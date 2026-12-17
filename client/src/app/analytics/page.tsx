'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ChartData, ChartOptions } from 'chart.js';
import OwinoChart, {
  buildObsidianCartesianOptions,
  createVerticalAreaGradient,
} from '@/components/charts/OwinoChart';
import {
  Activity,
  ArrowRightLeft,
  CalendarDays,
  Download,
  FileText,
  Lightbulb,
  PieChart as PieChartIcon,
  Receipt,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { StatStrip } from '@/components/ui/StatStrip';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  PageHeaderSkeleton,
  StatStripSkeleton,
  ChartPanelSkeleton,
  Skeleton,
} from '@/components/ui/Skeletons';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import CategoryIcon from '@/components/common/CategoryIcon';
import { showToast } from '@/components/feedback/Toast';
import { useAuth } from '@/providers/AuthProvider';
import api, { exportApi, groupApi } from '@/lib/api';
import { useDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import {
  buildCsvDocument,
  extractBlobErrorMessage,
  saveBlobFromResponse,
  triggerBlobDownload,
} from '@/lib/exportLedger';
import { loadPageFilters, readUrlEnumParam, savePageFilters, updateUrlParams } from '@/lib/useUrlState';
import { cn, formatINR, sortGroups } from '@/lib/utils';

type Timeframe = '7D' | '30D' | '90D' | '1Y' | 'ALL';
type ViewMode = 'share' | 'total';

interface DailyTrendPoint {
  date: string;
  amount: number;
  cumulative: number;
}

interface CategoryBreakdownItem {
  category: string;
  amount: number;
  count: number;
  percentage: number;
  average?: number;
}

interface CashflowPoint {
  month: string;
  paidOut: number;
  reimbursed: number;
  net: number;
}

interface DayOfWeekPoint {
  day: string;
  shortDay: string;
  date: string;
  fullLabel: string;
  amount: number;
  isToday: boolean;
}

interface InsightItem {
  id: string;
  type: string;
  title: string;
  description: string;
  impact: string;
}

interface AnalyticsPayload {
  total30Days?: number;
  totalSpend?: number;
  timeframe?: string;
  daysCount?: number;
  viewType?: string;
  dailyTrends?: DailyTrendPoint[];
  categoryBreakdown?: CategoryBreakdownItem[];
  cashflow?: CashflowPoint[];
  dayOfWeekData?: DayOfWeekPoint[];
  insights?: InsightItem[];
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

const TIMEFRAME_OPTIONS = [
  { value: '7D', label: '7D' },
  { value: '30D', label: '30D' },
  { value: '90D', label: '90D' },
  { value: '1Y', label: '1Y' },
  { value: 'ALL', label: 'ALL' },
] as const;

const VIEW_MODE_OPTIONS = [
  { value: 'share', label: 'My Share', icon: <Wallet className="h-3.5 w-3.5" /> },
  { value: 'total', label: 'Total Volume', shortLabel: 'Total', icon: <Users className="h-3.5 w-3.5" /> },
] as const;

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All Categories' },
  { value: 'FOOD', label: 'Food & Dining' },
  { value: 'GROCERIES', label: 'Groceries' },
  { value: 'TRANSPORT', label: 'Transport' },
  { value: 'ENTERTAINMENT', label: 'Entertainment' },
  { value: 'SHOPPING', label: 'Shopping' },
  { value: 'UTILITIES', label: 'Utilities' },
  { value: 'RENT', label: 'Rent & Housing' },
  { value: 'TRAVEL', label: 'Travel & Trips' },
  { value: 'HEALTH', label: 'Healthcare' },
  { value: 'EDUCATION', label: 'Education' },
  { value: 'SUBSCRIPTIONS', label: 'Subscriptions' },
  { value: 'GENERAL', label: 'General' },
  { value: 'OTHER', label: 'Other' },
] as const;

// Multi-color Data Palette (--chart-1..6)
const CHART_PALETTE = [
  '#10B981', // chart-1: Emerald
  '#818CF8', // chart-3: Indigo
  '#FBBF24', // chart-6: Amber
  '#FB7185', // rose
  '#38BDF8', // chart-7: Cyan
  '#A78BFA', // chart-8: Violet
] as const;

function formatCategoryLabel(category?: string | null): string {
  const norm = (category || 'GENERAL').toUpperCase();
  const found = CATEGORY_OPTIONS.find((c) => c.value === norm);
  if (found) return found.label;
  return norm.charAt(0) + norm.slice(1).toLowerCase();
}

function getTimeframeDays(tf: Timeframe): number {
  switch (tf) {
    case '7D':
      return 7;
    case '90D':
      return 90;
    case '1Y':
      return 365;
    case 'ALL':
      return 1095;
    default:
      return 30;
  }
}

const TIMEFRAME_VALUES: readonly Timeframe[] = ['7D', '30D', '90D', '1Y', 'ALL'];
const VIEW_MODE_VALUES: readonly ViewMode[] = ['share', 'total'];
const ANALYTICS_CATEGORY_VALUES = CATEGORY_OPTIONS.map((c) => c.value);
const ANALYTICS_URL_DEFAULTS = {
  range: '30D',
  view: 'share',
  group: 'all',
  category: 'all',
};

function readAnalyticsUrlState(params: { get: (key: string) => string | null }) {
  return {
    timeframe: readUrlEnumParam(params, 'range', TIMEFRAME_VALUES, '30D'),
    viewType: readUrlEnumParam(params, 'view', VIEW_MODE_VALUES, 'share'),
    groupId: params.get('group') || 'all',
    category: readUrlEnumParam(params, 'category', ANALYTICS_CATEGORY_VALUES, 'all'),
  };
}

function hasExplicitAnalyticsParams(params: { get: (key: string) => string | null }): boolean {
  return Boolean(
    params.get('range') ||
      params.get('view') ||
      params.get('group') ||
      params.get('category'),
  );
}

interface SavedAnalyticsFilters {
  timeframe?: Timeframe;
  viewType?: ViewMode;
  groupId?: string;
  category?: string;
}

function AnalyticsContent() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const userKey = profile?.id ?? user?.id ?? null;

  const initialUrl = readAnalyticsUrlState(searchParams);
  const [mounted, setMounted] = useState(false);
  const [timeframe, setTimeframe] = useState<Timeframe>(initialUrl.timeframe);
  const [groupId, setGroupId] = useState<string>(initialUrl.groupId);
  const [category, setCategory] = useState<string>(initialUrl.category);
  const [viewType, setViewType] = useState<ViewMode>(initialUrl.viewType);
  const [exporting, setExporting] = useState<{ pdf: boolean; csv: boolean }>({
    pdf: false,
    csv: false,
  });
  const exportingRef = useRef({ pdf: false, csv: false });

  const restoredFiltersForRef = useRef<string | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const applyUrlState = useCallback((params: { get: (key: string) => string | null }) => {
    if (!hasExplicitAnalyticsParams(params)) return;
    const next = readAnalyticsUrlState(params);
    setTimeframe(next.timeframe);
    setViewType(next.viewType);
    setGroupId(next.groupId);
    setCategory(next.category);
  }, []);

  useEffect(() => {
    applyUrlState(searchParams);
  }, [searchParams, applyUrlState]);

  useEffect(() => {
    const onPopState = () => {
      const next = readAnalyticsUrlState(new URLSearchParams(window.location.search));
      setTimeframe(next.timeframe);
      setViewType(next.viewType);
      setGroupId(next.groupId);
      setCategory(next.category);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!userKey || restoredFiltersForRef.current === userKey) return;
    restoredFiltersForRef.current = userKey;
    if (hasExplicitAnalyticsParams(searchParams)) return;
    const saved = loadPageFilters<SavedAnalyticsFilters>('analytics', userKey);
    if (!saved) return;
    if (saved.timeframe && TIMEFRAME_VALUES.includes(saved.timeframe)) {
      setTimeframe(saved.timeframe);
    }
    if (saved.viewType && VIEW_MODE_VALUES.includes(saved.viewType)) {
      setViewType(saved.viewType);
    }
    if (typeof saved.groupId === 'string' && saved.groupId) {
      setGroupId(saved.groupId);
    }
    if (
      typeof saved.category === 'string' &&
      (ANALYTICS_CATEGORY_VALUES as readonly string[]).includes(saved.category)
    ) {
      setCategory(saved.category);
    }
  }, [userKey, searchParams]);

  const persistAnalyticsFilters = useCallback(
    (patch: Partial<SavedAnalyticsFilters>) => {
      if (!userKey) return;
      savePageFilters('analytics', userKey, {
        timeframe: patch.timeframe ?? timeframe,
        viewType: patch.viewType ?? viewType,
        groupId: patch.groupId ?? groupId,
        category: patch.category ?? category,
      });
    },
    [userKey, timeframe, viewType, groupId, category],
  );

  const groupsQuery = useQuery<GroupOption[]>({
    queryKey: ['analytics', 'groups', userKey],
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

  const analyticsQuery = useQuery<AnalyticsPayload>({
    queryKey: ['analytics', 'metrics', userKey, timeframe, groupId, category, viewType],
    enabled: Boolean(userKey),
    staleTime: 30_000,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await api.get('/dashboard/analytics', {
        params: { timeframe, groupId, category, viewType },
      });
      return (res.data?.data ?? {}) as AnalyticsPayload;
    },
  });

  useDataRefresh(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    }, [queryClient]),
  );

  const raw = analyticsQuery.data;

  const normalized = useMemo(() => {
    const daysCount = Number(raw?.daysCount) || getTimeframeDays(timeframe);
    const totalSpend = Number(raw?.totalSpend ?? raw?.total30Days ?? 0) || 0;
    const dailyAverage =
      daysCount > 0 && totalSpend > 0 ? Math.round(totalSpend / daysCount) : 0;

    const dailyTrends: DailyTrendPoint[] = Array.isArray(raw?.dailyTrends)
      ? raw.dailyTrends.map((d) => ({
          date: String(d.date ?? ''),
          amount: Number(d.amount ?? 0) || 0,
          cumulative: Number(d.cumulative ?? 0) || 0,
        }))
      : [];

    const categories: Array<CategoryBreakdownItem & { color: string; label: string }> = (
      Array.isArray(raw?.categoryBreakdown) ? raw.categoryBreakdown : []
    )
      .map((c) => ({
        category: String(c.category || 'GENERAL').toUpperCase(),
        label: formatCategoryLabel(c.category),
        amount: Number(c.amount ?? 0) || 0,
        count: Number(c.count ?? 0) || 0,
        percentage: Number(c.percentage ?? 0) || 0,
        average: Number(c.average ?? 0) || 0,
      }))
      .sort((a, b) => b.amount - a.amount)
      .map((c, idx) => ({
        ...c,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      }));

    const cashflow: CashflowPoint[] = Array.isArray(raw?.cashflow)
      ? raw.cashflow.map((pt) => ({
          month: String(pt.month ?? ''),
          paidOut: Number(pt.paidOut ?? 0) || 0,
          reimbursed: Number(pt.reimbursed ?? 0) || 0,
          net: Number(pt.net ?? 0) || 0,
        }))
      : [];

    const totalPaidOut = cashflow.reduce((s, c) => s + c.paidOut, 0);
    const totalReimbursed = cashflow.reduce((s, c) => s + c.reimbursed, 0);
    const reimbursedRate =
      totalPaidOut > 0
        ? Math.min(100, Math.round((totalReimbursed / totalPaidOut) * 100))
        : null;

    const dayOfWeekData: DayOfWeekPoint[] = Array.isArray(raw?.dayOfWeekData)
      ? raw.dayOfWeekData.map((d) => ({
          day: String(d.day ?? ''),
          shortDay: String(d.shortDay ?? d.day ?? ''),
          date: String(d.date ?? ''),
          fullLabel: String(d.fullLabel ?? d.day ?? ''),
          amount: Number(d.amount ?? 0) || 0,
          isToday: Boolean(d.isToday),
        }))
      : [];

    const activeBills = categories.reduce((sum, c) => sum + c.count, 0);
    const insights: InsightItem[] = Array.isArray(raw?.insights) ? raw.insights : [];

    return {
      daysCount,
      totalSpend,
      dailyAverage,
      dailyTrends,
      categories,
      cashflow,
      totalPaidOut,
      totalReimbursed,
      reimbursedRate,
      dayOfWeekData,
      activeBills,
      insights,
    };
  }, [raw, timeframe]);

  const hasFilters =
    groupId !== 'all' ||
    category !== 'all' ||
    viewType !== 'share' ||
    timeframe !== '30D';

  const handleResetFilters = () => {
    setTimeframe('30D');
    setGroupId('all');
    setCategory('all');
    setViewType('share');
    persistAnalyticsFilters({
      timeframe: '30D',
      groupId: 'all',
      category: 'all',
      viewType: 'share',
    });
    updateUrlParams(
      { range: '30D', group: 'all', category: 'all', view: 'share' },
      { mode: 'push', defaults: ANALYTICS_URL_DEFAULTS },
    );
  };

  const handleExportPdf = async () => {
    if (exportingRef.current.pdf) return;
    exportingRef.current.pdf = true;
    setExporting((prev) => ({ ...prev, pdf: true }));
    try {
      const res = await exportApi.analyticsPdf({
        timeframe,
        viewType,
        ...(groupId !== 'all' ? { groupId } : {}),
        ...(category !== 'all' ? { category } : {}),
      });
      await saveBlobFromResponse(
        res.data,
        `owino_analytics_${timeframe.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.pdf`,
        res.headers?.['content-disposition'],
        'application/pdf',
      );
      showToast('Analytics PDF downloaded.', 'success');
    } catch (err: unknown) {
      const msg = await extractBlobErrorMessage(err, 'Failed to export analytics PDF.');
      showToast(msg, 'error');
    } finally {
      exportingRef.current.pdf = false;
      setExporting((prev) => ({ ...prev, pdf: false }));
    }
  };

  const handleExportCsv = () => {
    if (!raw || exportingRef.current.csv) return;
    exportingRef.current.csv = true;
    setExporting((prev) => ({ ...prev, csv: true }));
    try {
      const headers = ['Section', 'Metric / Label', 'Amount', 'Details'];
      const rows: unknown[][] = [
        ['Summary', `Total ${viewType === 'total' ? 'Volume' : 'My Share'}`, normalized.totalSpend, timeframe],
        ['Summary', 'Daily Average', normalized.dailyAverage, `${normalized.daysCount} days`],
        ['Summary', 'Active Shared Bills', normalized.activeBills, 'count'],
        ...normalized.categories.map((c) => [
          'Category',
          c.label,
          c.amount.toFixed(2),
          `${c.count} bills (${c.percentage}%)`,
        ]),
        ...normalized.dailyTrends.map((d) => [
          'Daily Trend',
          d.date,
          d.amount.toFixed(2),
          `Cumulative ${d.cumulative.toFixed(2)}`,
        ]),
      ];
      const csv = buildCsvDocument(headers, rows);
      triggerBlobDownload(
        csv,
        'text/csv;charset=utf-8;',
        `owino_analytics_${timeframe.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.csv`,
      );
      showToast('Analytics CSV exported.', 'success');
    } catch {
      showToast('Failed to export analytics CSV.', 'error');
    } finally {
      exportingRef.current.csv = false;
      setExporting((prev) => ({ ...prev, csv: false }));
    }
  };

  const groups = groupsQuery.data ?? [];
  const hasTrendValues = normalized.dailyTrends.some((d) => d.cumulative > 0 || d.amount > 0);
  const hasCashflowValues = normalized.cashflow.some((c) => c.paidOut > 0 || c.reimbursed > 0);
  const hasWeeklyValues = normalized.dayOfWeekData.some((d) => d.amount > 0);

  const velocityChartData = useMemo<ChartData<'line'>>(
    () => ({
      labels: normalized.dailyTrends.map((d) => d.date),
      datasets: [
        {
          label: 'Cumulative',
          data: normalized.dailyTrends.map((d) => d.cumulative),
          borderColor: '#10B981',
          borderWidth: 2.25,
          fill: true,
          backgroundColor: createVerticalAreaGradient('#10B981', 0.3, 0.01),
          cubicInterpolationMode: 'monotone',
          tension: 0.32,
          pointRadius: 0,
          pointHoverRadius: 4.5,
          pointHoverBackgroundColor: '#34D399',
          pointHoverBorderColor: '#060608',
          pointHoverBorderWidth: 2,
        },
      ],
    }),
    [normalized.dailyTrends],
  );

  const velocityChartOptions = useMemo<ChartOptions<'line'>>(
    () =>
      buildObsidianCartesianOptions<'line'>({
        plugins: {
          tooltip: {
            callbacks: {
              label(ctx) {
                return ` Cumulative: ${formatINR(Number(ctx.parsed.y ?? 0))}`;
              },
              afterBody(items) {
                const idx = items[0]?.dataIndex ?? 0;
                const daily = normalized.dailyTrends[idx]?.amount ?? 0;
                return daily > 0 ? [`Day spend: ${formatINR(daily)}`] : [];
              },
            },
          },
        },
      }),
    [normalized.dailyTrends],
  );

  const categoryChartData = useMemo<ChartData<'doughnut'>>(
    () => ({
      labels: normalized.categories.map((c) => c.label),
      datasets: [
        {
          data: normalized.categories.map((c) => c.amount),
          backgroundColor: normalized.categories.map((c) => c.color),
          borderColor: '#0D0D10',
          borderWidth: 2,
          spacing: 3,
          hoverOffset: 6,
        },
      ],
    }),
    [normalized.categories],
  );

  const categoryChartOptions = useMemo<ChartOptions<'doughnut'>>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      cutout: '66%',
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(13, 13, 18, 0.96)',
          borderColor: 'rgba(255, 255, 255, 0.14)',
          borderWidth: 1,
          cornerRadius: 10,
          padding: { top: 9, right: 12, bottom: 9, left: 12 },
          titleColor: '#F5F5F7',
          bodyColor: '#D4D4D8',
          usePointStyle: true,
          boxWidth: 8,
          boxHeight: 8,
          callbacks: {
            label(ctx) {
              const item = normalized.categories[ctx.dataIndex];
              const pct = item ? `${item.percentage}%` : '';
              return ` ${ctx.label}: ${formatINR(Number(ctx.parsed ?? 0))}${pct ? ` (${pct})` : ''}`;
            },
          },
        },
      },
    }),
    [normalized.categories],
  );

  const cashflowChartData = useMemo<ChartData<'bar'>>(
    () => ({
      labels: normalized.cashflow.map((c) => c.month),
      datasets: [
        {
          label: 'Paid Out',
          data: normalized.cashflow.map((c) => c.paidOut),
          backgroundColor: '#FB7185',
          borderRadius: 5,
          borderSkipped: false,
          maxBarThickness: 26,
        },
        {
          label: 'Reimbursed',
          data: normalized.cashflow.map((c) => c.reimbursed),
          backgroundColor: '#10B981',
          borderRadius: 5,
          borderSkipped: false,
          maxBarThickness: 26,
        },
      ],
    }),
    [normalized.cashflow],
  );

  const cashflowChartOptions = useMemo<ChartOptions<'bar'>>(
    () => buildObsidianCartesianOptions<'bar'>(),
    [],
  );

  const weeklyChartData = useMemo<ChartData<'bar'>>(
    () => ({
      labels: normalized.dayOfWeekData.map((d) => d.shortDay),
      datasets: [
        {
          label: 'Spend',
          data: normalized.dayOfWeekData.map((d) => d.amount),
          backgroundColor: normalized.dayOfWeekData.map((d) =>
            d.isToday ? '#10B981' : 'rgba(45, 212, 191, 0.42)',
          ),
          hoverBackgroundColor: normalized.dayOfWeekData.map((d) =>
            d.isToday ? '#34D399' : '#2DD4BF',
          ),
          borderColor: normalized.dayOfWeekData.map((d) =>
            d.isToday ? '#34D399' : '#2DD4BF',
          ),
          borderWidth: 1,
          borderRadius: 6,
          borderSkipped: false,
          maxBarThickness: 34,
        },
      ],
    }),
    [normalized.dayOfWeekData],
  );

  const weeklyChartOptions = useMemo<ChartOptions<'bar'>>(
    () =>
      buildObsidianCartesianOptions<'bar'>({
        plugins: {
          tooltip: {
            callbacks: {
              title(items) {
                const idx = items[0]?.dataIndex ?? 0;
                return normalized.dayOfWeekData[idx]?.fullLabel || '';
              },
              label(ctx) {
                return ` Spend: ${formatINR(Number(ctx.parsed.y ?? 0))}`;
              },
            },
          },
        },
      }),
    [normalized.dayOfWeekData],
  );

  const isInitialLoading = analyticsQuery.isLoading && !analyticsQuery.data;
  const isUpdatingFilter = analyticsQuery.isPlaceholderData && analyticsQuery.isFetching;

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="Analytics"
          subtitle="Spending velocity, category composition, and cashflow telemetry"
          actions={
            <>
              <HeaderActionButton
                icon={FileText}
                label={exporting.pdf ? 'Exporting PDF...' : 'Export PDF'}
                variant="secondary"
                hideLabelOnMobile
                loading={exporting.pdf}
                disabled={!raw || analyticsQuery.isLoading}
                onClick={() => void handleExportPdf()}
              />
              <HeaderActionButton
                icon={Download}
                label={exporting.csv ? 'Exporting CSV...' : 'Export CSV'}
                variant="primary"
                hideLabelOnMobile
                loading={exporting.csv}
                disabled={!raw || analyticsQuery.isLoading}
                onClick={handleExportCsv}
              />
            </>
          }
        />

        {/* Filter Bar (timeframe moved into toolbar row to avoid header tooltip overlap) */}
        <Card className="p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--line-subtle,rgba(232,245,238,0.07))]">
            <SegmentedControl
              options={VIEW_MODE_OPTIONS}
              value={viewType}
              onChange={(v) => {
                const next = v as ViewMode;
                setViewType(next);
                persistAnalyticsFilters({ viewType: next });
                updateUrlParams(
                  { view: next },
                  { mode: 'push', defaults: ANALYTICS_URL_DEFAULTS },
                );
              }}
              size="sm"
              fullWidthOnMobile
              aria-label="Analytics volume mode"
            />
            <SegmentedControl
              options={TIMEFRAME_OPTIONS}
              value={timeframe}
              onChange={(v) => {
                const next = v as Timeframe;
                setTimeframe(next);
                persistAnalyticsFilters({ timeframe: next });
                updateUrlParams(
                  { range: next },
                  { mode: 'push', defaults: ANALYTICS_URL_DEFAULTS },
                );
              }}
              size="sm"
              aria-label="Analytics timeframe"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-2.5 flex-1">
              <select
                aria-label="Filter by group"
                value={groupId}
                onChange={(e) => {
                  const next = e.target.value;
                  setGroupId(next);
                  persistAnalyticsFilters({ groupId: next });
                  updateUrlParams(
                    { group: next },
                    { mode: 'push', defaults: ANALYTICS_URL_DEFAULTS },
                  );
                }}
                className="h-9 rounded-xl bg-[#141418] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none px-3 text-xs text-[#F5F5F7] sm:min-w-[160px]"
              >
                <option value="all">All Groups</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => {
                  const next = e.target.value;
                  setCategory(next);
                  persistAnalyticsFilters({ category: next });
                  updateUrlParams(
                    { category: next },
                    { mode: 'push', defaults: ANALYTICS_URL_DEFAULTS },
                  );
                }}
                className="h-9 rounded-xl bg-[#141418] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none px-3 text-xs text-[#F5F5F7] sm:min-w-[160px]"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>

              {hasFilters ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleResetFilters}
                  className="text-[#A1A1AA] hover:text-[#FB7185]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </Button>
              ) : null}
            </div>
          </div>
        </Card>

        {isInitialLoading ? (
          <div className="space-y-4 sm:space-y-5">
            <StatStripSkeleton columns={4} />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
              <div className="lg:col-span-8">
                <ChartPanelSkeleton heightClass="h-72" />
              </div>
              <div className="lg:col-span-4">
                <ChartPanelSkeleton heightClass="h-72" />
              </div>
            </div>
          </div>
        ) : analyticsQuery.isError ? (
          <ErrorState
            title="Unable to load analytics"
            message="We couldn't compute your spending trends and category breakdown right now."
            onRetry={() => void analyticsQuery.refetch()}
            retrying={analyticsQuery.isRefetching}
          />
        ) : (
          <div className={cn('space-y-4 sm:space-y-5 transition-opacity duration-150', isUpdatingFilter && 'opacity-65')}>
            {/* 4-Metric Telemetry Strip */}
            <StatStrip
              columns={4}
              items={[
                {
                  label: `${timeframe} ${viewType === 'total' ? 'Volume' : 'My Share'}`,
                  value: formatINR(normalized.totalSpend),
                  tone: 'emerald',
                  highlight: true,
                  icon: <Wallet className="h-3.5 w-3.5 text-[#34D399]" />,
                  hint: viewType === 'total' ? 'Gross group volume' : 'Your personal share',
                },
                {
                  label: 'Daily Average',
                  value: formatINR(normalized.dailyAverage),
                  tone: 'default',
                  icon: <TrendingUp className="h-3.5 w-3.5" />,
                  hint: `~${formatINR(normalized.dailyAverage * 30)}/mo pace`,
                },
                {
                  label: 'Reimbursed Rate',
                  value:
                    normalized.reimbursedRate !== null
                      ? `${normalized.reimbursedRate}%`
                      : '—',
                  tone: 'indigo',
                  icon: <ArrowRightLeft className="h-3.5 w-3.5 text-[#818CF8]" />,
                  hint:
                    normalized.totalPaidOut > 0
                      ? `${formatINR(normalized.totalReimbursed)} of ${formatINR(normalized.totalPaidOut)}`
                      : 'No 6-mo advances',
                },
                {
                  label: 'Active Bills',
                  value: normalized.activeBills,
                  tone: 'amber',
                  icon: <Receipt className="h-3.5 w-3.5 text-[#FBBF24]" />,
                  hint: `${normalized.categories.length} active ${normalized.categories.length === 1 ? 'category' : 'categories'}`,
                },
              ]}
            />

            {/* Charts Row 1: Velocity Area & Category Donut */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
              <Card className="lg:col-span-8 flex flex-col">
                <CardHeader className="pb-3 flex-row items-center justify-between gap-2 space-y-0">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-[#10B981]" />
                      <span>Daily Spending Velocity</span>
                    </CardTitle>
                    <CardDescription className="mt-0.5">
                      Cumulative spend curve ({viewType === 'total' ? 'gross total' : 'your share'}) · {timeframe}
                    </CardDescription>
                  </div>
                  <Badge variant="emerald">Live</Badge>
                </CardHeader>
                <CardContent className="flex-1">
                  {!hasTrendValues ? (
                    <EmptyState
                      compact
                      icon={TrendingUp}
                      title="No spending activity in this window"
                      description="Adjust the timeframe or log an expense to plot your cumulative velocity curve."
                      actionLabel={hasFilters ? 'Reset Filters' : 'Add Expense'}
                      onAction={hasFilters ? handleResetFilters : undefined}
                      actionHref={hasFilters ? undefined : routes.expenseNew}
                      className="border-white/[0.06] bg-[#141418]/40"
                    />
                  ) : mounted ? (
                    <div className="h-[280px] w-full">
                      <OwinoChart
                        type="line"
                        data={velocityChartData}
                        options={velocityChartOptions}
                        ariaLabel="Daily cumulative spending velocity"
                      />
                    </div>
                  ) : (
                    <Skeleton className="h-[280px] w-full rounded-xl" />
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-4 flex flex-col">
                <CardHeader className="pb-2 flex-row items-center justify-between gap-2 space-y-0">
                  <div>
                    <CardTitle>Category Breakdown</CardTitle>
                    <CardDescription className="mt-0.5">
                      Top drivers by spend share
                    </CardDescription>
                  </div>
                  <PieChartIcon className="h-4 w-4 text-[#71717A]" />
                </CardHeader>
                <CardContent className="flex-1 flex flex-col justify-between gap-4">
                  {normalized.categories.length === 0 ? (
                    <EmptyState
                      compact
                      tone="neutral"
                      icon={PieChartIcon}
                      title="No category data"
                      description="Categories populate automatically as expenses are recorded."
                      className="border-white/[0.06] bg-[#141418]/40 my-auto"
                    />
                  ) : (
                    <>
                      {mounted ? (
                        <div className="h-[180px] w-full">
                          <OwinoChart
                            type="doughnut"
                            data={categoryChartData}
                            options={categoryChartOptions}
                            ariaLabel="Category spend breakdown"
                          />
                        </div>
                      ) : (
                        <Skeleton className="h-[180px] w-full rounded-xl" />
                      )}

                      <div className="space-y-2.5">
                        {normalized.categories.slice(0, 5).map((cat) => (
                          <div key={cat.category} className="space-y-1">
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="flex items-center gap-2 min-w-0 font-medium text-[#F5F5F7]">
                                <span
                                  className="h-2 w-2 rounded-full shrink-0"
                                  style={{ backgroundColor: cat.color }}
                                />
                                <CategoryIcon
                                  category={cat.category}
                                  size={13}
                                  className="text-[#A1A1AA] shrink-0"
                                />
                                <span className="truncate">{cat.label}</span>
                              </span>
                              <span className="tabular-nums text-[#A1A1AA] shrink-0">
                                <strong className="text-[#F5F5F7] font-semibold">
                                  {cat.percentage}%
                                </strong>{' '}
                                ({formatINR(cat.amount)})
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{
                                  width: `${Math.min(100, Math.max(cat.percentage > 0 ? 2 : 0, cat.percentage))}%`,
                                  backgroundColor: cat.color,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Charts Row 2: Cashflow & Weekly Rhythm */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
              <Card className="lg:col-span-7 flex flex-col">
                <CardHeader className="pb-3 flex-row items-center justify-between gap-2 space-y-0 flex-wrap">
                  <div>
                    <CardTitle>Cashflow: Paid Out vs Reimbursed</CardTitle>
                    <CardDescription className="mt-0.5">
                      6-month gross outlays compared against confirmed settlements received
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#A1A1AA]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#FB7185]" />
                      <span>Paid Out</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                      <span>Reimbursed</span>
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="flex-1">
                  {!hasCashflowValues ? (
                    <EmptyState
                      compact
                      tone="neutral"
                      icon={ArrowRightLeft}
                      title="No 6-month cashflow recorded"
                      description="Paid bills and confirmed settlements will chart your monthly payback ratio here."
                      className="border-white/[0.06] bg-[#141418]/40"
                    />
                  ) : mounted ? (
                    <div className="h-[250px] w-full">
                      <OwinoChart
                        type="bar"
                        data={cashflowChartData}
                        options={cashflowChartOptions}
                        ariaLabel="Six month paid out versus reimbursed cashflow"
                      />
                    </div>
                  ) : (
                    <Skeleton className="h-[250px] w-full rounded-xl" />
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-5 flex flex-col">
                <CardHeader className="pb-3 flex-row items-center justify-between gap-2 space-y-0">
                  <div>
                    <CardTitle>Weekly Spending Rhythm</CardTitle>
                    <CardDescription className="mt-0.5">
                      Rolling 7-day daily intensity (today highlighted in emerald)
                    </CardDescription>
                  </div>
                  <CalendarDays className="h-4 w-4 text-[#71717A]" />
                </CardHeader>
                <CardContent className="flex-1">
                  {!hasWeeklyValues ? (
                    <EmptyState
                      compact
                      tone="neutral"
                      icon={CalendarDays}
                      title="Quiet week so far"
                      description="Expenses logged across the last 7 days will show your weekday vs weekend rhythm."
                      className="border-white/[0.06] bg-[#141418]/40"
                    />
                  ) : mounted ? (
                    <div className="h-[250px] w-full">
                      <OwinoChart
                        type="bar"
                        data={weeklyChartData}
                        options={weeklyChartOptions}
                        ariaLabel="Rolling 7-day weekly spending rhythm"
                      />
                    </div>
                  ) : (
                    <Skeleton className="h-[250px] w-full rounded-xl" />
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Automated Financial Intelligence Cards */}
            {normalized.insights.length > 0 ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#10B981]" />
                  <h2 className="text-sm font-semibold text-[#F5F5F7]">
                    Automated Financial Intelligence
                  </h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  {normalized.insights.map((ins) => {
                    const isHigh = ins.impact === 'HIGH';
                    const isPositive = ins.impact === 'POSITIVE';
                    return (
                      <Card key={ins.id} className="p-4 sm:p-5 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={cn(
                                'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border',
                                isHigh
                                  ? 'bg-[#FB7185]/12 border-[#FB7185]/30 text-[#FB7185]'
                                  : isPositive
                                    ? 'bg-[#10B981]/12 border-[#10B981]/30 text-[#34D399]'
                                    : 'bg-[#FBBF24]/12 border-[#FBBF24]/30 text-[#FBBF24]',
                              )}
                            >
                              <Lightbulb className="h-4 w-4" />
                            </span>
                            <h3 className="text-sm font-semibold text-[#F5F5F7] truncate">
                              {ins.title}
                            </h3>
                          </div>
                          <Badge
                            variant={
                              isHigh ? 'rose' : isPositive ? 'emerald' : 'amber'
                            }
                          >
                            {ins.impact.toLowerCase()}
                          </Badge>
                        </div>
                        <p className="text-xs text-[#A1A1AA] leading-relaxed">
                          {ins.description}
                        </p>
                      </Card>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

export default function AnalyticsPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <div className="space-y-4 sm:space-y-5">
            <PageHeaderSkeleton />
            <StatStripSkeleton columns={4} />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
              <div className="lg:col-span-8">
                <ChartPanelSkeleton heightClass="h-72" />
              </div>
              <div className="lg:col-span-4">
                <ChartPanelSkeleton heightClass="h-72" />
              </div>
            </div>
          </div>
        </AppLayout>
      }
    >
      <AnalyticsContent />
    </Suspense>
  );
}
