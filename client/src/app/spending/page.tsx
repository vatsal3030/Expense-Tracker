'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutGrid, PiggyBank, Receipt, Sparkles, UploadCloud } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  CardGridSkeleton,
  ChartPanelSkeleton,
  ListRowsSkeleton,
  StatStripSkeleton,
} from '@/components/ui/Skeletons';
import { MonthSelector } from '@/components/spending/MonthSelector';
import { SpendingOverviewTab } from '@/components/spending/SpendingOverviewTab';
import { SpendingBudgetsTab } from '@/components/spending/SpendingBudgetsTab';
import { SpendingExpensesTab } from '@/components/spending/SpendingExpensesTab';
import { SpendingInsightsTab } from '@/components/spending/SpendingInsightsTab';
import {
  getElapsedDaysInMonth,
  getMonthRange,
  mapExpenseToTransaction,
  type BudgetApiItem,
  type LeakSummaryData,
  type SafeToSpendSummary,
  type SpendingExpense,
} from '@/components/spending/spendingUtils';
import { budgetApi, dashboardApi, expenseApi, importApi } from '@/lib/api';
import { useDataRefresh } from '@/lib/events';
import { normalizeTrueSpend } from '@/lib/normalizers';
import { useAuth } from '@/providers/AuthProvider';
import { dispatchWizardAction } from '@/providers/OnboardingProvider';

type SpendingTab = 'overview' | 'budgets' | 'expenses' | 'insights';

