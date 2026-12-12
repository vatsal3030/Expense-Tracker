'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Activity,
  ArrowRightLeft,
  CalendarDays,
  Download,
  Lightbulb,
  PieChart as PieChartIcon,
  Receipt,
  RotateCcw,
  Sparkles,
  TrendingUp,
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
import api, { groupApi } from '@/lib/api';
import { useDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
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
  { value: 'share', label: 'My Share' },
  { value: 'total', label: 'Total Volume' },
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

interface ChartTooltipProps {
  active?: boolean;
  label?: string;
  payload?: Array<{
    name?: string;
    value?: number | string;
    color?: string;
    payload?: Record<string, unknown>;
  }>;
  labelKey?: string;
}

function ObsidianChartTooltip({ active, label, payload, labelKey }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  const customHeading =
    labelKey && payload[0]?.payload?.[labelKey]
      ? String(payload[0].payload[labelKey])
      : label || String(payload[0]?.name || '');

  return (
    <div className="rounded-xl bg-[#101014]/95 border border-white/[0.12] px-3.5 py-2.5 shadow-[0_16px_36px_-8px_rgba(0,0,0,0.85)] backdrop-blur-xl text-xs min-w-[152px]">
      {customHeading ? (
        <div className="font-semibold text-[#F5F5F7] mb-1.5">{customHeading}</div>
      ) : null}
      <div className="space-y-1 tabular-nums">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[#A1A1AA]">
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color || '#10B981' }}
              />
              <span>{entry.name || 'Amount'}</span>
            </span>
            <span className="font-semibold text-[#F5F5F7]">
              {formatINR(Number(entry.value || 0))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AnalyticsPage() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const userKey = profile?.id ?? user?.id ?? null;

  const [mounted, setMounted] = useState(false);
  const [timeframe, setTimeframe] = useState<Timeframe>('30D');
  const [groupId, setGroupId] = useState<string>('all');
  const [category, setCategory] = useState<string>('all');
  const [viewType, setViewType] = useState<ViewMode>('share');

  useEffect(() => {
    setMounted(true);
  }, []);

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
  };

  const handleExportCsv = () => {
    if (!raw) return;
    try {
      const lines: string[] = [
        'Section,Metric,Amount,Extra',
        `Summary,Total ${viewType === 'total' ? 'Volume' : 'My Share'},${normalized.totalSpend},${timeframe}`,
        `Summary,Daily Average,${normalized.dailyAverage},${normalized.daysCount} days`,
        `Summary,Active Shared Bills,${normalized.activeBills},count`,
        '',
        'Category,Amount,Count,Share %',
        ...normalized.categories.map(
          (c) => `"${c.label}",${c.amount.toFixed(2)},${c.count},${c.percentage}%`,
        ),
        '',
        'Date,Daily Spend,Cumulative Spend',
        ...normalized.dailyTrends.map(
          (d) => `"${d.date}",${d.amount.toFixed(2)},${d.cumulative.toFixed(2)}`,
        ),
      ];
      const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `owino_analytics_${timeframe.toLowerCase()}_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast('Analytics CSV exported.', 'success');
    } catch {
      showToast('Failed to export analytics CSV.', 'error');
    }
  };

  const groups = groupsQuery.data ?? [];
  const hasTrendValues = normalized.dailyTrends.some((d) => d.cumulative > 0 || d.amount > 0);
  const hasCashflowValues = normalized.cashflow.some((c) => c.paidOut > 0 || c.reimbursed > 0);
  const hasWeeklyValues = normalized.dayOfWeekData.some((d) => d.amount > 0);

  if (analyticsQuery.isLoading && !analyticsQuery.data) {
    return (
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
    );
  }

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="Analytics"
          subtitle="Spending velocity, category composition, and cashflow telemetry"
          controls={
            <SegmentedControl
              options={TIMEFRAME_OPTIONS}
              value={timeframe}
              onChange={(v) => setTimeframe(v as Timeframe)}
              size="sm"
              aria-label="Analytics timeframe"
            />
          }
          actions={
            <HeaderActionButton
              icon={Download}
              label="Export"
              variant="secondary"
              hideLabelOnMobile
              disabled={!raw || analyticsQuery.isLoading}
              onClick={handleExportCsv}
            />
          }
        />

        {/* Filter Bar */}
        <Card className="p-3.5 sm:p-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <SegmentedControl
              options={VIEW_MODE_OPTIONS}
              value={viewType}
              onChange={(v) => setViewType(v as ViewMode)}
              size="sm"
              fullWidthOnMobile
              aria-label="Analytics volume mode"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex items-center gap-2.5">
              <select
                aria-label="Filter by group"
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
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
                onChange={(e) => setCategory(e.target.value)}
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

        {analyticsQuery.isError ? (
          <ErrorState
            title="Unable to load analytics"
            message="We couldn't compute your spending trends and category breakdown right now."
            onRetry={() => void analyticsQuery.refetch()}
            retrying={analyticsQuery.isRefetching}
          />
        ) : (
          <>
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
                  hint: `${normalized.categories.length} active categories`,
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
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={normalized.dailyTrends}
                          margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient id="analyticsEmeraldFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#10B981" stopOpacity={0.32} />
                              <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.06)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="date"
                            tick={{ fill: '#71717A', fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                            interval="preserveStartEnd"
                            minTickGap={24}
                          />
                          <YAxis
                            tick={{ fill: '#71717A', fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(v: number) =>
                              v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`
                            }
                          />
                          <RechartsTooltip content={<ObsidianChartTooltip />} />
                          <Area
                            type="monotone"
                            dataKey="cumulative"
                            name="Cumulative"
                            stroke="#10B981"
                            strokeWidth={2.25}
                            fillOpacity={1}
                            fill="url(#analyticsEmeraldFill)"
                            activeDot={{ r: 4, fill: '#34D399', stroke: '#060608', strokeWidth: 2 }}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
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
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={normalized.categories}
                                dataKey="amount"
                                nameKey="label"
                                cx="50%"
                                cy="50%"
                                innerRadius={50}
                                outerRadius={76}
                                paddingAngle={3}
                                stroke="none"
                              >
                                {normalized.categories.map((entry) => (
                                  <Cell key={entry.category} fill={entry.color} />
                                ))}
                              </Pie>
                              <RechartsTooltip content={<ObsidianChartTooltip />} />
                            </PieChart>
                          </ResponsiveContainer>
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
                                  width: `${Math.max(4, Math.min(100, cat.percentage))}%`,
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
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={normalized.cashflow}
                          margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.06)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="month"
                            tick={{ fill: '#71717A', fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            tick={{ fill: '#71717A', fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(v: number) =>
                              v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`
                            }
                          />
                          <RechartsTooltip content={<ObsidianChartTooltip />} />
                          <Bar
                            dataKey="paidOut"
                            name="Paid Out"
                            fill="#FB7185"
                            radius={[4, 4, 0, 0]}
                          />
                          <Bar
                            dataKey="reimbursed"
                            name="Reimbursed"
                            fill="#10B981"
                            radius={[4, 4, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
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
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={normalized.dayOfWeekData}
                          margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.06)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="shortDay"
                            tick={{ fill: '#71717A', fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            tick={{ fill: '#71717A', fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(v: number) =>
                              v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`
                            }
                          />
                          <RechartsTooltip
                            content={<ObsidianChartTooltip labelKey="fullLabel" />}
                          />
                          <Bar dataKey="amount" name="Spend" radius={[4, 4, 0, 0]}>
                            {normalized.dayOfWeekData.map((entry, idx) => (
                              <Cell
                                key={idx}
                                fill={entry.isToday ? '#10B981' : '#818CF8'}
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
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
          </>
        )}
      </div>
    </AppLayout>
  );
}
