'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  Plus,
  Handshake,
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  PieChart as PieChartIcon,
  Receipt,
  ArrowRight,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { useAuth } from '@/providers/AuthProvider';
import { dashboardApi, expenseApi, settlementApi } from '@/lib/api';
import {
  normalizeDashboardSummary,
  normalizeTrueSpend,
} from '@/lib/normalizers';
import { useDataRefresh } from '@/lib/events';
import { formatINR, formatShortName } from '@/lib/utils';
import { routes } from '@/lib/routes';
import CountUp from '@/components/feedback/CountUp';
import CategoryIcon from '@/components/common/CategoryIcon';
import SmartQuickAddBar from '@/components/expense/SmartQuickAddBar';
import DailyPulseMeter from '@/components/dashboard/DailyPulseMeter';
import LeakFinderCard from '@/components/dashboard/LeakFinderCard';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { StatStrip } from '@/components/ui/StatStrip';
import { ListRow, type AmountTone } from '@/components/ui/ListRow';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  StatStripSkeleton,
  ChartPanelSkeleton,
  ListRowsSkeleton,
  Skeleton,
} from '@/components/ui/Skeletons';

const CATEGORY_COLORS: Record<string, string> = {
  FOOD: '#FB923C',
  GROCERIES: '#10B981',
  TRANSPORT: '#38BDF8',
  TRAVEL: '#2DD4BF',
  RENT: '#818CF8',
  UTILITIES: '#FBBF24',
  ENTERTAINMENT: '#A78BFA',
  SHOPPING: '#F472B6',
  HEALTH: '#FB7185',
  SUBSCRIPTIONS: '#818CF8',
  EDUCATION: '#2DD4BF',
  INSURANCE: '#FBBF24',
  GIFTS: '#F472B6',
  DONATIONS: '#34D399',
  INVESTMENTS: '#10B981',
  SALARY: '#10B981',
  FREELANCE: '#2DD4BF',
  GENERAL: '#A1A1AA',
  OTHER: '#71717A',
};

interface FlowPoint {
  month: string;
  shortMonth: string;
  spending: number;
  settled: number;
  pending: number;
}

interface LedgerItem {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  amountText: string;
  amountTone: AmountTone;
  meta: string;
  href?: string;
  timestamp: number;
  isSettlement?: boolean;
}

function getGreeting(hour: number): string {
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatCompactDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

interface FlowTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: FlowPoint }>;
}

