'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  Receipt,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ListRow } from '@/components/ui/ListRow';
import CategoryIcon from '@/components/common/CategoryIcon';
import type { NormalizedTrueSpend } from '@/lib/normalizers';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';
import {
  formatCategoryLabel,
  getCategoryBadgeStyle,
  type BudgetApiItem,
  type LeakSummaryData,
  type SafeToSpendSummary,
  type SpendingTransaction,
} from './spendingUtils';

export interface SpendingOverviewTabProps {
  monthName: string;
  prevMonthShort: string;
  trueSpend: NormalizedTrueSpend;
  prevTrueSpend?: NormalizedTrueSpend;
  safeToSpend?: SafeToSpendSummary | null;
  budgets: BudgetApiItem[];
  transactions: SpendingTransaction[];
  totalExpensesCount: number;
  leaks?: LeakSummaryData | null;
  elapsedDays: number;
  onSwitchTab: (tab: 'overview' | 'budgets' | 'expenses' | 'insights') => void;
}

export function SpendingOverviewTab({
  monthName,
  prevMonthShort,
  trueSpend,
  prevTrueSpend,
  safeToSpend,
  budgets,
  transactions,
  totalExpensesCount,
  leaks,
  elapsedDays,
  onSwitchTab,
}: SpendingOverviewTabProps) {
  const hasAnyMonthActivity = trueSpend.hasData || transactions.length > 0;

  if (!hasAnyMonthActivity && budgets.length === 0) {
    return (
      <EmptyState
        icon={Wallet}
        title={`No spending recorded for ${monthName}`}
        description="Log a personal or shared expense, or import a bank/UPI statement to reveal your real True Spend, active budgets, and recurring leaks."
        actionLabel="Add Expense"
        actionHref={routes.expenseNew}
        secondaryLabel="Import Statement"
        secondaryHref="/settings/import"
      />
    );
  }

  const prevSpendVal = prevTrueSpend?.trueSpend ?? 0;
  const hasPriorComparison =
    Boolean(prevTrueSpend?.hasData) && prevSpendVal > 0 && trueSpend.hasData;
  const percentChange = hasPriorComparison
    ? Math.round(((trueSpend.trueSpend - prevSpendVal) / prevSpendVal) * 100)
    : null;
  const showPercentDelta =
    percentChange !== null && prevSpendVal >= 500 && Math.abs(percentChange) <= 300;

  const avgDailyPace = Math.round(trueSpend.trueSpend / Math.max(1, elapsedDays));
  const dailyAllowance = Number(safeToSpend?.dailyAllowance ?? 0) || 0;

  const recurringSubs = leaks?.potentialSubscriptions ?? [];
  const microLeaks = leaks?.microLeaks ?? [];
  const recurringTotal = recurringSubs.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
  const microTotal = microLeaks.reduce((sum, m) => sum + (Number(m.totalAmount) || 0), 0);
  const microTapsCount = microLeaks.reduce((sum, m) => sum + (m.count || 0), 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left Column: True Spend Hero + Recent Transactions */}
      <div className="lg:col-span-7 xl:col-span-8 space-y-4">
        {!hasAnyMonthActivity ? (
          <EmptyState
            icon={Wallet}
            title={`No spending in ${monthName}`}
            description="Your monthly budgets are configured. Add an expense or import a statement for this period to start tracking True Spend."
            actionLabel="Add Expense"
            actionHref={routes.expenseNew}
            secondaryLabel="Import Statement"
            secondaryHref="/settings/import"
          />
        ) : (
          <>
            {/* True Spend Hero Card */}
            <Card variant="emerald" className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <span className="text-[12px] font-medium text-[#A1A9AD]">
                  True Spend · {monthName}
                </span>

                {showPercentDelta ? (
                  <Badge variant={percentChange! <= 0 ? 'emerald' : 'rose'}>
                    {percentChange! <= 0 ? (
                      <TrendingDown className="h-3 w-3" />
                    ) : (
                      <TrendingUp className="h-3 w-3" />
                    )}
                    <span>
                      {Math.abs(percentChange!)}% {percentChange! <= 0 ? 'lower' : 'higher'} than{' '}
                      {prevMonthShort}
                    </span>
                  </Badge>
                ) : hasPriorComparison ? (
                  <Badge variant="secondary" className="tabular-nums">
                    {formatINR(trueSpend.trueSpend)} vs {formatINR(prevSpendVal)} in {prevMonthShort}
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="tabular-nums">
                    Variable {formatINR(trueSpend.variableSpend)}
                  </Badge>
                )}
              </div>

              <div className="my-1.5">
                <span className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#F3F4F6] tabular-nums">
                  {formatINR(trueSpend.trueSpend)}
                </span>
              </div>
              <p className="text-xs text-[#A1A9AD] mb-4">
                What actually left your personal pocket this month after splits.
              </p>

              {/* Waterfall Breakdown — explicit +/- signs matching real arithmetic, neutral True Spend */}
              <div className="rounded-xl bg-[#202427] border border-[#394145]/80 p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#B6C2BB]">Paid from your bank</span>
                  <span className="text-sm font-semibold text-[#F3F4F6] tabular-nums">
                    {formatINR(trueSpend.bankOutflow)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#B6C2BB]">Friends owe you back</span>
                  <span
                    className={cn(
                      'text-sm font-semibold tabular-nums',
                      trueSpend.owedBack > 0 ? 'text-[var(--credit)]' : 'text-[#8A978F]',
                    )}
                  >
                    {trueSpend.owedBack > 0
                      ? `−${formatINR(trueSpend.owedBack)}`
                      : formatINR(0)}
                  </span>
                </div>
                {trueSpend.incurredFromFriends > 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#B6C2BB]">Your share others paid for you</span>
                    <span className="text-sm font-semibold text-[#F3F4F6] tabular-nums">
                      +{formatINR(trueSpend.incurredFromFriends)}
                    </span>
                  </div>
                ) : null}
                <div className="pt-2 border-t border-[#394145]/80 flex items-center justify-between gap-2 font-semibold">
                  <span className="text-[#F3F4F6]">Net True Spend</span>
                  <span className="text-sm font-bold text-[#F3F4F6] tabular-nums">
                    {formatINR(trueSpend.trueSpend)}
                  </span>
                </div>
              </div>
            </Card>

            {/* Recent Transactions Card */}
            <Card className="overflow-hidden">
              <CardHeader className="pb-3 flex-row items-center justify-between gap-2">
                <div>
                  <CardTitle>Recent Transactions</CardTitle>
                  <CardDescription>Itemized outflows and your personal share</CardDescription>
                </div>
                {totalExpensesCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => onSwitchTab('expenses')}
                    className="text-xs font-semibold text-[#34D399] hover:text-[#10B981] transition-colors inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <span>View all ({totalExpensesCount})</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </CardHeader>

              {transactions.length > 0 ? (
                <div className="divide-y divide-white/[0.07] border-t border-white/[0.07]">
                  {transactions.slice(0, 4).map((tx) => {
                    const style = getCategoryBadgeStyle(tx.category);
                    return (
                      <ListRow
                        key={tx.id}
                        href={tx.href}
                        showDesktopChevron={false}
                        leading={
                          <div
                            className={cn(
                              'h-9 w-9 rounded-xl border flex items-center justify-center',
                              style.bg,
                              style.border,
                              style.text,
                            )}
                          >
                            <CategoryIcon category={tx.category} size={16} />
                          </div>
                        }
                        title={tx.name}
                        badges={
                          tx.type === 'shared' ? (
                            <Badge variant="emerald">Shared</Badge>
                          ) : undefined
                        }
                        subtitle={
                          tx.groupName
                            ? `${tx.categoryLabel} · ${tx.groupName}`
                            : `${tx.categoryLabel} · ${tx.formattedDate}`
                        }
                        amount={`−${formatINR(tx.myShareAmount)}`}
                        amountTone="rose"
                        meta={
                          tx.type === 'shared' && tx.totalAmount !== tx.myShareAmount
                            ? `Bill ${formatINR(tx.totalAmount)}`
                            : tx.formattedTime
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
                    icon={Receipt}
                    title="No itemized transactions this month"
                    description="Log an expense or import a statement to inspect individual line items."
                    actionLabel="Add Expense"
                    actionHref={routes.expenseNew}
                  />
                </CardContent>
              )}
            </Card>
          </>
        )}
      </div>

      {/* Right Column: Active Budgets & Leak Finder Teaser */}
      <div className="lg:col-span-5 xl:col-span-4 space-y-4">
        {/* Active Budgets Card */}
        <Card className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[12px] font-semibold text-[#F3F4F6]">
                Active Budgets
              </h2>
              <p className="text-[11px] text-[#A1A9AD] mt-0.5">Monthly category spending caps</p>
            </div>
            <button
              type="button"
              onClick={() => onSwitchTab('budgets')}
              className="text-xs font-semibold text-[#34D399] hover:text-[#10B981] transition-colors cursor-pointer"
            >
              All ({budgets.length})
            </button>
          </div>

          {budgets.length > 0 ? (
            <div className="space-y-3">
              {budgets.slice(0, 3).map((budget) => {
                const cap = Number(budget.amount) || 0;
                const spent = Number(budget.spent) || 0;
                const pct = Math.min(100, Math.max(0, Number(budget.percentage) || 0));
                const overAmount = Math.max(0, spent - cap);

                return (
                  <div key={budget.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-[#F3F4F6] truncate">
                        <CategoryIcon category={budget.category} size={13} className="text-[#A1A9AD] shrink-0" />
                        <span className="truncate">{formatCategoryLabel(budget.category)}</span>
                      </span>
                      <span className="text-[#A1A9AD] tabular-nums text-[11px] shrink-0">
                        <strong className="text-[#F3F4F6]">{formatINR(spent)}</strong> /{' '}
                        {formatINR(cap)}
                      </span>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-white/[0.06] border border-white/[0.06] overflow-hidden">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          budget.isOverBudget
                            ? 'bg-[#FB7185]'
                            : budget.isAlerted
                              ? 'bg-[#FBBF24]'
                              : 'bg-[#10B981]',
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-[#778187] tabular-nums">
                      <span>{budget.percentage}% used</span>
                      <span
                        className={cn(
                          budget.isOverBudget
                            ? 'text-[#FB7185] font-medium'
                            : 'text-[#A1A9AD]',
                        )}
                      >
                        {budget.isOverBudget
                          ? `${formatINR(overAmount)} over`
                          : `${formatINR(budget.remaining)} left`}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl bg-[#202427] border border-white/[0.07] p-3 text-xs text-[#A1A9AD] flex items-center justify-between gap-3">
              <span>No active category budgets yet.</span>
              <Link
                href={routes.budgets}
                className="text-xs font-semibold text-[#34D399] hover:underline shrink-0"
              >
                Create
              </Link>
            </div>
          )}

          {/* Daily Pace Inset */}
          <div className="rounded-xl bg-[#202427] border border-[#394145]/80 p-3 text-xs text-[#A1A9AD] flex items-start gap-2">
            <Sparkles className="h-3.5 w-3.5 text-[#34D399] shrink-0 mt-0.5" />
            {safeToSpend?.hasProfile ? (
              <span className="text-[11px] leading-relaxed">
                <strong className="text-[#F3F4F6]">Daily Pace:</strong>{' '}
                {hasAnyMonthActivity ? (
                  <>
                    Averaging <span className="tabular-nums text-[#F3F4F6] font-medium">{formatINR(avgDailyPace)}/day</span>
                    {dailyAllowance > 0 ? (
                      <>
                        {' '}
                        against your{' '}
                        <span className="tabular-nums text-[#34D399] font-medium">
                          {formatINR(dailyAllowance)}
                        </span>{' '}
                        Safe-to-Spend cap.
                      </>
                    ) : (
                      '. Monthly discretionary pool is exhausted.'
                    )}
                  </>
                ) : (
                  <>
                    Today&apos;s Safe-to-Spend allowance is{' '}
                    <span className="tabular-nums text-[#34D399] font-medium">
                      {formatINR(dailyAllowance)}
                    </span>
                    .
                  </>
                )}
              </span>
            ) : (
              <span className="text-[11px] leading-relaxed">
                Set up your monthly income &amp; fixed bills in{' '}
                <Link href={routes.pulseSetup} className="text-[#34D399] font-semibold hover:underline">
                  Daily Pulse
                </Link>{' '}
                to unlock daily pace limits.
              </span>
            )}
          </div>
        </Card>

        {/* Subscriptions & Leaks Teaser */}
        <Card className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-[#FBBF24]" />
              <h3 className="text-[12px] font-semibold text-[#F3F4F6]">
                Subscriptions &amp; Leaks
              </h3>
            </div>
            <Badge variant={recurringSubs.length > 0 || microLeaks.length > 0 ? 'amber' : 'emerald'}>
              {recurringSubs.length > 0 || microLeaks.length > 0 ? 'Audit ready' : 'Clean'}
            </Badge>
          </div>

          <p className="text-[11px] text-[#A1A9AD] leading-relaxed">
            {recurringSubs.length === 0 && microLeaks.length === 0
              ? 'No recurring subscription patterns or frequent micro-taps under ₹250 detected in the last 30 days.'
              : `${recurringSubs.length} recurring charge${recurringSubs.length === 1 ? '' : 's'} & ${microTapsCount} micro-tap${microTapsCount === 1 ? '' : 's'} detected in 30 days.`}
          </p>

          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-[#202427] border border-[#394145]/80 p-2.5">
              <div className="text-[12px] font-medium text-[#8A8A94]">Recurring</div>
              <div className="font-semibold text-[#FBBF24] mt-0.5 tabular-nums text-xs">
                {formatINR(recurringTotal)} / mo
              </div>
            </div>
            <div className="rounded-xl bg-[#202427] border border-[#394145]/80 p-2.5">
              <div className="text-[12px] font-medium text-[#8A8A94]">Micro-Spends</div>
              <div className="font-semibold text-[#FB7185] mt-0.5 tabular-nums text-xs">
                {formatINR(microTotal)} / 30d
              </div>
            </div>
          </div>

          <Link
            href={routes.leaks}
            className={buttonVariants({ variant: 'secondary', size: 'sm', className: 'w-full' })}
          >
            <span>Open Leak Finder</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Card>
      </div>
    </div>
  );
}
