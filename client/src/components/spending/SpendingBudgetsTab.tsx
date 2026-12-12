'use client';

import React from 'react';
import Link from 'next/link';
import { Plus, Target } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import CategoryIcon from '@/components/common/CategoryIcon';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';
import {
  formatCategoryLabel,
  getCategoryBadgeStyle,
  type BudgetApiItem,
} from './spendingUtils';

export interface SpendingBudgetsTabProps {
  budgets: BudgetApiItem[];
  monthName: string;
}

export function SpendingBudgetsTab({ budgets, monthName }: SpendingBudgetsTabProps) {
  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#F5F5F7]">Monthly Category Caps</h2>
          <p className="text-xs text-[#A1A1AA] mt-0.5">
            Active budget consumption and alert thresholds for {monthName}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Link
            href={routes.budgets}
            className={buttonVariants({ variant: 'primary', size: 'sm' })}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{budgets.length > 0 ? 'Manage Budgets' : 'Create Budget'}</span>
          </Link>
        </div>
      </Card>

      {budgets.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No active budgets configured"
          description="Set category spending caps for Food, Groceries, or Transport so Owino can warn you before you overshoot."
          actionLabel="Create Budget"
          actionHref={routes.budgets}
          secondaryLabel="Add Expense"
          secondaryHref={routes.expenseNew}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {budgets.map((budget) => {
            const cap = Number(budget.amount) || 0;
            const spent = Number(budget.spent) || 0;
            const pct = Math.min(100, Math.max(0, Number(budget.percentage) || 0));
            const overAmount = Math.max(0, spent - cap);
            const style = getCategoryBadgeStyle(budget.category);

            return (
              <Card key={budget.id} className="p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={cn(
                        'h-9 w-9 rounded-xl border flex items-center justify-center shrink-0',
                        style.bg,
                        style.border,
                        style.text,
                      )}
                    >
                      <CategoryIcon category={budget.category} size={16} />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-[#F5F5F7] truncate">
                        {formatCategoryLabel(budget.category)}
                      </h3>
                      <p className="text-[11px] text-[#71717A] capitalize">
                        {budget.period.toLowerCase()} · Alert at {budget.alertAt}%
                      </p>
                    </div>
                  </div>

                  <Badge
                    variant={
                      budget.isOverBudget
                        ? 'rose'
                        : budget.isAlerted
                          ? 'amber'
                          : 'emerald'
                    }
                    className="tabular-nums shrink-0"
                  >
                    {budget.percentage}% used
                  </Badge>
                </div>

                <div className="w-full h-2 rounded-full bg-white/[0.06] border border-white/[0.06] overflow-hidden">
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

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A1AA] pt-0.5 tabular-nums">
                  <span>
                    Spent: <strong className="text-[#F5F5F7]">{formatINR(spent)}</strong>
                  </span>
                  <span>
                    Cap: <strong className="text-[#F5F5F7]">{formatINR(cap)}</strong>
                  </span>
                  <span
                    className={cn(
                      'font-semibold',
                      budget.isOverBudget
                        ? 'text-[#FB7185]'
                        : budget.isAlerted
                          ? 'text-[#FBBF24]'
                          : 'text-[#34D399]',
                    )}
                  >
                    {budget.isOverBudget
                      ? `${formatINR(overAmount)} over cap`
                      : `${formatINR(budget.remaining)} left`}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