const SPENDING_TABS = [
  { value: 'overview', label: 'Overview', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
  { value: 'budgets', label: 'Budgets', icon: <PiggyBank className="h-3.5 w-3.5" /> },
  { value: 'expenses', label: 'Expenses', icon: <Receipt className="h-3.5 w-3.5" /> },
  { value: 'insights', label: 'Insights', icon: <Sparkles className="h-3.5 w-3.5" /> },
] as const;

export default function SpendingPage() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<SpendingTab>('overview');
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const {
    startDate,
    endDate,
    prevStartDate,
    prevEndDate,
    monthKey,
    prevMonthKey,
    monthName,
    prevMonthShort,
  } = useMemo(() => getMonthRange(selectedDate), [selectedDate]);

  const elapsedDays = useMemo(() => getElapsedDaysInMonth(selectedDate), [selectedDate]);

  const enabled = Boolean(user);

  const trueSpendQuery = useQuery({
    queryKey: ['spending', 'true-spend', monthKey],
    enabled,
    queryFn: async () => {
      const res = await dashboardApi.getTrueSpend({ startDate, endDate });
      return normalizeTrueSpend(res.data?.data);
    },
  });

  const prevTrueSpendQuery = useQuery({
    queryKey: ['spending', 'true-spend', prevMonthKey],
    enabled,
    queryFn: async () => {
      const res = await dashboardApi.getTrueSpend({
        startDate: prevStartDate,
        endDate: prevEndDate,
      });
      return normalizeTrueSpend(res.data?.data);
    },
  });

  const safeToSpendQuery = useQuery({
    queryKey: ['spending', 'safe-to-spend'],
    enabled,
    queryFn: async () => {
      const res = await dashboardApi.getSafeToSpend();
      return (res.data?.data ?? null) as SafeToSpendSummary | null;
    },
  });

  const budgetsQuery = useQuery({
    queryKey: ['spending', 'budgets'],
    enabled,
    queryFn: async () => {
      const res = await budgetApi.list();
      return (Array.isArray(res.data?.data) ? res.data.data : []) as BudgetApiItem[];
    },
  });

  const expensesQuery = useQuery({
    queryKey: ['spending', 'expenses', monthKey],
    enabled,
    queryFn: async () => {
      const res = await expenseApi.list({
        startDate,
        endDate,
        limit: 50,
        sortBy: 'date_desc',
      });
      const items = (Array.isArray(res.data?.data) ? res.data.data : []) as SpendingExpense[];
      const total = Number(res.data?.pagination?.total ?? items.length) || items.length;
      return { items, total };
    },
  });

  const leaksQuery = useQuery({
    queryKey: ['spending', 'leaks'],
    enabled,
    queryFn: async () => {
      const res = await importApi.getLeaks();
      return (res.data?.data ?? null) as LeakSummaryData | null;
    },
  });

  useDataRefresh(
    useCallback(() => {
      queryClient.invalidateQueries({ queryKey: ['spending'] });
    }, [queryClient]),
  );

  const transactions = useMemo(() => {
    const rawExpenses = expensesQuery.data?.items ?? [];
    const identity = {
      userId: profile?.id,
      supabaseId: user?.id,
      email: profile?.email ?? user?.email ?? undefined,
    };
    return rawExpenses.map((exp) => mapExpenseToTransaction(exp, identity));
  }, [expensesQuery.data?.items, profile?.id, profile?.email, user?.id, user?.email]);

  const totalExpensesCount = expensesQuery.data?.total ?? transactions.length;
  const budgets = budgetsQuery.data ?? [];
  const trueSpend = trueSpendQuery.data ?? normalizeTrueSpend(null);

  const handleRetryOverview = () => {
    void trueSpendQuery.refetch();
    void expensesQuery.refetch();
    void budgetsQuery.refetch();
    void safeToSpendQuery.refetch();
    void leaksQuery.refetch();
  };

  const handleRetryInsights = () => {
    void expensesQuery.refetch();
    void leaksQuery.refetch();
  };

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="Spending"
          controls={
            <MonthSelector
              selectedDate={selectedDate}
              onChange={setSelectedDate}
            />
          }
          actions={
            <HeaderActionButton
              icon={UploadCloud}
              label="Import Statement"
              href="/settings/import"
              hideLabelOnMobile
            />
          }
        />

        <div data-tour="spending-tabs">
          <SegmentedControl
            options={SPENDING_TABS}
            value={activeTab}
            onChange={(next) => {
              setActiveTab(next);
              dispatchWizardAction('spending_explore');
            }}
            size="sm"
            fullWidthOnMobile
            aria-label="Spending views"
          />
        </div>

        {activeTab === 'overview' ? (
          trueSpendQuery.isLoading || expensesQuery.isLoading || budgetsQuery.isLoading ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 xl:col-span-8 space-y-4">
                <ChartPanelSkeleton heightClass="h-44" />
                <ListRowsSkeleton rows={4} />
              </div>
              <div className="lg:col-span-5 xl:col-span-4 space-y-4">
                <CardGridSkeleton cards={2} />
              </div>
            </div>
          ) : trueSpendQuery.isError || expensesQuery.isError ? (
            <ErrorState
              title="Unable to load spending overview"
              message="We couldn't fetch your True Spend and transactions for this month."
              onRetry={handleRetryOverview}
              retrying={trueSpendQuery.isRefetching || expensesQuery.isRefetching}
            />
          ) : (
            <SpendingOverviewTab
              monthName={monthName}
              prevMonthShort={prevMonthShort}
              trueSpend={trueSpend}
              prevTrueSpend={prevTrueSpendQuery.data}
              safeToSpend={safeToSpendQuery.data}
              budgets={budgets}
              transactions={transactions}
              totalExpensesCount={totalExpensesCount}
              leaks={leaksQuery.data}
              elapsedDays={elapsedDays}
              onSwitchTab={setActiveTab}
            />
          )
        ) : null}

        {activeTab === 'budgets' ? (
          budgetsQuery.isLoading ? (
            <CardGridSkeleton cards={4} />
          ) : budgetsQuery.isError ? (
            <ErrorState
              title="Unable to load budgets"
              message="Could not fetch your active category spending caps."
              onRetry={() => void budgetsQuery.refetch()}
              retrying={budgetsQuery.isRefetching}
            />
          ) : (
            <SpendingBudgetsTab budgets={budgets} monthName={monthName} />
          )
        ) : null}

        {activeTab === 'expenses' ? (
          expensesQuery.isLoading ? (
            <ListRowsSkeleton rows={6} />
          ) : expensesQuery.isError ? (
            <ErrorState
              title="Unable to load expenses"
              message="Could not fetch your expenses for this month."
              onRetry={() => void expensesQuery.refetch()}
              retrying={expensesQuery.isRefetching}
            />
          ) : (
            <SpendingExpensesTab transactions={transactions} monthName={monthName} />
          )
        ) : null}

        {activeTab === 'insights' ? (
          expensesQuery.isLoading || leaksQuery.isLoading ? (
            <div className="space-y-4">
              <StatStripSkeleton columns={3} />
              <ChartPanelSkeleton heightClass="h-44" />
            </div>
          ) : expensesQuery.isError && leaksQuery.isError ? (
            <ErrorState
              title="Unable to load spending insights"
              message="Could not calculate category drivers and leak analytics."
              onRetry={handleRetryInsights}
              retrying={expensesQuery.isRefetching || leaksQuery.isRefetching}
            />
          ) : (
            <SpendingInsightsTab
              transactions={transactions}
              leaks={leaksQuery.data}
              monthName={monthName}
            />
          )
        ) : null}
      </div>
    </AppLayout>
  );
}
