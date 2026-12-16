'use client';

import React, { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Flame,
  HeartPulse,
  PauseCircle,
  PlayCircle,
  Plus,
  Settings,
  Share2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/card';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { StatStrip } from '@/components/ui/StatStrip';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { CardGridSkeleton, StatStripSkeleton } from '@/components/ui/Skeletons';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import {
  formatCategoryLabel,
  type SpendingExpense,
} from '@/components/spending/spendingUtils';
import { dashboardApi, expenseApi, financeApi } from '@/lib/api';
import { useDataRefresh } from '@/lib/events';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';

type PulseTone = 'GENTLE' | 'STRAIGHT' | 'ROAST';

interface DailyPulseSafeToSpend {
  hasProfile: boolean;
  monthlyIncome: string;
  dailyAllowance: string;
  spentToday: string;
  remainingToday: string;
  overBudgetBy: string;
  daysRemainingInCycle: number;
  paceStatus: 'AHEAD' | 'ON_TRACK' | 'BEHIND' | 'OVER_BUDGET';
  poolStartOfDay: string;
  cycleDiscretionaryPool: string;
}

interface DailyPulseVerdict {
  effectiveTone: PulseTone;
  headline: string;
  verdictCopy: string;
  isProtectedCategory: boolean;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
}

interface DailyPulseResponse {
  safeToSpend: DailyPulseSafeToSpend;
  verdict: DailyPulseVerdict;
  snapshotTaken: boolean;
}

interface FinanceProfilePayload {
  profile: {
    monthlyIncome: string;
    savingsGoalRate: number;
    budgetCycleDay: number;
    budgetTone: PulseTone;
    tonePausedUntil?: string | null;
    morningBriefTime?: string;
    nightlyVerdictTime?: string;
    pushEnabled?: boolean;
    emailEnabled?: boolean;
  } | null;
  fixedBills: Array<{
    id: string;
    name: string;
    amount: string;
    dueDay: number;
    category: string;
  }>;
}

