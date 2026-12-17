'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { StatStrip } from '@/components/ui/StatStrip';
import { EmptyState } from '@/components/ui/EmptyState';
import CategoryIcon from '@/components/common/CategoryIcon';
import { routes } from '@/lib/routes';
import { formatINR } from '@/lib/utils';
import {
  formatCategoryLabel,
  type LeakSummaryData,
  type SpendingTransaction,
} from './spendingUtils';

export interface SpendingInsightsTabProps {
  transactions: SpendingTransaction[];
  leaks?: LeakSummaryData | null;
  monthName: string;
}

export function SpendingInsightsTab({
  transactions,
  leaks,
  monthName,
}: SpendingInsightsTabProps) {
  const recurringSubs = useMemo(() => leaks?.potentialSubscriptions ?? [], [leaks]);
  const microLeaks = useMemo(() => leaks?.microLeaks ?? [], [leaks]);

  const recurringTotal = useMemo(
    () => recurringSubs.reduce((sum, s) => sum + (Number(s.amount) || 0), 0),
    [recurringSubs],
  );
  const microTotal = useMemo(
    () => microLeaks.reduce((sum, m) => sum + (Number(m.totalAmount) || 0), 0),
    [microLeaks],
  );
  const microTaps = useMemo(
    () => microLeaks.reduce((sum, m) => sum + (m.count || 0), 0),
    [microLeaks],
  );

  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { category: string; amount: number; count: number }>();
    let grandTotal = 0;

    for (const tx of transactions) {
      grandTotal += tx.myShareAmount;
      const existing = map.get(tx.category) ?? {
        category: tx.category,
        amount: 0,
        count: 0,
      };
      existing.amount += tx.myShareAmount;
      existing.count += 1;
      map.set(tx.category, existing);
    }

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        percentage: grandTotal > 0 ? Math.round((item.amount / grandTotal) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions]);

  const topCategory = categoryBreakdown[0];
  const hasInsightsData =
    transactions.length > 0 || recurringSubs.length > 0 || microLeaks.length > 0;

  if (!hasInsightsData) {
    return (
      <EmptyState
        icon={Sparkles}
        title={`No spending insights for ${monthName} yet`}
        description="Once you log expenses or import a statement, Owino breaks down your top spending drivers and flags recurring leaks."
        actionLabel="Add Expense"
        actionHref={routes.expenseNew}
        secondaryLabel="Import Statement"
        secondaryHref="/settings/import"
      />
    );
  }

  const topMicro = microLeaks[0];
  const topSub = recurringSubs[0];

  return (
    <div className="space-y-4">
      <StatStrip
        columns={3}
        items={[
          {
            label: 'Recurring Drain',
            value: `${formatINR(recurringTotal)} / mo`,
            hint: `${recurringSubs.length} recurring charge${recurringSubs.length === 1 ? '' : 's'} detected`,
            tone: recurringTotal > 0 ? 'amber' : 'default',
          },
          {
            label: 'Micro-Spend Leaks',
            value: `${formatINR(microTotal)} / 30d`,
            hint: `${microTaps} quick tap${microTaps === 1 ? '' : 's'} ≤ ₹250`,
            tone: microTotal > 0 ? 'rose' : 'default',
          },
          {
            label: topCategory ? `Top Category (${monthName.split(' ')[0]})` : 'Detected Leak Total',
            value: topCategory ? formatINR(topCategory.amount) : formatINR(recurringTotal + microTotal),
            hint: topCategory
              ? `${formatCategoryLabel(topCategory.category)} · ${topCategory.percentage}% of share`
              : 'Combined 30-day audit total',
            tone: 'emerald',
            highlight: true,
          },
        ]}
      />

      {categoryBreakdown.length > 0 ? (
        <Card className="p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#F3F4F6]">
                Category Share Breakdown · {monthName}
              </h3>
              <p className="text-xs text-[#A1A9AD]">
                Personal share across {transactions.length} recorded expense
                {transactions.length === 1 ? '' : 's'}
              </p>
            </div>
            <Badge variant="indigo">{categoryBreakdown.length} categories</Badge>
          </div>

          <div className="space-y-3">
            {categoryBreakdown.slice(0, 5).map((cat) => (
              <div key={cat.category} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 font-medium text-[#F3F4F6]">
                    <CategoryIcon category={cat.category} size={13} className="text-[#A1A9AD]" />
                    <span>{formatCategoryLabel(cat.category)}</span>
                    <span className="text-[11px] text-[#778187]">({cat.count})</span>
                  </span>
                  <span className="tabular-nums font-semibold text-[#F3F4F6]">
                    {formatINR(cat.amount)}{' '}
                    <span className="text-[#778187] font-normal">({cat.percentage}%)</span>
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#10B981]"
                    style={{ width: `${Math.min(100, Math.max(cat.percentage > 0 ? 2 : 0, cat.percentage))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      <Card className="p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#F3F4F6]">Automated Leak Intelligence</h3>
            <p className="text-xs text-[#A1A9AD] mt-0.5">
              Detects repeat autopay charges and high-frequency small taps over the last 30 days
            </p>
          </div>
          <Link
            href={routes.leaks}
            className={buttonVariants({ variant: 'primary', size: 'sm' })}
          >
            <span>Run Leak Audit</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="rounded-xl bg-[#202427] border border-[#394145]/80 p-3.5 text-xs text-[#A1A9AD] leading-relaxed">
          {topSub || topMicro ? (
            <>
              <strong className="text-[#F3F4F6]">Live Finding:</strong>{' '}
              {topSub
                ? `${topSub.merchant} appeared ${topSub.occurrences} times at ${formatINR(Number(topSub.amount))} each.`
                : null}{' '}
              {topMicro
                ? `${topMicro.merchant} had ${topMicro.count} micro-transactions totaling ${formatINR(Number(topMicro.totalAmount))}.`
                : null}
            </>
          ) : (
            <span>
              No duplicate subscriptions or micro-spend leaks flagged in the last 30 days. Import a
              statement anytime to audit historical debits.
            </span>
          )}
        </div>
      </Card>
    </div>
  );
}
