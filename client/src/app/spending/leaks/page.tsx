'use client';

import React, { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Bell,
  Copy,
  RefreshCw,
  Repeat,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  Wallet,
  Zap,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { StatStrip } from '@/components/ui/StatStrip';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ListRowsSkeleton, StatStripSkeleton } from '@/components/ui/Skeletons';
import CategoryIcon from '@/components/common/CategoryIcon';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import {
  formatCategoryLabel,
  type LeakSummaryData,
} from '@/components/spending/spendingUtils';
import { financeApi, importApi } from '@/lib/api';
import { useDataRefresh } from '@/lib/events';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';

interface FixedBillRecord {
  id: string;
  name: string;
  amount: string | number;
  dueDay: number;
  category: string;
  isAutoPaid: boolean;
}

interface FinanceProfileRecord {
  monthlyIncome: string | number;
  savingsGoalRate?: number;
  budgetCycleDay?: number;
  budgetTone?: 'GENTLE' | 'STRAIGHT' | 'ROAST';
  morningBriefTime?: string;
  nightlyVerdictTime?: string;
  pushEnabled?: boolean;
  emailEnabled?: boolean;
}

interface FinanceProfilePayload {
  profile: FinanceProfileRecord | null;
  fixedBills: FixedBillRecord[];
}