const TONE_OPTIONS = [
  { value: 'GENTLE', label: 'Gentle', icon: <Sparkles className="h-3.5 w-3.5" /> },
  { value: 'STRAIGHT', label: 'Straight', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
  { value: 'ROAST', label: 'Roast', icon: <Flame className="h-3.5 w-3.5" /> },
] as const;

function buildTonePreview(
  tone: PulseTone,
  stats: {
    dailyAllowance: number;
    spentToday: number;
    remainingToday: number;
    overBudgetBy: number;
  },
): { headline: string; copy: string; icon: React.ElementType; badge: string } {
  const { dailyAllowance, spentToday, remainingToday, overBudgetBy } = stats;

  const meta = {
    GENTLE: { icon: HeartPulse, badge: 'Gentle Tone' },
    STRAIGHT: { icon: ShieldCheck, badge: 'Straight Tone' },
    ROAST: { icon: Flame, badge: 'Roast Tone' },
  }[tone];

  if (dailyAllowance <= 0 && overBudgetBy > 0) {
    if (tone === 'ROAST') {
      return {
        ...meta,
        headline: 'Discretionary Pool Depleted',
        copy: `Cycle pool is over by ${formatINR(overBudgetBy)}. Daily cap is paused at ₹0.`,
      };
    }
    return {
      ...meta,
      headline: tone === 'STRAIGHT' ? 'Budget Depleted' : 'Budget Paused',
      copy: `You are ${formatINR(overBudgetBy)} over your monthly discretionary target. Daily allowance is clamped at ₹0.`,
    };
  }

  if (spentToday > dailyAllowance && dailyAllowance > 0) {
    const overrun = spentToday - dailyAllowance;
    if (tone === 'ROAST') {
      return {
        ...meta,
        headline: 'Overspend Alert',
        copy: `Spent ${formatINR(spentToday)} against ${formatINR(dailyAllowance)} today (+${formatINR(overrun)}). Tomorrow's cap adjusts down.`,
      };
    }
    return {
      ...meta,
      headline: tone === 'STRAIGHT' ? 'Over Daily Allowance' : 'Slight Overrun',
      copy: `Today's spend exceeded your ${formatINR(dailyAllowance)} cap by ${formatINR(overrun)}. Future days smooth this out.`,
    };
  }

  if (tone === 'GENTLE') {
    return {
      ...meta,
      headline: 'Nice steady pace today',
      copy: `${formatINR(remainingToday)} remains in today's allowance and rolls smoothly into tomorrow's buffer.`,
    };
  }
  if (tone === 'ROAST') {
    return {
      ...meta,
      headline: 'Suspiciously Disciplined',
      copy: `Only ${formatINR(spentToday)} spent out of ${formatINR(dailyAllowance)}. ${formatINR(remainingToday)} unspent stays in your cycle pool.`,
    };
  }
  return {
    ...meta,
    headline: `Under daily cap by ${formatINR(remainingToday)}`,
    copy: `Spent ${formatINR(spentToday)} of ${formatINR(dailyAllowance)} today. Remaining buffer rolls over at midnight.`,
  };
}

export default function DailyPulsePage() {
  const { user, profile: authProfile } = useAuth();
  const queryClient = useQueryClient();
  const [toneOverride, setToneOverride] = useState<PulseTone | null>(null);

  const enabled = Boolean(user);

  const todayBounds = useMemo(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    return {
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      label: now.toLocaleDateString('en-IN', {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
    };
  }, []);

  const pulseQuery = useQuery({
    queryKey: ['pulse', 'today'],
    enabled,
    queryFn: async () => {
      const res = await dashboardApi.getDailyPulseToday();
      return (res.data?.data ?? null) as DailyPulseResponse | null;
    },
  });

  const profileQuery = useQuery({
    queryKey: ['pulse', 'profile'],
    enabled,
    queryFn: async () => {
      const res = await financeApi.getProfile();
      return (res.data?.data ?? { profile: null, fixedBills: [] }) as FinanceProfilePayload;
    },
  });

  const todayExpensesQuery = useQuery({
    queryKey: ['pulse', 'today-expenses'],
    enabled,
    queryFn: async () => {
      const res = await expenseApi.list({
        startDate: todayBounds.startDate,
        endDate: todayBounds.endDate,
        limit: 25,
        sortBy: 'date_desc',
      });
      return (Array.isArray(res.data?.data) ? res.data.data : []) as SpendingExpense[];
    },
  });

  useDataRefresh(
    useCallback(() => {
      queryClient.invalidateQueries({ queryKey: ['pulse'] });
    }, [queryClient]),
  );

  const updateToneMutation = useMutation({
    mutationFn: async (vars: {
      nextTone: PulseTone;
      idempotencyKey: string;
    }) => {
      const p = profileQuery.data?.profile;
      const incomeNum = Number(p?.monthlyIncome) || 0;
      if (!p || incomeNum <= 0) {
        return null;
      }
      return financeApi.updateProfile(
        {
          monthlyIncome: incomeNum,
          savingsGoalRate: p.savingsGoalRate ?? 20,
          budgetCycleDay: p.budgetCycleDay ?? 1,
          budgetTone: vars.nextTone,
          morningBriefTime: p.morningBriefTime ?? '08:30',
          nightlyVerdictTime: p.nightlyVerdictTime ?? '21:30',
          pushEnabled: p.pushEnabled ?? true,
          emailEnabled: p.emailEnabled ?? false,
        },
        idempotencyConfig(vars.idempotencyKey),
      );
    },
    onSuccess: (res) => {
      if (res) {
        queryClient.invalidateQueries({ queryKey: ['pulse'] });
        showToast({ message: 'Daily Pulse tone updated', severity: 'success' });
      }
    },
    onError: (_err, vars) => {
      setToneOverride(null);
      haptic('error');
      toast.error('Failed to save tone preference — reverted.', {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => updateToneMutation.mutate(vars),
        },
      });
    },
  });

  const pauseToneMutation = useMutation({
    mutationFn: async (vars: { pause: boolean; idempotencyKey: string }) => {
      const cfg = idempotencyConfig(vars.idempotencyKey);
      return vars.pause ? financeApi.pauseTone(cfg) : financeApi.resumeTone(cfg);
    },
    onMutate: async ({ pause }) => {
      await queryClient.cancelQueries({ queryKey: ['pulse'] });
      const prevProfile = queryClient.getQueryData<FinanceProfilePayload>(['pulse', 'profile']);
      const prevPulse = queryClient.getQueryData<DailyPulseResponse | null>(['pulse', 'today']);
      const pauseUntil = pause ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() : null;
      if (prevProfile?.profile) {
        queryClient.setQueryData<FinanceProfilePayload>(['pulse', 'profile'], {
          ...prevProfile,
          profile: { ...prevProfile.profile, tonePausedUntil: pauseUntil },
        });
      }
      if (prevPulse?.verdict) {
        queryClient.setQueryData<DailyPulseResponse | null>(['pulse', 'today'], {
          ...prevPulse,
          verdict: {
            ...prevPulse.verdict,
            effectiveTone: pause ? 'GENTLE' : (prevProfile?.profile?.budgetTone ?? 'STRAIGHT'),
          },
        });
      }
      return { prevProfile, prevPulse };
    },
    onSuccess: (_, { pause }) => {
      queryClient.invalidateQueries({ queryKey: ['pulse'] });
      showToast({
        message: pause ? 'Roast tone paused for 7 days' : 'Saved tone resumed',
        severity: 'success',
      });
    },
    onError: (_err, vars, context) => {
      if (context?.prevProfile) {
        queryClient.setQueryData(['pulse', 'profile'], context.prevProfile);
      }
      if (context?.prevPulse !== undefined) {
        queryClient.setQueryData(['pulse', 'today'], context.prevPulse);
      }
      haptic('error');
      toast.error('Could not update tone pause status — reverted.', {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => pauseToneMutation.mutate(vars),
        },
      });
    },
  });

  const snapshotMutation = useMutation({
    mutationFn: async (vars: { idempotencyKey: string }) =>
      dashboardApi.saveDailyPulseSnapshot(
        idempotencyConfig(vars.idempotencyKey),
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pulse', 'today'] });
      showToast({ message: 'Daily Pulse snapshot logged', severity: 'success' });
    },
    onError: (_err, vars) => {
      haptic('error');
      toast.error('Failed to save daily snapshot', {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => snapshotMutation.mutate(vars),
        },
      });
    },
  });

  const serverTone: PulseTone =
    profileQuery.data?.profile?.budgetTone ??
    pulseQuery.data?.verdict?.effectiveTone ??
    'STRAIGHT';
  const activeTone: PulseTone = toneOverride ?? serverTone;

  const handleToneChange = (nextTone: PulseTone) => {
    haptic('tick');
    setToneOverride(nextTone);
    if (profileQuery.data?.profile) {
      updateToneMutation.mutate({
        nextTone,
        idempotencyKey: createIdempotencyKey('pulse-tone'),
      });
    }
  };

  const todayStats = useMemo(() => {
    const items = todayExpensesQuery.data ?? [];
    const byCategory = new Map<string, number>();
    const myId = authProfile?.id;
    const supaId = user?.id;

    for (const exp of items) {
      const cat = (exp.category || 'GENERAL').toUpperCase();
      const myShare = exp.shares?.find(
        (s) => s.userId === myId || s.userId === supaId || s.user?.id === myId,
      );
      const val = myShare ? Number(myShare.amount) || 0 : Number(exp.amount) || 0;
      byCategory.set(cat, (byCategory.get(cat) ?? 0) + val);
    }

    let topCategory: string | null = null;
    let topCategorySpend = 0;
    byCategory.forEach((amt, cat) => {
      if (amt > topCategorySpend) {
        topCategorySpend = amt;
        topCategory = cat;
      }
    });

    return {
      count: items.length,
      topCategory,
      topCategorySpend,
    };
  }, [todayExpensesQuery.data, authProfile?.id, user?.id]);

  const pulseData = pulseQuery.data;
  const safe = pulseData?.safeToSpend;
  const verdict = pulseData?.verdict;
  const profile = profileQuery.data?.profile;
  const fixedBills = profileQuery.data?.fixedBills ?? [];

  const dailyAllowance = Number(safe?.dailyAllowance ?? 0) || 0;
  const spentToday = Number(safe?.spentToday ?? 0) || 0;
  const remainingToday = Number(safe?.remainingToday ?? 0) || 0;
  const overBudgetBy = Number(safe?.overBudgetBy ?? 0) || 0;
  const poolStartOfDay = Number(safe?.poolStartOfDay ?? 0) || 0;
  const cycleDiscretionaryPool = Number(safe?.cycleDiscretionaryPool ?? 0) || 0;
  const daysRemainingInCycle = safe?.daysRemainingInCycle ?? 0;

  const isOverBudget =
    safe?.paceStatus === 'OVER_BUDGET' || (dailyAllowance > 0 && spentToday > dailyAllowance);
  const percentUsed =
    dailyAllowance > 0
      ? Math.min(100, Math.round((spentToday / dailyAllowance) * 100))
      : spentToday > 0
        ? 100
        : 0;

  const paceMeta: { label: string; variant: BadgeVariant } = useMemo(() => {
    switch (safe?.paceStatus) {
      case 'AHEAD':
        return { label: 'Ahead of Pace', variant: 'emerald' };
      case 'ON_TRACK':
        return { label: 'On Track', variant: 'emerald' };
      case 'BEHIND':
        return { label: 'Pacing Fast', variant: 'amber' };
      case 'OVER_BUDGET':
        return { label: 'Budget Paused', variant: 'rose' };
      default:
        return { label: 'Active', variant: 'secondary' };
    }
  }, [safe?.paceStatus]);

  const isTonePaused = Boolean(
    profile?.tonePausedUntil && new Date(profile.tonePausedUntil) > new Date(),
  );

  const previewVerdict = useMemo(() => {
    const fallback = buildTonePreview(activeTone, {
      dailyAllowance,
      spentToday,
      remainingToday,
      overBudgetBy,
    });

    if (verdict && activeTone === verdict.effectiveTone) {
      return {
        ...fallback,
        headline: verdict.headline,
        copy: verdict.verdictCopy,
      };
    }
    return fallback;
  }, [activeTone, dailyAllowance, spentToday, remainingToday, overBudgetBy, verdict]);

  const ToneIcon = previewVerdict.icon;

  const copyShareCard = () => {
    navigator.clipboard?.writeText(
      `Owino Daily Pulse (${todayBounds.label}) — Spent ${formatINR(spentToday)} of ${formatINR(dailyAllowance)} daily cap. ${isOverBudget ? `Over by ${formatINR(overBudgetBy)}.` : `${formatINR(remainingToday)} left today.`}`,
    );
    showToast({ message: 'Daily verdict copied to clipboard', severity: 'success' });
  };

  const totalFixedBills = fixedBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0);
  const monthlyIncome = Number(safe?.monthlyIncome ?? profile?.monthlyIncome ?? 0) || 0;
  const savingsRate = profile?.savingsGoalRate ?? 0;
  const savingsAmount = (monthlyIncome * savingsRate) / 100;

  return (
    <AppLayout>
      <div className="space-y-5">
        <PageHeader
          backHref={routes.dashboard}
          backLabel="Dashboard"
          title="Daily Pulse & Verdict"
          subtitle={todayBounds.label}
          badge={safe?.hasProfile ? <Badge variant={paceMeta.variant}>{paceMeta.label}</Badge> : undefined}
          actions={
            <HeaderActionButton
              icon={Settings}
              label="Configure"
              href={routes.pulseSetup}
              hideLabelOnMobile
            />
          }
        />

        {pulseQuery.isLoading || profileQuery.isLoading ? (
          <div className="space-y-5">
            <StatStripSkeleton columns={3} />
            <CardGridSkeleton cards={2} />
          </div>
        ) : pulseQuery.isError ? (
          <ErrorState
            title="Unable to load Daily Pulse"
            message="We couldn't fetch today's Safe-to-Spend allowance and verdict."
            onRetry={() => void pulseQuery.refetch()}
            retrying={pulseQuery.isRefetching}
          />
        ) : !safe?.hasProfile ? (
          <div className="space-y-5">
            <EmptyState
              icon={Sparkles}
              title="Activate your Safe-to-Spend Daily Pulse"
              description="Enter your monthly take-home inflow, ring-fenced fixed bills, and savings goal to unlock your real-time daily spending allowance."
              actionLabel="Set Up Safe-to-Spend"
              actionHref={routes.pulseSetup}
              secondaryLabel="Back to Dashboard"
              secondaryHref={routes.dashboard}
            />

            <Card className="p-5 space-y-3">
              <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
                How Daily Pulse Works
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[#A1A1AA]">
                <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3.5">
                  <strong className="text-[#F5F5F7] block mb-1">Daily Smoothing</strong>
                  Under-spending raises tomorrow&apos;s allowance smoothly; over-spending lowers future days gently.
                </div>
                <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3.5">
                  <strong className="text-[#F5F5F7] block mb-1">Zero Double-Counting</strong>
                  Rent, EMIs, and utilities are subtracted upfront and excluded from daily variable spend.
                </div>
                <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3.5">
                  <strong className="text-[#F5F5F7] block mb-1">Clamped Floor</strong>
                  If your cycle pool goes negative, your daily allowance clamps at ₹0 with a clear recovery notice.
                </div>
              </div>
            </Card>
          </div>
        ) : (
          <>
            <StatStrip
              columns={3}
              items={[
                {
                  label: isOverBudget ? 'Over Budget By' : 'Remaining Today',
                  value: isOverBudget ? formatINR(overBudgetBy) : formatINR(remainingToday),
                  hint: `Daily cap ${formatINR(dailyAllowance)}`,
                  tone: isOverBudget ? 'rose' : 'emerald',
                  highlight: !isOverBudget,
                },
                {
                  label: 'Spent Today',
                  value: formatINR(spentToday),
                  hint: `${percentUsed}% of today's cap`,
                  tone: spentToday > dailyAllowance ? 'rose' : 'default',
                },
                {
                  label: 'Cycle Pool Available',
                  value: formatINR(poolStartOfDay),
                  hint: `${daysRemainingInCycle} day${daysRemainingInCycle === 1 ? '' : 's'} left in cycle`,
                  tone: 'indigo',
                },
              ]}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Tone Switcher & Verdict Hero */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <SegmentedControl
                    options={TONE_OPTIONS}
                    value={activeTone}
                    onChange={handleToneChange}
                    size="sm"
                    fullWidthOnMobile
                    aria-label="Daily Pulse tone"
                  />

                  {serverTone === 'ROAST' || isTonePaused ? (
                    <Button
                      variant="ghost"
                      size="xs"
                      loading={pauseToneMutation.isPending}
                      onClick={() =>
                        pauseToneMutation.mutate({
                          pause: !isTonePaused,
                          idempotencyKey: createIdempotencyKey('pulse-tone-pause'),
                        })
                      }
                    >
                      {isTonePaused ? (
                        <>
                          <PlayCircle className="h-3.5 w-3.5 text-[#34D399]" />
                          <span>Resume Roast</span>
                        </>
                      ) : (
                        <>
                          <PauseCircle className="h-3.5 w-3.5 text-[#FBBF24]" />
                          <span>Pause Roast 7d</span>
                        </>
                      )}
                    </Button>
                  ) : null}
                </div>

                {/* Verdict Hero Card */}
                <Card
                  variant={isOverBudget ? 'default' : 'emerald'}
                  className={cn(
                    'p-5 sm:p-6 space-y-5',
                    isOverBudget && 'border-[#FB7185]/35',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant={activeTone === 'ROAST' ? 'amber' : 'emerald'}>
                        <ToneIcon className="h-3 w-3" />
                        <span>{previewVerdict.badge}</span>
                      </Badge>
                      {verdict?.isProtectedCategory ? (
                        <Badge variant="indigo">Protected Category Guardrail</Badge>
                      ) : null}
                      {isTonePaused ? (
                        <Badge variant="secondary">Gentle Pause Active</Badge>
                      ) : null}
                    </div>
                    {verdict?.grade ? (
                      <Badge variant={verdict.grade.startsWith('A') ? 'emerald' : verdict.grade === 'B' ? 'amber' : 'rose'}>
                        Grade {verdict.grade}
                      </Badge>
                    ) : null}
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between flex-wrap gap-2">
                      <div>
                        <span className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#F5F5F7] tabular-nums">
                          {formatINR(spentToday)}
                        </span>
                        <span className="text-xs sm:text-sm font-medium text-[#A1A1AA] ml-2 tabular-nums">
                          of {formatINR(dailyAllowance)} cap
                        </span>
                      </div>
                      <span
                        className={cn(
                          'text-sm font-semibold tabular-nums',
                          isOverBudget ? 'text-[#FB7185]' : 'text-[#34D399]',
                        )}
                      >
                        {isOverBudget
                          ? `−${formatINR(overBudgetBy)} over`
                          : `+${formatINR(remainingToday)} left`}
                      </span>
                    </div>

                    <div className="mt-3.5 w-full h-2.5 rounded-full bg-white/[0.06] border border-white/[0.06] overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          isOverBudget
                            ? 'bg-[#FB7185]'
                            : percentUsed >= 85
                              ? 'bg-[#FBBF24]'
                              : 'bg-[#10B981]',
                        )}
                        style={{ width: `${percentUsed}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex justify-between text-[11px] text-[#71717A] tabular-nums">
                      <span>{percentUsed}% consumed</span>
                      <span>Rolls over at midnight</span>
                    </div>
                  </div>

                  {/* Verdict Callout */}
                  <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-4 space-y-1">
                    <h2 className="text-sm font-semibold text-[#F5F5F7]">
                      {previewVerdict.headline}
                    </h2>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">
                      {previewVerdict.copy}
                    </p>
                  </div>

                  {/* Today's Primary Spend Row */}
                  <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs">
                    <span className="text-[#A1A1AA]">Today&apos;s Primary Category</span>
                    {todayStats.topCategory ? (
                      <span className="font-semibold text-[#F5F5F7] tabular-nums">
                        {formatCategoryLabel(todayStats.topCategory)} (
                        <span className="text-[#FB7185]">
                          {formatINR(todayStats.topCategorySpend)}
                        </span>
                        ) · {todayStats.count} tx
                      </span>
                    ) : (
                      <span className="text-[#71717A]">No expenses logged today</span>
                    )}
                  </div>
                </Card>

                {/* Quick Action Bar */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <Link
                    href={routes.expenseNew}
                    className={buttonVariants({ variant: 'secondary', size: 'md', className: 'w-full' })}
                  >
                    <Plus className="h-4 w-4" />
                    <span>Add Expense</span>
                  </Link>
                  <Button
                    variant="primary"
                    size="md"
                    className="w-full"
                    loading={snapshotMutation.isPending}
                    disabled={Boolean(pulseData?.snapshotTaken)}
                    onClick={() =>
                      snapshotMutation.mutate({
                        idempotencyKey: createIdempotencyKey('pulse-snapshot'),
                      })
                    }
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{pulseData?.snapshotTaken ? 'Snapshot Saved' : 'Log Snapshot'}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    className="w-full"
                    onClick={copyShareCard}
                  >
                    <Share2 className="h-4 w-4" />
                    <span>Share Verdict</span>
                  </Button>
                </div>
              </div>

              {/* Right Column: Cycle Waterfall & Math Rules */}
              <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-24">
                <Card className="p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
                      Cycle Breakdown
                    </h2>
                    <Link
                      href={routes.pulseSetup}
                      className="text-xs font-semibold text-[#34D399] hover:underline"
                    >
                      Adjust
                    </Link>
                  </div>

                  <div className="space-y-2.5 text-xs divide-y divide-white/[0.07]">
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[#A1A1AA]">Monthly Take-Home</span>
                      <span className="font-semibold text-[#F5F5F7] tabular-nums">
                        {formatINR(monthlyIncome)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2.5">
                      <span className="text-[#A1A1AA]">
                        Fixed Bills ({fixedBills.length})
                      </span>
                      <span className="font-semibold text-[#FB7185] tabular-nums">
                        −{formatINR(totalFixedBills)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2.5">
                      <span className="text-[#A1A1AA]">Savings Goal ({savingsRate}%)</span>
                      <span className="font-semibold text-[#34D399] tabular-nums">
                        −{formatINR(savingsAmount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-2.5 font-semibold">
                      <span className="text-[#F5F5F7]">Cycle Discretionary Pool</span>
                      <span className="text-[#F5F5F7] tabular-nums">
                        {formatINR(cycleDiscretionaryPool)}
                      </span>
                    </div>
                  </div>
                </Card>

                <Card className="p-5 space-y-3">
                  <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
                    The Math Behind Your Pulse
                  </h2>
                  <div className="space-y-2.5 text-xs text-[#A1A1AA] leading-relaxed">
                    <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3">
                      <strong className="text-[#F5F5F7] block mb-0.5">Daily Smoothing</strong>
                      Under-spending raises tomorrow&apos;s allowance smoothly. Over-spending lowers future days gradually rather than cliff-diving your budget.
                    </div>
                    <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3">
                      <strong className="text-[#F5F5F7] block mb-0.5">Zero Double-Counting</strong>
                      Fixed commitments (rent, Wi-Fi, EMIs) are subtracted upfront from monthly income and excluded from daily variable spend.
                    </div>
                    <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3">
                      <strong className="text-[#F5F5F7] block mb-0.5">Zero Negative Display</strong>
                      If your monthly pool drops below zero, your daily allowance clamps cleanly at ₹0 with an overage indicator.
                    </div>
                  </div>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