function FlowTooltip({ active, payload }: FlowTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-xl bg-[#101014]/95 border border-white/[0.12] px-3.5 py-2.5 shadow-[0_16px_36px_-8px_rgba(0,0,0,0.85)] backdrop-blur-xl text-xs min-w-[168px]">
      <div className="font-semibold text-[#F5F5F7] mb-1.5">{point.month}</div>
      <div className="space-y-1 tabular-nums">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#A1A1AA]">
            <span className="w-2 h-2 rounded-full bg-[#10B981]" />
            <span>Your Spend</span>
          </span>
          <span className="font-semibold text-[#34D399]">
            {formatINR(point.spending)}
          </span>
        </div>
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-1.5 text-[#A1A1AA]">
            <span className="w-2 h-2 rounded-full bg-[#818CF8]" />
            <span>Settled</span>
          </span>
          <span className="font-semibold text-[#818CF8]">
            {formatINR(point.settled)}
          </span>
        </div>
        {point.pending > 0 ? (
          <div className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-[#A1A1AA]">
              <span className="w-2 h-2 rounded-full bg-[#FBBF24]" />
              <span>Pending</span>
            </span>
            <span className="font-semibold text-[#FBBF24]">
              {formatINR(point.pending)}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const userKey = profile?.id ?? user?.id ?? null;

  const [mounted, setMounted] = useState(false);
  const [greetingPrefix, setGreetingPrefix] = useState('Financial Overview');

  useEffect(() => {
    setMounted(true);
    setGreetingPrefix(getGreeting(new Date().getHours()));
  }, []);

  const firstName = useMemo(() => {
    const rawName =
      profile?.name ||
      (user?.user_metadata?.full_name as string | undefined) ||
      (user?.user_metadata?.name as string | undefined) ||
      '';
    return rawName.trim().split(/\s+/)[0] || '';
  }, [profile?.name, user?.user_metadata]);

  const pageTitle = mounted
    ? firstName
      ? `${greetingPrefix}, ${firstName}`
      : greetingPrefix
    : 'Financial Overview';

  const summaryQuery = useQuery({
    queryKey: ['dashboard', 'summary', userKey],
    enabled: Boolean(userKey),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await dashboardApi.getSummary();
      return res.data?.data ?? null;
    },
  });

  const overviewQuery = useQuery({
    queryKey: ['dashboard', 'overview', userKey],
    enabled: Boolean(userKey),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await dashboardApi.getOverview();
      return res.data?.data ?? null;
    },
  });

  const trendFallbackQuery = useQuery({
    queryKey: ['dashboard', 'spending-trend', userKey],
    enabled: Boolean(userKey) && overviewQuery.isError,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await dashboardApi.getSpendingTrend();
      return (res.data?.data as Array<{ month: string; amount: number }>) ?? [];
    },
  });

  const trueSpendFallbackQuery = useQuery({
    queryKey: ['dashboard', 'true-spend', userKey],
    enabled: Boolean(userKey) && overviewQuery.isError,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await dashboardApi.getTrueSpend();
      return res.data?.data ?? null;
    },
  });

  const recentExpensesQuery = useQuery({
    queryKey: ['dashboard', 'recent-expenses', userKey],
    enabled: Boolean(userKey),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await expenseApi.list({ page: 1, limit: 6, sortBy: 'date_desc' });
      return (res.data?.data as Array<any>) ?? [];
    },
  });

  const settlementsQuery = useQuery({
    queryKey: ['dashboard', 'recent-settlements', userKey],
    enabled: Boolean(userKey),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await settlementApi.list({ page: 1, limit: 50 });
      return (res.data?.data as Array<any>) ?? [];
    },
  });

  useDataRefresh(
    useCallback(
      (detail?: { type?: string; data?: any }) => {
        if (!userKey) return;
        if (detail?.type === 'expense' && detail?.data && String(detail.data.id || '').startsWith('temp_')) {
          queryClient.setQueryData<Array<any>>(
            ['dashboard', 'recent-expenses', userKey],
            (prev = []) => [detail.data, ...prev.slice(0, 5)],
          );
          return;
        }
        void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      },
      [queryClient, userKey],
    ),
  );

  const summary = useMemo(() => {
    const primary = summaryQuery.data;
    const fallback = overviewQuery.data?.summary;
    const base = normalizeDashboardSummary(primary ?? fallback);

    // Only treat MoM change as real when a prior-month spending baseline actually exists
    const overviewLastMonth = overviewQuery.data?.summary?.lastMonthSpending;
    const hasRealBaseline =
      typeof overviewLastMonth === 'number'
        ? overviewLastMonth > 0
        : base.thisMonth.change !== null && base.thisMonth.change !== 0;

    return {
      ...base,
      thisMonth: {
        ...base.thisMonth,
        change: hasRealBaseline ? base.thisMonth.change : null,
      },
    };
  }, [summaryQuery.data, overviewQuery.data]);

  const trueSpend = useMemo(
    () =>
      normalizeTrueSpend(
        overviewQuery.data?.trueSpend ?? trueSpendFallbackQuery.data,
      ),
    [overviewQuery.data?.trueSpend, trueSpendFallbackQuery.data],
  );

  const flowData = useMemo<FlowPoint[]>(() => {
    const rawTrend: Array<{ month: string; amount: number }> =
      overviewQuery.data?.trend ?? trendFallbackQuery.data ?? [];
    const settlements = settlementsQuery.data ?? [];

    const now = new Date();
    const slots = Array.from({ length: 6 }, (_, idx) => {
      const offset = 5 - idx;
      const d = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      return {
        year: d.getFullYear(),
        monthIdx: d.getMonth(),
        label: d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
        shortMonth: d.toLocaleDateString('en-IN', { month: 'short' }),
      };
    });

    const settledBySlot = new Map<string, { settled: number; pending: number }>();
    for (const s of settlements) {
      const rawDate = s.settledAt || s.createdAt;
      if (!rawDate) continue;
      const d = new Date(rawDate);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${d.getMonth()}`;
      const prev = settledBySlot.get(key) ?? { settled: 0, pending: 0 };
      const amt = Number(s.amount || 0);
      if (s.status === 'CONFIRMED') {
        prev.settled += amt;
      } else if (s.status === 'PENDING') {
        prev.pending += amt;
      }
      settledBySlot.set(key, prev);
    }

    return slots.map((slot, idx) => {
      const trendPoint = rawTrend[idx];
      const key = `${slot.year}-${slot.monthIdx}`;
      const settlementTotals = settledBySlot.get(key) ?? { settled: 0, pending: 0 };
      const monthLabel = trendPoint?.month || slot.label;
      return {
        month: monthLabel,
        shortMonth: monthLabel.split(' ')[0] || slot.shortMonth,
        spending: Math.round((Number(trendPoint?.amount || 0)) * 100) / 100,
        settled: Math.round(settlementTotals.settled * 100) / 100,
        pending: Math.round(settlementTotals.pending * 100) / 100,
      };
    });
  }, [overviewQuery.data?.trend, trendFallbackQuery.data, settlementsQuery.data]);

  const flowTotals = useMemo(() => {
    return flowData.reduce(
      (acc, pt) => ({
        spending: acc.spending + pt.spending,
        settled: acc.settled + pt.settled,
        pending: acc.pending + pt.pending,
      }),
      { spending: 0, settled: 0, pending: 0 },
    );
  }, [flowData]);

  const hasFlowValues = flowData.some((pt) => pt.spending > 0 || pt.settled > 0);

  const ledgerItems = useMemo<LedgerItem[]>(() => {
    const items: LedgerItem[] = [];
    const expenses = recentExpensesQuery.data ?? [];
    const settlements = settlementsQuery.data ?? [];

    for (const exp of expenses) {
      const total = Number(exp.amount || 0);
      const isPayer = exp.paidById === userKey;
      const userShareObj = Array.isArray(exp.shares)
        ? exp.shares.find((s: any) => s.userId === userKey)
        : undefined;
      const myShare = userShareObj ? Number(userShareObj.amount || 0) : isPayer ? total : 0;
      const othersShare = Math.max(0, total - myShare);

      let amountText = formatINR(total);
      let amountTone: AmountTone = 'default';
      let meta = 'Personal';

      if (isPayer) {
        if (othersShare > 0.01) {
          amountText = formatINR(total);
          amountTone = 'emerald';
          meta = `+${formatINR(othersShare)} lent`;
        } else {
          amountText = `−${formatINR(total)}`;
          amountTone = 'default';
          meta = exp.group?.name ? 'Your expense' : 'Personal';
        }
      } else if (myShare > 0.01) {
        amountText = `−${formatINR(myShare)}`;
        amountTone = 'rose';
        meta = 'Your share';
      }

      const payerLabel = isPayer
        ? 'You paid'
        : `${formatShortName(exp.paidBy?.name) || 'Friend'} paid`;
      const dateStr = formatCompactDate(exp.date || exp.createdAt);
      const subParts = [exp.group?.name || 'Personal', payerLabel, dateStr].filter(Boolean);

      const idStr = String(exp.id);
      items.push({
        id: `exp-${idStr}`,
        title: exp.description || 'Expense',
        subtitle: subParts.join(' · '),
        category: exp.category || 'GENERAL',
        amountText,
        amountTone,
        meta,
        href: idStr.startsWith('temp_') ? undefined : routes.expenseDetail(idStr),
        timestamp: new Date(exp.date || exp.createdAt || 0).getTime(),
      });
    }

    for (const s of settlements.slice(0, 6)) {
      const isPayee = s.payeeId === userKey;
      const amt = Number(s.amount || 0);
      const counterparty = isPayee
        ? formatShortName(s.payer?.name) || 'Friend'
        : formatShortName(s.payee?.name) || 'Friend';
      const dateStr = formatCompactDate(s.settledAt || s.createdAt);

      items.push({
        id: `settle-${s.id}`,
        title: isPayee ? `Received from ${counterparty}` : `Paid to ${counterparty}`,
        subtitle: [s.group?.name || 'Direct settlement', dateStr].filter(Boolean).join(' · '),
        category: 'GENERAL',
        amountText: isPayee ? `+${formatINR(amt)}` : `−${formatINR(amt)}`,
        amountTone:
          s.status === 'PENDING' ? 'amber' : isPayee ? 'emerald' : 'default',
        meta:
          s.status === 'CONFIRMED'
            ? 'Settled'
            : s.status === 'PENDING'
              ? 'Pending'
              : 'Declined',
        href: routes.settlements,
        timestamp: new Date(s.settledAt || s.createdAt || 0).getTime(),
        isSettlement: true,
      });
    }

    if (items.length > 0) {
      return items
        .sort((a, b) => b.timestamp - a.timestamp)
        .slice(0, 6);
    }

    // Fallback to recentActivities if expenses/settlements lists are empty
    return (summary.recentActivities ?? []).slice(0, 6).map((act: any) => {
      const snap = act?.metadata?.snapshot;
      const amt = snap?.amount !== undefined ? Number(snap.amount) : undefined;
      return {
        id: `act-${act.id}`,
        title: act.user?.name ? `${formatShortName(act.user.name)} ${act.message}` : act.message || 'Activity',
        subtitle: [act.group?.name || 'Ledger', formatCompactDate(act.createdAt)]
          .filter(Boolean)
          .join(' · '),
        category: snap?.category || 'GENERAL',
        amountText: amt !== undefined && !Number.isNaN(amt) ? formatINR(amt) : '—',
        amountTone: 'muted' as AmountTone,
        meta: 'Activity',
        href: routes.activity,
        timestamp: new Date(act.createdAt || 0).getTime(),
      };
    });
  }, [recentExpensesQuery.data, settlementsQuery.data, summary.recentActivities, userKey]);

  const categoryTotal = useMemo(
    () => summary.categoryBreakdown.reduce((acc, c) => acc + Number(c.amount || 0), 0),
    [summary.categoryBreakdown],
  );

  const coreLoading =
    !summaryQuery.data &&
    !overviewQuery.data?.summary &&
    (summaryQuery.isLoading || overviewQuery.isLoading);

  const coreError = summaryQuery.isError && overviewQuery.isError;

  const handleRetryAll = () => {
    void summaryQuery.refetch();
    void overviewQuery.refetch();
    void recentExpensesQuery.refetch();
    void settlementsQuery.refetch();
  };

  const monthChange = summary.thisMonth.change;
  const netBalanceHint = useMemo(() => {
    const statusText =
      summary.totalBalance > 0
        ? 'Net owed to you'
        : summary.totalBalance < 0
          ? 'Net you owe'
          : 'All balances settled';

    if (monthChange === null) return statusText;
    const prefix = monthChange > 0 ? '+' : '';
    return (
      <span className="inline-flex items-center gap-1">
        <span>{statusText}</span>
        <span className="text-[#52525B]">·</span>
        <span className={monthChange <= 0 ? 'text-[#34D399]' : 'text-[#FB7185]'}>
          {prefix}
          {monthChange}% spend MoM
        </span>
      </span>
    );
  }, [summary.totalBalance, monthChange]);

  const subtitleText = useMemo(() => {
    if (coreLoading) return 'Personal equity, shared expenses, and settlements';
    const parts: string[] = [];
    if (trueSpend.hasData) {
      parts.push(`True spend MTD: ${formatINR(trueSpend.trueSpend)}`);
    } else if (summary.thisMonth.total > 0) {
      parts.push(`This month: ${formatINR(summary.thisMonth.total)}`);
    }
    if (summary.groupsCount > 0) {
      parts.push(`${summary.groupsCount} active ${summary.groupsCount === 1 ? 'group' : 'groups'}`);
    }
    return parts.length > 0
      ? parts.join(' · ')
      : 'Personal equity, shared expenses, and settlements';
  }, [coreLoading, trueSpend.hasData, trueSpend.trueSpend, summary.thisMonth.total, summary.groupsCount]);

  if (coreError) {
    return (
      <AppLayout>
        <div className="space-y-5">
          <PageHeader
            title={pageTitle}
            subtitle="Personal equity, shared expenses, and settlements"
            actions={
              <>
                <span data-tour="settle-up-btn">
                  <HeaderActionButton
                    icon={Handshake}
                    label="Settle"
                    href={routes.settlements}
                    variant="secondary"
                    hideLabelOnMobile
                  />
                </span>
                <HeaderActionButton
                  icon={Plus}
                  label="Expense"
                  href={routes.expenseNew}
                  variant="primary"
                  hideLabelOnMobile
                />
              </>
            }
          />
          <ErrorState
            title="Could not load dashboard"
            message="We couldn't reach your financial overview right now. Please retry."
            onRetry={handleRetryAll}
          />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        {/* Top PageHeader */}
        <PageHeader
          title={pageTitle}
          subtitle={subtitleText}
          actions={
            <>
              <span data-tour="settle-up-btn">
                <HeaderActionButton
                  icon={Handshake}
                  label="Settle"
                  href={routes.settlements}
                  variant="secondary"
                  hideLabelOnMobile
                />
              </span>
              <HeaderActionButton
                icon={Plus}
                label="Expense"
                href={routes.expenseNew}
                variant="primary"
                hideLabelOnMobile
              />
            </>
          }
        />

        {/* Fast Natural-Language Quick Add */}
        <SmartQuickAddBar />

        {/* Primary 3-Column StatStrip */}
        <div data-tour="financial-overview">
          {coreLoading ? (
            <StatStripSkeleton columns={3} />
          ) : (
            <StatStrip
              columns={3}
              items={[
                {
                  label: 'Net Balance',
                  value: (
                    <CountUp
                      value={summary.totalBalance}
                      formatter={(v) => formatINR(v, { signed: true })}
                    />
                  ),
                  tone:
                    summary.totalBalance > 0
                      ? 'emerald'
                      : summary.totalBalance < 0
                        ? 'rose'
                        : 'default',
                  highlight: summary.totalBalance >= 0,
                  icon: <Wallet className="h-3.5 w-3.5" />,
                  hint: netBalanceHint,
                },
                {
                  label: "You're Owed",
                  value: <CountUp value={summary.owedToYou} formatter={formatINR} />,
                  tone: 'emerald',
                  icon: <ArrowDownLeft className="h-3.5 w-3.5 text-[#34D399]" />,
                  hint:
                    summary.owedToYou > 0
                      ? 'Pending receivables'
                      : 'Nothing to collect',
                },
                {
                  label: 'You Owe',
                  value: <CountUp value={summary.youOwe} formatter={formatINR} />,
                  tone: 'rose',
                  icon: <ArrowUpRight className="h-3.5 w-3.5 text-[#FB7185]" />,
                  hint:
                    summary.pendingSettlements > 0
                      ? `${summary.pendingSettlements} pending ${
                          summary.pendingSettlements === 1 ? 'settlement' : 'settlements'
                        }`
                      : summary.youOwe > 0
                        ? 'Ready to settle'
                        : 'Zero pending dues',
                },
              ]}
            />
          )}
        </div>

        {/* 2-Column Bento Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-start">
          {/* Left Main Column */}
          <div className="lg:col-span-7 xl:col-span-8 space-y-4 sm:space-y-5">
            {/* Monthly Spending & Settlement Flow Chart */}
            {overviewQuery.isLoading && !overviewQuery.data && !trendFallbackQuery.data ? (
              <ChartPanelSkeleton heightClass="h-64" />
            ) : (
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-[#10B981]" />
                        <span>Monthly Spending &amp; Settlement Flow</span>
                      </CardTitle>
                      <CardDescription className="mt-0.5">
                        {trueSpend.hasData
                          ? `True spend MTD ${formatINR(trueSpend.trueSpend)} · ${formatINR(trueSpend.owedBack)} fronted`
                          : '6-month personal share outflow and confirmed settlements'}
                      </CardDescription>
                    </div>

                    <Link
                      href={routes.analytics}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#34D399] hover:text-[#10B981] transition-colors shrink-0"
                    >
                      <span>Analytics</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  {/* Subtle colorful semantic legend strip */}
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge variant="emerald" className="tabular-nums">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                      <span>Spend · {formatINR(flowTotals.spending, { compact: true })}</span>
                    </Badge>
                    <Badge variant="indigo" className="tabular-nums">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#818CF8]" />
                      <span>Settled · {formatINR(flowTotals.settled, { compact: true })}</span>
                    </Badge>
                    {flowTotals.pending > 0 ? (
                      <Badge variant="amber" className="tabular-nums">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#FBBF24]" />
                        <span>Pending · {formatINR(flowTotals.pending, { compact: true })}</span>
                      </Badge>
                    ) : null}
                    {summary.youOwe > 0 ? (
                      <Badge variant="rose" className="tabular-nums">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#FB7185]" />
                        <span>Due · {formatINR(summary.youOwe, { compact: true })}</span>
                      </Badge>
                    ) : null}
                  </div>
                </CardHeader>

                <CardContent>
                  {!hasFlowValues ? (
                    <EmptyState
                      compact
                      icon={TrendingUp}
                      title="No monthly flow yet"
                      description="Log an expense above or record a settlement to visualize your 6-month trend."
                      actionLabel="Add Expense"
                      actionHref={routes.expenseNew}
                      className="border-white/[0.06] bg-[#141418]/50"
                    />
                  ) : mounted ? (
                    <div className="h-[248px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={flowData}
                          margin={{ top: 8, right: 6, left: -16, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient id="dashSpendFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#10B981" stopOpacity={0.28} />
                              <stop offset="100%" stopColor="#10B981" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="dashSettleFill" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#818CF8" stopOpacity={0.22} />
                              <stop offset="100%" stopColor="#818CF8" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="rgba(255,255,255,0.06)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="shortMonth"
                            tick={{ fill: '#71717A', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            tick={{ fill: '#71717A', fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v: number) =>
                              v >= 1000 ? `₹${(v / 1000).toFixed(0)}k` : `₹${v}`
                            }
                          />
                          <RechartsTooltip content={<FlowTooltip />} />
                          <Area
                            type="monotone"
                            dataKey="spending"
                            name="Your Spend"
                            stroke="#10B981"
                            strokeWidth={2.25}
                            fillOpacity={1}
                            fill="url(#dashSpendFill)"
                            activeDot={{ r: 4, fill: '#34D399', stroke: '#060608', strokeWidth: 2 }}
                          />
                          <Area
                            type="monotone"
                            dataKey="settled"
                            name="Settled Flow"
                            stroke="#818CF8"
                            strokeWidth={2}
                            fillOpacity={1}
                            fill="url(#dashSettleFill)"
                            activeDot={{ r: 4, fill: '#818CF8', stroke: '#060608', strokeWidth: 2 }}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <Skeleton className="h-[248px] w-full rounded-xl" />
                  )}
                </CardContent>
              </Card>
            )}

            {/* Recent Ledger Activity */}
            {recentExpensesQuery.isLoading && ledgerItems.length === 0 ? (
              <ListRowsSkeleton rows={5} />
            ) : (
              <Card className="overflow-hidden">
                <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
                  <div>
                    <CardTitle>Recent Ledger Activity</CardTitle>
                    <CardDescription className="mt-0.5">
                      {summary.thisMonth.count > 0
                        ? `${summary.thisMonth.count} personal shares logged this month`
                        : 'Latest expenses and settlements'}
                    </CardDescription>
                  </div>
                  <Link
                    href={routes.expenses}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#34D399] hover:text-[#10B981] transition-colors shrink-0"
                  >
                    <span>View all</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </CardHeader>

                {ledgerItems.length === 0 ? (
                  <CardContent>
                    <EmptyState
                      compact
                      icon={Receipt}
                      title="No ledger activity yet"
                      description="Use Quick Add above or record a shared expense to get started."
                      actionLabel="Add Expense"
                      actionHref={routes.expenseNew}
                      className="border-white/[0.06] bg-[#141418]/50"
                    />
                  </CardContent>
                ) : (
                  <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                    {ledgerItems.map((item) => {
                      const catColor = CATEGORY_COLORS[item.category] ?? '#A1A1AA';
                      return (
                        <ListRow
                          key={item.id}
                          href={item.href}
                          showDesktopChevron={false}
                          leading={
                            item.isSettlement ? (
                              <div className="h-9 w-9 rounded-xl bg-[#818CF8]/14 border border-[#818CF8]/30 text-[#818CF8] flex items-center justify-center">
                                <Handshake className="h-4 w-4" />
                              </div>
                            ) : (
                              <div
                                className="h-9 w-9 rounded-xl border flex items-center justify-center"
                                style={{
                                  backgroundColor: `${catColor}18`,
                                  borderColor: `${catColor}36`,
                                  color: catColor,
                                }}
                              >
                                <CategoryIcon category={item.category} size={16} />
                              </div>
                            )
                          }
                          title={item.title}
                          subtitle={item.subtitle}
                          amount={item.amountText}
                          amountTone={item.amountTone}
                          meta={item.meta}
                        />
                      );
                    })}
                  </div>
                )}
              </Card>
            )}
          </div>

          {/* Right Side Column */}
          <div className="lg:col-span-5 xl:col-span-4 space-y-4 sm:space-y-5">
            {/* Category Spend Breakdown */}
            <Card>
              <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <PieChartIcon className="h-4 w-4 text-[#818CF8]" />
                    <span>Category Spend</span>
                  </CardTitle>
                  <CardDescription className="mt-0.5">
                    {categoryTotal > 0
                      ? `${formatINR(categoryTotal)} personal share this month`
                      : 'Monthly share by category'}
                  </CardDescription>
                </div>
                <Link
                  href={routes.spending}
                  className="text-xs font-semibold text-[#34D399] hover:text-[#10B981] transition-colors shrink-0"
                >
                  Details
                </Link>
              </CardHeader>

              <CardContent>
                {summaryQuery.isLoading && summary.categoryBreakdown.length === 0 ? (
                  <div className="space-y-3.5">
                    {[1, 2, 3, 4].map((i) => (
                      <div key={i} className="space-y-1.5">
                        <div className="flex justify-between">
                          <Skeleton className="h-3.5 w-24 rounded" />
                          <Skeleton className="h-3.5 w-16 rounded" />
                        </div>
                        <Skeleton className="h-2 w-full rounded-full" />
                      </div>
                    ))}
                  </div>
                ) : summary.categoryBreakdown.length === 0 ? (
                  <EmptyState
                    compact
                    icon={PieChartIcon}
                    title="No category spend this month"
                    description="Expenses logged this month automatically break down by category."
                    className="border-white/[0.06] bg-[#141418]/50"
                  />
                ) : (
                  <div className="space-y-3.5">
                    {summary.categoryBreakdown.slice(0, 5).map((cat) => {
                      const amount = Number(cat.amount || 0);
                      const percentage =
                        categoryTotal > 0 ? Math.round((amount / categoryTotal) * 100) : 0;
                      const color = CATEGORY_COLORS[cat.category] ?? '#10B981';
                      const label =
                        cat.category.charAt(0) + cat.category.slice(1).toLowerCase();

                      return (
                        <div key={cat.category} className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-6 h-6 rounded-lg border flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: `${color}18`,
                                  borderColor: `${color}36`,
                                  color,
                                }}
                              >
                                <CategoryIcon category={cat.category} size={13} />
                              </span>
                              <span className="font-medium text-[#F5F5F7] truncate">
                                {label}
                              </span>
                              <span className="text-[11px] text-[#71717A] tabular-nums">
                                ({cat.count})
                              </span>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 tabular-nums">
                              <span className="font-semibold text-[#F5F5F7]">
                                {formatINR(amount)}
                              </span>
                              <span className="text-[11px] text-[#71717A] w-8 text-right">
                                {percentage}%
                              </span>
                            </div>
                          </div>

                          <div className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${Math.max(4, percentage)}%`,
                                backgroundColor: color,
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Daily Pulse Meter */}
            <DailyPulseMeter
              initialData={overviewQuery.data?.dailyPulse}
              parentLoading={overviewQuery.isLoading && !overviewQuery.data}
            />

            {/* Leak Finder Intelligence */}
            <LeakFinderCard />
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
