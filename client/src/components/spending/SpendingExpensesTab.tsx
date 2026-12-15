'use client';

import React, { useMemo, useState } from 'react';
import { Layers, Receipt, Search, User, Users } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import CategoryIcon from '@/components/common/CategoryIcon';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';
import { getCategoryBadgeStyle, type SpendingTransaction } from './spendingUtils';

const FILTER_OPTIONS = [
  { value: 'all', label: 'All', icon: <Layers className="h-3.5 w-3.5" /> },
  { value: 'personal', label: 'Personal', icon: <User className="h-3.5 w-3.5" /> },
  { value: 'shared', label: 'Shared', icon: <Users className="h-3.5 w-3.5" /> },
] as const;

export interface SpendingExpensesTabProps {
  transactions: SpendingTransaction[];
  monthName: string;
}

export function SpendingExpensesTab({ transactions, monthName }: SpendingExpensesTabProps) {
  const [filter, setFilter] = useState<'all' | 'personal' | 'shared'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filter !== 'all' && tx.type !== filter) return false;
      if (q) {
        return (
          tx.name.toLowerCase().includes(q) ||
          tx.categoryLabel.toLowerCase().includes(q) ||
          (tx.groupName?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [transactions, filter, searchQuery]);

  if (transactions.length === 0) {
    return (
      <EmptyState
        icon={Receipt}
        title={`No expenses in ${monthName}`}
        description="Add a manual expense or import your UPI/bank statement to inspect itemized transactions for this month."
        actionLabel="Add Expense"
        actionHref={routes.expenseNew}
        secondaryLabel="Import Statement"
        secondaryHref="/settings/import"
      />
    );
  }

  return (
    <div className="space-y-4">
      <Card className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <Input
          type="text"
          placeholder="Search by merchant, category, or group..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          leadingIcon={<Search className="h-3.5 w-3.5" />}
          containerClassName="h-10 sm:h-9 flex-1 sm:max-w-sm"
          className="text-base sm:text-xs"
        />

        <SegmentedControl
          options={FILTER_OPTIONS}
          value={filter}
          onChange={setFilter}
          size="sm"
          aria-label="Filter expenses"
        />
      </Card>

      {filteredTransactions.length === 0 ? (
        <EmptyState
          compact
          tone="neutral"
          icon={Search}
          title="No matching expenses"
          description="Try clearing your search term or switching between All, Personal, and Shared."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearchQuery('');
            setFilter('all');
          }}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-white/[0.07]">
            {filteredTransactions.map((tx) => {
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
                      ? `${tx.categoryLabel} · ${tx.groupName} · ${tx.formattedDate}`
                      : `${tx.categoryLabel} · ${tx.formattedDate}`
                  }
                  amount={`−${formatINR(tx.myShareAmount)}`}
                  amountTone="rose"
                  meta={
                    tx.type === 'shared' && tx.totalAmount !== tx.myShareAmount
                      ? `Bill ${formatINR(tx.totalAmount)} · ${tx.formattedTime}`
                      : tx.formattedTime
                  }
                />
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
