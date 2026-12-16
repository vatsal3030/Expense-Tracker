'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import CategoryIcon from '@/components/common/CategoryIcon';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { ListRow, type AmountTone } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import {
  cleanMemberName,
  formatGroupMoney,
  isCurrentUserTarget,
  type GroupExpenseRecord,
  type GroupRecord,
} from './groupTypes';

const CATEGORY_ACCENT: Record<string, string> = {
  FOOD: 'bg-[#FB923C]/12 border-[#FB923C]/25 text-[#FB923C]',
  TRANSPORT: 'bg-[#2DD4BF]/12 border-[#2DD4BF]/25 text-[#2DD4BF]',
  ENTERTAINMENT: 'bg-[#A78BFA]/12 border-[#A78BFA]/25 text-[#A78BFA]',
  SHOPPING: 'bg-[#F472B6]/12 border-[#F472B6]/25 text-[#F472B6]',
  UTILITIES: 'bg-[#FBBF24]/12 border-[#FBBF24]/25 text-[#FBBF24]',
  RENT: 'bg-[#818CF8]/12 border-[#818CF8]/25 text-[#818CF8]',
  HEALTH: 'bg-[#FB7185]/12 border-[#FB7185]/25 text-[#FB7185]',
  GROCERIES: 'bg-[#34D399]/12 border-[#34D399]/25 text-[#34D399]',
  TRAVEL: 'bg-[#2DD4BF]/12 border-[#2DD4BF]/25 text-[#2DD4BF]',
  SUBSCRIPTIONS: 'bg-[#818CF8]/12 border-[#818CF8]/25 text-[#818CF8]',
};

export interface GroupExpensesTabProps {
  group: GroupRecord;
  expenses: GroupExpenseRecord[];
  totalExpensesCount: number;
  hasMoreExpenses: boolean;
  loadingMore: boolean;
  isGroupAdmin: boolean;
  authUser?: { id?: string; email?: string; user_metadata?: Record<string, unknown> } | null;
  profile?: { id?: string; email?: string; name?: string; supabaseId?: string | null } | null;
  onLoadMore: () => void;
  onLoadAll: () => void;
  onEditExpense: (expenseId: string) => void;
  onDeleteExpense: (expenseId: string) => void;
  filterMode?: 'involving' | 'all' | null;
  onFilterModeChange?: (mode: 'involving' | 'all') => void;
}