export default function LeakFinderPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [flaggedMerchants, setFlaggedMerchants] = useState<Record<string, boolean>>({});

  const enabled = Boolean(user);

  const leaksQuery = useQuery({
    queryKey: ['spending', 'leaks'],
    enabled,
    queryFn: async () => {
      const res = await importApi.getLeaks();
      return (res.data?.data ?? {
        microLeaks: [],
        potentialSubscriptions: [],
        totalLeakDrain: '0',
      }) as LeakSummaryData;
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

  useDataRefresh(
    useCallback(() => {
      queryClient.invalidateQueries({ queryKey: ['spending', 'leaks'] });
      queryClient.invalidateQueries({ queryKey: ['pulse', 'profile'] });
    }, [queryClient]),
  );

  const togglePushMutation = useMutation({
    mutationFn: async (vars: {
      nextPushEnabled: boolean;
      idempotencyKey: string;
    }) => {
      const current = profileQuery.data?.profile;
      const incomeNum = Number(current?.monthlyIncome) || 0;
      if (!current || incomeNum <= 0) {
        throw new Error('Set up your Safe-to-Spend profile first to update alert preferences.');
      }
      return financeApi.updateProfile(
        {
          monthlyIncome: incomeNum,
          savingsGoalRate: current.savingsGoalRate ?? 20,
          budgetCycleDay: current.budgetCycleDay ?? 1,
          budgetTone: current.budgetTone ?? 'STRAIGHT',
          morningBriefTime: current.morningBriefTime ?? '08:30',
          nightlyVerdictTime: current.nightlyVerdictTime ?? '21:30',
          pushEnabled: vars.nextPushEnabled,
          emailEnabled: current.emailEnabled ?? false,
        },
        idempotencyConfig(vars.idempotencyKey),
      );
    },
    onMutate: async ({ nextPushEnabled }) => {
      await queryClient.cancelQueries({ queryKey: ['pulse', 'profile'] });
      const prev = queryClient.getQueryData<any>(['pulse', 'profile']);
      if (prev?.profile) {
        queryClient.setQueryData(['pulse', 'profile'], {
          ...prev,
          profile: { ...prev.profile, pushEnabled: nextPushEnabled },
        });
      }
      return { prev };
    },
    onSuccess: (_, { nextPushEnabled }) => {
      queryClient.invalidateQueries({ queryKey: ['pulse', 'profile'] });
      showToast({
        message: nextPushEnabled ? 'Push alerts enabled' : 'Push alerts paused',
        severity: 'success',
      });
    },
    onError: (err: unknown, vars, context) => {
      if (context?.prev) {
        queryClient.setQueryData(['pulse', 'profile'], context.prev);
      }
      const msg =
        err instanceof Error ? err.message : 'Unable to update alert preference.';
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => togglePushMutation.mutate(vars),
        },
      });
    },
  });

  const potentialSubscriptions = useMemo(
    () => leaksQuery.data?.potentialSubscriptions ?? [],
    [leaksQuery.data?.potentialSubscriptions],
  );
  const microLeaks = useMemo(
    () => leaksQuery.data?.microLeaks ?? [],
    [leaksQuery.data?.microLeaks],
  );
  const fixedBills = useMemo(
    () => profileQuery.data?.fixedBills ?? [],
    [profileQuery.data?.fixedBills],
  );

  const subscriptionsTotal = useMemo(
    () => potentialSubscriptions.reduce((sum, s) => sum + (Number(s.amount) || 0), 0),
    [potentialSubscriptions],
  );
  const microSpendTotal = useMemo(
    () => microLeaks.reduce((sum, m) => sum + (Number(m.totalAmount) || 0), 0),
    [microLeaks],
  );
  const microTapsCount = useMemo(
    () => microLeaks.reduce((sum, m) => sum + (m.count || 0), 0),
    [microLeaks],
  );
  const totalFixedBills = useMemo(
    () => fixedBills.reduce((sum, b) => sum + (Number(b.amount) || 0), 0),
    [fixedBills],
  );

  const totalDetectedDrain = subscriptionsTotal + microSpendTotal;

  const toggleFlag = (merchant: string) => {
    haptic('tick');
    setFlaggedMerchants((prev) => ({
      ...prev,
      [merchant]: !prev[merchant],
    }));
  };

  const handleRescan = async () => {
    haptic('light');
    const result = await leaksQuery.refetch();
    if (!result.isError) {
      showToast({ message: '30-day leak audit refreshed', severity: 'success' });
    }
  };

  const handleCopySummary = () => {
    const lines = [
      `Owino Leak Audit (Last 30 Days)`,
      `Recurring Subscriptions: ${formatINR(subscriptionsTotal)} (${potentialSubscriptions.length} detected)`,
      `Micro-Spend Leaks: ${formatINR(microSpendTotal)} (${microTapsCount} taps)`,
      ...potentialSubscriptions.map(
        (s) => `- ${s.merchant}: ${formatINR(Number(s.amount) || 0)} (${s.occurrences}x)`,
      ),
      ...microLeaks.map(
        (m) =>
          `- ${m.merchant}: ${formatINR(Number(m.totalAmount) || 0)} (${m.count} taps, avg ${formatINR(Number(m.averageAmount) || 0)})`,
      ),
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    showToast({ message: 'Leak audit summary copied', severity: 'success' });
  };

  const isLoading = leaksQuery.isLoading || profileQuery.isLoading;
  const hasAnyAuditData =
    potentialSubscriptions.length > 0 || microLeaks.length > 0 || fixedBills.length > 0;
  const topSub = potentialSubscriptions[0];
  const topMicro = microLeaks[0];
  const profile = profileQuery.data?.profile ?? null;
  const pushEnabled = Boolean(profile?.pushEnabled ?? true);

  return (
    <AppLayout>
      <div className="space-y-5">
        <PageHeader
          backHref={routes.spending}
          backLabel="Spending"
          title="Leak Finder & Subscriptions"
          subtitle="Automated recurring charge & micro-spend audit over the last 30 days"
          actions={
            <>
              <HeaderActionButton
                icon={RefreshCw}
                label="Rescan"
                onClick={() => void handleRescan()}
                disabled={leaksQuery.isRefetching}
              />
              <HeaderActionButton
                icon={UploadCloud}
                label="Import"
                href="/settings/import"
                variant="primary"
              />
            </>
          }
        />

        {isLoading ? (
          <div className="space-y-5">
            <StatStripSkeleton columns={3} />
            <ListRowsSkeleton rows={5} />
          </div>
        ) : leaksQuery.isError ? (
          <ErrorState
            title="Unable to run leak audit"
            message="Could not fetch recurring charges and micro-spend leaks from the server."
            onRetry={() => void leaksQuery.refetch()}
            retrying={leaksQuery.isRefetching}
          />
        ) : !hasAnyAuditData ? (
          <EmptyState
            icon={ShieldCheck}
            title="Zero spending leaks detected"
            description="No repeat subscriptions (₹99+ appearing 2+ times) or micro-spend leaks (4+ taps averaging ≤ ₹250) were detected in the last 30 days."
            actionLabel="Import Statement"
            actionHref="/settings/import"
            secondaryLabel="Add Expense"
            secondaryHref={routes.expenseNew}
          />
        ) : (
          <>
            <StatStrip
              columns={3}
              items={[
                {
                  label: 'Detected Monthly Drain',
                  value: formatINR(totalDetectedDrain),
                  hint: `${potentialSubscriptions.length} recurring · ${microLeaks.length} micro patterns`,
                  tone: totalDetectedDrain > 0 ? 'rose' : 'emerald',
                },
                {
                  label: 'Recurring Subscriptions',
                  value: formatINR(subscriptionsTotal),
                  hint: `${potentialSubscriptions.length} detected in last 30d`,
                  tone: potentialSubscriptions.length > 0 ? 'amber' : 'muted',
                },
                {
                  label: 'Micro-Spend Leaks',
                  value: formatINR(microSpendTotal),
                  hint: `${microTapsCount} quick tap${microTapsCount === 1 ? '' : 's'} ≤ ₹250`,
                  tone: microLeaks.length > 0 ? 'indigo' : 'muted',
                },
              ]}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Column: Recurring Subscriptions & Micro-Spend Radar */}
              <div className="lg:col-span-7 xl:col-span-8 space-y-5">
                {/* Recurring Subscriptions Audit */}
                <Card className="overflow-hidden">
                  <CardHeader className="pb-3 flex-row items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-xl bg-[#FBBF24]/12 border border-[#FBBF24]/25 text-[#FBBF24] flex items-center justify-center shrink-0">
                        <Repeat className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <CardTitle>Recurring Subscriptions Audit</CardTitle>
                        <CardDescription>
                          Identical charges of ₹99+ appearing multiple times
                        </CardDescription>
                      </div>
                    </div>
                    <Badge variant={potentialSubscriptions.length > 0 ? 'amber' : 'emerald'}>
                      {potentialSubscriptions.length} detected
                    </Badge>
                  </CardHeader>

                  {potentialSubscriptions.length > 0 ? (
                    <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                      {potentialSubscriptions.map((sub) => {
                        const isFlagged = Boolean(flaggedMerchants[sub.merchant]);
                        return (
                          <ListRow
                            key={sub.merchant}
                            showDesktopChevron={false}
                            accent={isFlagged ? 'rose' : 'default'}
                            leading={
                              <div className="h-9 w-9 rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/25 text-[#FBBF24] flex items-center justify-center">
                                <Repeat className="h-4 w-4" />
                              </div>
                            }
                            title={sub.merchant}
                            badges={
                              isFlagged ? (
                                <Badge variant="rose">Flagged</Badge>
                              ) : (
                                <Badge variant="amber">{sub.occurrences}x</Badge>
                              )
                            }
                            subtitle={`${formatCategoryLabel(sub.category)} · Detected in 30d window`}
                            amount={formatINR(Number(sub.amount) || 0)}
                            amountTone="amber"
                            meta="per charge"
                            trailing={
                              <Button
                                size="xs"
                                variant={isFlagged ? 'destructive' : 'secondary'}
                                onClick={() => toggleFlag(sub.merchant)}
                              >
                                {isFlagged ? 'Undo' : 'Flag'}
                              </Button>
                            }
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <CardContent>
                      <EmptyState
                        compact
                        tone="neutral"
                        icon={Repeat}
                        title="No recurring subscription leaks"
                        description="No identical repeat charges of ₹99+ were detected in the last 30 days."
                      />
                    </CardContent>
                  )}
                </Card>

                {/* Micro-Spend Radar */}
                <Card className="overflow-hidden">
                  <CardHeader className="pb-3 flex-row items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="h-9 w-9 rounded-xl bg-[#818CF8]/12 border border-[#818CF8]/25 text-[#818CF8] flex items-center justify-center shrink-0">
                        <Zap className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <CardTitle>Micro-Spend Radar (&le; ₹250 Taps)</CardTitle>
                        <CardDescription>
                          Merchants with 4+ low-ticket transactions over 30 days
                        </CardDescription>
                      </div>
                    </div>
                    <Badge variant={microLeaks.length > 0 ? 'rose' : 'emerald'} className="tabular-nums">
                      {formatINR(microSpendTotal)} total
                    </Badge>
                  </CardHeader>

                  {microLeaks.length > 0 ? (
                    <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                      {microLeaks.map((leak) => (
                        <ListRow
                          key={leak.merchant}
                          showDesktopChevron={false}
                          leading={
                            <div className="h-9 w-9 rounded-xl bg-[#818CF8]/12 border border-[#818CF8]/25 text-[#818CF8] flex items-center justify-center">
                              <CategoryIcon category={leak.category} size={16} />
                            </div>
                          }
                          title={leak.merchant}
                          badges={<Badge variant="indigo">{leak.count} taps</Badge>}
                          subtitle={`${formatCategoryLabel(leak.category)} · Avg ${formatINR(Number(leak.averageAmount) || 0)} per tap`}
                          amount={`−${formatINR(Number(leak.totalAmount) || 0)}`}
                          amountTone="rose"
                          meta="30d drain"
                        />
                      ))}
                    </div>
                  ) : (
                    <CardContent>
                      <EmptyState
                        compact
                        tone="neutral"
                        icon={Sparkles}
                        title="No micro-spend patterns detected"
                        description="Merchants with 4+ taps averaging ₹250 or less in 30 days appear here."
                      />
                    </CardContent>
                  )}
                </Card>
              </div>

              {/* Right Column: Insights, Fixed Bills & Alert Settings */}
              <div className="lg:col-span-5 xl:col-span-4 space-y-5 lg:sticky lg:top-24">
                {/* Insights Card */}
                <Card className="p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#818CF8]" />
                      <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#F3F4F6]">
                        Audit Summary
                      </h2>
                    </div>
                    <Badge variant="indigo">30d window</Badge>
                  </div>

                  <p className="text-xs text-[#A1A9AD] leading-relaxed">
                    {topSub || topMicro ? (
                      <>
                        {topSub
                          ? `Top recurring pattern: ${topSub.merchant} at ${formatINR(Number(topSub.amount) || 0)} (${topSub.occurrences} charges). `
                          : null}
                        {topMicro
                          ? `Highest micro-spend drain: ${topMicro.merchant} (${topMicro.count} taps totaling ${formatINR(Number(topMicro.totalAmount) || 0)}).`
                          : null}
                      </>
                    ) : (
                      'Your recent expenses show no unmonitored recurring leaks. Import an older statement to expand coverage.'
                    )}
                  </p>

                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={handleCopySummary}
                      disabled={potentialSubscriptions.length === 0 && microLeaks.length === 0}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Report</span>
                    </Button>
                    <Link
                      href="/settings/import"
                      className={buttonVariants({ variant: 'emerald-outline', size: 'sm', className: 'flex-1' })}
                    >
                      <UploadCloud className="h-3.5 w-3.5" />
                      <span>Import CSV</span>
                    </Link>
                  </div>
                </Card>

                {/* Ring-Fenced Fixed Bills */}
                <Card className="p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wallet className="h-4 w-4 text-[#10B981]" />
                      <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#F3F4F6]">
                        Ring-Fenced Bills
                      </h2>
                    </div>
                    <Badge variant="emerald" className="tabular-nums">
                      {formatINR(totalFixedBills)}/mo
                    </Badge>
                  </div>

                  {fixedBills.length > 0 ? (
                    <div className="space-y-2">
                      {fixedBills.slice(0, 4).map((bill) => (
                        <div
                          key={bill.id}
                          className="rounded-xl bg-[#202427] border border-[#394145]/80 px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-[#F3F4F6] truncate">{bill.name}</p>
                            <p className="text-[11px] text-[#778187]">
                              Day {bill.dueDay} · {formatCategoryLabel(bill.category)}
                            </p>
                          </div>
                          <span className="font-semibold text-[#F3F4F6] tabular-nums shrink-0">
                            {formatINR(Number(bill.amount) || 0)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#A1A9AD] leading-relaxed">
                      No fixed commitments configured yet. Ring-fence rent or subscriptions in Safe-to-Spend setup.
                    </p>
                  )}

                  <Link
                    href={routes.pulseSetup}
                    className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'w-full' })}
                  >
                    <span>Manage Fixed Commitments</span>
                  </Link>
                </Card>

                {/* Alert Preferences */}
                <Card className="p-5 space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Bell className="h-4 w-4 text-[#10B981]" />
                    <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#F3F4F6]">
                      Alert Delivery
                    </h2>
                  </div>

                  {profile ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl bg-[#202427] border border-[#394145]/80 p-3">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-[#F3F4F6] block">
                          Push Notifications
                        </span>
                        <span className="text-[11px] text-[#778187] block">
                          Receive Daily Pulse &amp; spending pace alerts
                        </span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={pushEnabled}
                        aria-label="Toggle push notifications"
                        disabled={togglePushMutation.isPending}
                        onClick={() =>
                          togglePushMutation.mutate({
                            nextPushEnabled: !pushEnabled,
                            idempotencyKey: createIdempotencyKey('leaks-push-toggle'),
                          })
                        }
                        className={cn(
                          'w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer disabled:opacity-50',
                          pushEnabled ? 'bg-[#10B981]' : 'bg-white/[0.12]',
                        )}
                      >
                        <span
                          className={cn(
                            'block w-5 h-5 rounded-full bg-[#171A1C] transition-transform',
                            pushEnabled ? 'translate-x-[22px]' : 'translate-x-0.5',
                          )}
                        />
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[#202427] border border-[#394145]/80 p-3 space-y-2.5">
                      <p className="text-xs text-[#A1A9AD] leading-relaxed">
                        Activate your financial profile to enable daily pace and leak alert notifications.
                      </p>
                      <Link
                        href={routes.pulseSetup}
                        className={buttonVariants({ variant: 'primary', size: 'sm', className: 'w-full' })}
                      >
                        <span>Configure Daily Pulse</span>
                      </Link>
                    </div>
                  )}
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}