export function GroupExpensesTab({
  group,
  expenses,
  totalExpensesCount,
  hasMoreExpenses,
  loadingMore,
  isGroupAdmin,
  authUser,
  profile,
  onLoadMore,
  onLoadAll,
  onEditExpense,
  onDeleteExpense,
  filterMode: controlledFilterMode,
  onFilterModeChange,
}: GroupExpensesTabProps) {
  const currency = group.currency || 'INR';
  const [internalFilterMode, setInternalFilterMode] = useState<'involving' | 'all' | null>(null);
  const filterMode =
    controlledFilterMode !== undefined ? controlledFilterMode : internalFilterMode;
  const setFilterMode = (mode: 'involving' | 'all') => {
    if (onFilterModeChange) {
      onFilterModeChange(mode);
    } else {
      setInternalFilterMode(mode);
    }
  };

  const involvingExpenses = useMemo(
    () =>
      expenses.filter((exp) => {
        const isPayer = isCurrentUserTarget(
          exp.paidBy ?? exp.paidById,
          authUser,
          profile,
        );
        const myShare = exp.shares?.find((s) =>
          isCurrentUserTarget(s.user ?? s.userId, authUser, profile),
        );
        const myShareAmount = myShare ? Number(myShare.amount || 0) : 0;
        return isPayer || myShareAmount > 0.01;
      }),
    [expenses, authUser, profile],
  );

  const activeFilter: 'involving' | 'all' =
    filterMode ?? (involvingExpenses.length > 0 ? 'involving' : 'all');

  const visibleExpenses =
    activeFilter === 'involving' ? involvingExpenses : expenses;

  const groupedByMonth = useMemo(() => {
    const map: Record<string, GroupExpenseRecord[]> = {};
    for (const exp of visibleExpenses) {
      const d = exp.date ? new Date(exp.date) : new Date();
      const key = d.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      });
      if (!map[key]) map[key] = [];
      map[key].push(exp);
    }
    return Object.entries(map);
  }, [visibleExpenses]);

  if (expenses.length === 0) {
    return (
      <EmptyState
        icon={Receipt}
        title="No expenses yet"
        description="Log your first shared bill so everyone knows where things stand."
        actionLabel="Add Expense"
        actionHref={`${routes.expenseNew}?groupId=${group.id}`}
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter group expenses">
        <button
          type="button"
          onClick={() => setFilterMode('involving')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
            activeFilter === 'involving'
              ? 'bg-[#2FD39A]/14 border-[#2FD39A]/40 text-[#2FD39A] font-semibold'
              : 'bg-[#141418] border-white/[0.09] text-[#A1A1AA] hover:text-[#F5F5F7]',
          )}
        >
          <span>Involving me</span>
          <span className="tabular-nums opacity-80">{involvingExpenses.length}</span>
        </button>
        <button
          type="button"
          onClick={() => setFilterMode('all')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer',
            activeFilter === 'all'
              ? 'bg-[#2FD39A]/14 border-[#2FD39A]/40 text-[#2FD39A] font-semibold'
              : 'bg-[#141418] border-white/[0.09] text-[#A1A1AA] hover:text-[#F5F5F7]',
          )}
        >
          <span>All expenses</span>
          <span className="tabular-nums opacity-80">{expenses.length}</span>
        </button>
      </div>

      {visibleExpenses.length === 0 ? (
        <Card className="p-6 text-center space-y-2">
          <p className="text-sm font-medium text-[#F5F5F7]">
            No loaded expenses involve you
          </p>
          <p className="text-xs text-[#A1A1AA]">
            Switch to All expenses to view every bill in this group.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="xs"
            onClick={() => setFilterMode('all')}
          >
            Show all expenses
          </Button>
        </Card>
      ) : (
      <Card className="overflow-hidden">
        {groupedByMonth.map(([monthLabel, items]) => (
          <div key={monthLabel}>
            <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-[#141418]/70 border-y border-white/[0.07] first:border-t-0">
              <span className="text-xs font-semibold text-[#B6C2BB]">
                {monthLabel}
              </span>
              <span className="text-[11px] text-[#71717A] tabular-nums">
                {items.length} {items.length === 1 ? 'bill' : 'bills'}
              </span>
            </div>

            <div className="divide-y divide-white/[0.07]">
              {items.map((exp) => {
                const totalAmount = Number(exp.amount || 0);
                const isPayer = isCurrentUserTarget(
                  exp.paidBy ?? exp.paidById,
                  authUser,
                  profile,
                );
                const myShare = exp.shares?.find((s) =>
                  isCurrentUserTarget(s.user ?? s.userId, authUser, profile),
                );
                const myShareAmount = myShare ? Number(myShare.amount || 0) : 0;

                let stanceLabel = 'not involved';
                let amountDisplay: React.ReactNode = '—';
                let amountTone: AmountTone = 'muted';

                if (isPayer) {
                  const lent = Math.max(0, totalAmount - myShareAmount);
                  if (lent > 0.01) {
                    stanceLabel = 'you lent';
                    amountDisplay = formatGroupMoney(lent, currency, {
                      signed: true,
                    });
                    amountTone = 'emerald';
                  } else {
                    stanceLabel = 'you paid';
                    amountDisplay = formatGroupMoney(-totalAmount, currency);
                    amountTone = 'rose';
                  }
                } else if (myShareAmount > 0.01) {
                  stanceLabel = 'you owe';
                  amountDisplay = formatGroupMoney(-myShareAmount, currency);
                  amountTone = 'rose';
                }

                const payerName = isPayer
                  ? 'You'
                  : cleanMemberName(exp.paidBy?.name);
                const dateShort = exp.date
                  ? new Date(exp.date).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                    })
                  : '';
                const subtitle = `${payerName} paid ${formatGroupMoney(totalAmount, currency)}${dateShort ? ` · ${dateShort}` : ''}`;

                const isShared = (exp.shares?.length ?? 0) > 1;
                const catClass =
                  CATEGORY_ACCENT[(exp.category || 'GENERAL').toUpperCase()] ||
                  'bg-white/[0.06] border-white/[0.12] text-[#A1A1AA]';

                const canEdit =
                  isGroupAdmin ||
                  (!group.onlyAdminEdit &&
                    (isCurrentUserTarget(exp.createdById, authUser, profile) ||
                      isPayer));
                const canDelete =
                  isGroupAdmin ||
                  (!group.onlyAdminEdit &&
                    isCurrentUserTarget(exp.createdById, authUser, profile));

                return (
                  <ListRow
                    key={exp.id}
                    href={routes.expenseDetail(exp.id)}
                    showDesktopChevron={false}
                    leading={
                      <span
                        className={cn(
                          'flex h-9 w-9 items-center justify-center rounded-xl border',
                          catClass,
                        )}
                      >
                        <CategoryIcon
                          category={exp.category || 'GENERAL'}
                          size={16}
                        />
                      </span>
                    }
                    title={exp.description}
                    badges={
                      isShared ? (
                        <Badge variant="emerald">Shared</Badge>
                      ) : undefined
                    }
                    subtitle={subtitle}
                    amount={amountDisplay}
                    amountTone={amountTone}
                    meta={stanceLabel}
                    trailing={
                      canEdit || canDelete ? (
                        <div className="hidden sm:flex items-center gap-1 ml-1">
                          {canEdit ? (
                            <button
                              type="button"
                              aria-label={`Edit ${exp.description}`}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onEditExpense(exp.id);
                              }}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#71717A] hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-colors cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                          {canDelete ? (
                            <button
                              type="button"
                              aria-label={`Delete ${exp.description}`}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onDeleteExpense(exp.id);
                              }}
                              className="h-7 w-7 rounded-lg flex items-center justify-center text-[#71717A] hover:text-[#FB7185] hover:bg-[#FB7185]/12 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ) : null}
                        </div>
                      ) : undefined
                    }
                  />
                );
              })}
            </div>
          </div>
        ))}

        {/* Pagination / Footer */}
        {totalExpensesCount > 0 ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 border-t border-white/[0.08] bg-[#141418]/40">
            <span className="text-xs text-[#A1A1AA] tabular-nums">
              Showing <strong className="text-[#F5F5F7]">{visibleExpenses.length}</strong> of{' '}
              <strong className="text-[#F5F5F7]">{totalExpensesCount}</strong>{' '}
              {totalExpensesCount === 1 ? 'bill' : 'bills'}
            </span>

            {hasMoreExpenses ? (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  loading={loadingMore}
                  onClick={onLoadMore}
                >
                  Load next 50
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  loading={loadingMore}
                  onClick={onLoadAll}
                >
                  Load all ({totalExpensesCount})
                </Button>
              </div>
            ) : (
              <Link
                href={`${routes.expenseNew}?groupId=${group.id}`}
                className={buttonVariants({
                  variant: 'emerald-outline',
                  size: 'xs',
                  className: 'sm:hidden',
                })}
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add bill</span>
              </Link>
            )}
          </div>
        ) : null}
      </Card>
      )}
    </div>
  );
}
