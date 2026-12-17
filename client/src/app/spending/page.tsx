'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutGrid, PiggyBank, Receipt, Sparkles, UploadCloud, Wand2, X } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  CardGridSkeleton,
  ChartPanelSkeleton,
  ListRowsSkeleton,
  PageHeaderSkeleton,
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
import { Button } from '@/components/ui/button';
import { CATEGORY_LEXICON } from '@/components/expense/SmartQuickAddBar';
import { showToast } from '@/components/feedback/Toast';
import { budgetApi, dashboardApi, expenseApi, importApi } from '@/lib/api';
import { triggerDataRefresh, useDataRefresh } from '@/lib/events';
import { normalizeTrueSpend } from '@/lib/normalizers';
import { loadPageFilters, readUrlEnumParam, savePageFilters, updateUrlParams } from '@/lib/useUrlState';
import { useAuth } from '@/providers/AuthProvider';
import { dispatchWizardAction } from '@/providers/OnboardingProvider';

const CATEGORY_DISPLAY: Record<string, string> = {
  FOOD: 'Food & Dining',
  GROCERIES: 'Groceries',
  TRANSPORT: 'Transport',
  TRAVEL: 'Travel',
  RENT: 'Rent & Housing',
  UTILITIES: 'Utilities',
  ENTERTAINMENT: 'Entertainment',
  SUBSCRIPTIONS: 'Subscriptions',
  SHOPPING: 'Shopping',
  HEALTH: 'Health',
};

function suggestCategoryForDescription(description?: string | null): string | null {
  if (!description) return null;
  const tokens = description
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  for (const token of tokens) {
    const match = CATEGORY_LEXICON[token];
    if (match) return match;
  }
  return null;
}

type SpendingTab = 'overview' | 'budgets' | 'expenses' | 'insights';

const SPENDING_TABS = [
  { value: 'overview', label: 'Overview', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
  { value: 'budgets', label: 'Budgets', icon: <PiggyBank className="h-3.5 w-3.5" /> },
  { value: 'expenses', label: 'Expenses', icon: <Receipt className="h-3.5 w-3.5" /> },
  { value: 'insights', label: 'Insights', icon: <Sparkles className="h-3.5 w-3.5" /> },
] as const;

const SPENDING_TAB_VALUES: readonly SpendingTab[] = [
  'overview',
  'budgets',
  'expenses',
  'insights',
];

function toMonthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function getCurrentMonthStart(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

function parseMonthParam(raw: string | null, fallback: Date): Date {
  if (raw && /^\d{4}-(0[1-9]|1[0-2])$/.test(raw)) {
    const [y, m] = raw.split('-').map(Number);
    return new Date(y, m - 1, 1);
  }
  return fallback;
}

function SpendingContent() {
  const searchParams = useSearchParams();
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();

  const currentMonthKey = useMemo(() => toMonthKey(getCurrentMonthStart()), []);
  const urlDefaults = useMemo(
    () => ({ tab: 'overview', month: currentMonthKey }),
    [currentMonthKey],
  );

  const [activeTab, setActiveTab] = useState<SpendingTab>(() =>
    readUrlEnumParam(searchParams, 'tab', SPENDING_TAB_VALUES, 'overview'),
  );
  const [selectedDate, setSelectedDate] = useState<Date>(() =>
    parseMonthParam(searchParams.get('month'), getCurrentMonthStart()),
  );
  const [dismissedRecatMonths, setDismissedRecatMonths] = useState<Record<string, boolean>>({});
  const [applyingRecat, setApplyingRecat] = useState(false);
  const restoredSavedRef = useRef(false);
  const spendingUserId = profile?.id ?? user?.id ?? null;

  const applyUrlState = useCallback((params: { get: (key: string) => string | null }) => {
    setActiveTab(readUrlEnumParam(params, 'tab', SPENDING_TAB_VALUES, 'overview'));
    const nextMonth = parseMonthParam(params.get('month'), getCurrentMonthStart());
    setSelectedDate((prev) => (toMonthKey(prev) === toMonthKey(nextMonth) ? prev : nextMonth));
  }, []);

  useEffect(() => {
    if (!spendingUserId || restoredSavedRef.current) return;
    restoredSavedRef.current = true;
    if (searchParams.has('tab') || searchParams.has('month')) return;
    const saved = loadPageFilters<{ tab?: SpendingTab; month?: string }>(
      'spending',
      spendingUserId,
    );
    if (!saved) return;
    const nextTab =
      saved.tab && SPENDING_TAB_VALUES.includes(saved.tab) ? saved.tab : 'overview';
    const nextMonth = parseMonthParam(saved.month || null, getCurrentMonthStart());
    const nextMonthKey = toMonthKey(nextMonth);
    setActiveTab(nextTab);
    setSelectedDate((prev) => (toMonthKey(prev) === nextMonthKey ? prev : nextMonth));
    if (nextTab !== 'overview' || nextMonthKey !== currentMonthKey) {
      updateUrlParams(
        { tab: nextTab, month: nextMonthKey },
        { mode: 'replace', defaults: urlDefaults },
      );
    }
  }, [spendingUserId, searchParams, currentMonthKey, urlDefaults]);

  useEffect(() => {
    if (!spendingUserId || !restoredSavedRef.current) return;
    savePageFilters('spending', spendingUserId, {
      tab: activeTab,
      month: toMonthKey(selectedDate),
    });
  }, [spendingUserId, activeTab, selectedDate]);

  useEffect(() => {
    applyUrlState(searchParams);
  }, [searchParams, applyUrlState]);

  useEffect(() => {
    const onPopState = () => {
      applyUrlState(new URLSearchParams(window.location.search));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyUrlState]);

  const handleTabChange = useCallback(
    (next: SpendingTab) => {
      setActiveTab(next);
      updateUrlParams({ tab: next }, { mode: 'push', defaults: urlDefaults });
    },
    [urlDefaults],
  );

  const handleMonthChange = useCallback(
    (nextDate: Date) => {
      const normalized = new Date(nextDate.getFullYear(), nextDate.getMonth(), 1);
      setSelectedDate(normalized);
      updateUrlParams(
        { month: toMonthKey(normalized) },
        { mode: 'push', defaults: urlDefaults },
      );
    },
    [urlDefaults],
  );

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
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await dashboardApi.getTrueSpend({ startDate, endDate });
      return normalizeTrueSpend(res.data?.data);
    },
  });

  const prevTrueSpendQuery = useQuery({
    queryKey: ['spending', 'true-spend', prevMonthKey],
    enabled,
    placeholderData: keepPreviousData,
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
    queryKey: ['spending', 'budgets', monthKey],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await budgetApi.list({
        year: selectedDate.getFullYear(),
        month: selectedDate.getMonth() + 1,
      });
      return (Array.isArray(res.data?.data) ? res.data.data : []) as BudgetApiItem[];
    },
  });

  const expensesQuery = useQuery({
    queryKey: ['spending', 'expenses', monthKey],
    enabled,
    placeholderData: keepPreviousData,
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

  const generalExpenses = useMemo(() => {
    const rawExpenses = expensesQuery.data?.items ?? [];
    return rawExpenses.filter(
      (exp) => (exp.category || 'GENERAL').toUpperCase() === 'GENERAL',
    );
  }, [expensesQuery.data?.items]);

  const categorySuggestions = useMemo(() => {
    const matches: Array<{ id: string; category: string; description: string }> = [];
    for (const exp of generalExpenses) {
      const suggested = suggestCategoryForDescription(exp.description);
      if (suggested && exp.id) {
        matches.push({
          id: exp.id,
          category: suggested,
          description: exp.description || 'Expense',
        });
      }
    }
    return matches;
  }, [generalExpenses]);

  const showRecategorizeBanner =
    !expensesQuery.isLoading &&
    !dismissedRecatMonths[monthKey] &&
    generalExpenses.length >= 3;

  const suggestionPreview = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of categorySuggestions) {
      counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([cat, count]) => `${count} ${CATEGORY_DISPLAY[cat] ?? cat.charAt(0) + cat.slice(1).toLowerCase()}`)
      .join(', ');
  }, [categorySuggestions]);

  const handleApplyCategorySuggestions = async () => {
    if (categorySuggestions.length === 0 || applyingRecat) return;
    setApplyingRecat(true);
    try {
      const results = await Promise.allSettled(
        categorySuggestions.map((item) =>
          expenseApi.update(item.id, { category: item.category }),
        ),
      );
      const updated = results.filter((r) => r.status === 'fulfilled').length;
      if (updated > 0) {
        triggerDataRefresh({ type: 'expense' });
        void queryClient.invalidateQueries({ queryKey: ['spending'] });
        void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        showToast(
          `Recategorized ${updated} ${updated === 1 ? 'bill' : 'bills'}.`,
          'success',
        );
      } else {
        showToast('Could not update bill categories.', 'error');
      }
    } finally {
      setApplyingRecat(false);
    }
  };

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
              onChange={handleMonthChange}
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
              handleTabChange(next);
              dispatchWizardAction('spending_explore');
            }}
            size="sm"
            fullWidthOnMobile
            aria-label="Spending views"
          />
        </div>

        {showRecategorizeBanner ? (
          <div className="rounded-xl bg-[#252B2E] border border-[#FFC247]/25 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <Wand2 className="h-4 w-4 text-[#FFC247] shrink-0" />
              <div className="min-w-0 text-xs sm:text-[13px] text-[#F3F4F6]">
                <span className="font-semibold">
                  Recategorize {generalExpenses.length} bills
                </span>
                <span className="text-[#B6C2BB] ml-1.5">
                  {categorySuggestions.length > 0
                    ? `${categorySuggestions.length} matched (${suggestionPreview})`
                    : 'Currently set to General'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {categorySuggestions.length > 0 ? (
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  loading={applyingRecat}
                  onClick={() => void handleApplyCategorySuggestions()}
                >
                  Apply suggestions
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="xs"
                  onClick={() => handleTabChange('expenses')}
                >
                  Review bills
                </Button>
              )}
              <button
                type="button"
                aria-label="Dismiss recategorize banner"
                onClick={() =>
                  setDismissedRecatMonths((prev) => ({ ...prev, [monthKey]: true }))
                }
                className="h-7 w-7 rounded-md flex items-center justify-center text-[#8A978F] hover:text-[#F3F4F6] hover:bg-white/[0.06] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}

        {activeTab === 'overview' ? (
          (trueSpendQuery.isLoading && !trueSpendQuery.data) ||
          (expensesQuery.isLoading && !expensesQuery.data) ||
          (budgetsQuery.isLoading && !budgetsQuery.data) ? (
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
            <div
              className={
                (trueSpendQuery.isPlaceholderData || expensesQuery.isPlaceholderData) &&
                (trueSpendQuery.isFetching || expensesQuery.isFetching)
                  ? 'opacity-65 transition-opacity duration-150'
                  : 'transition-opacity duration-150'
              }
            >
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
                onSwitchTab={handleTabChange}
              />
            </div>
          )
        ) : null}

        {activeTab === 'budgets' ? (
          budgetsQuery.isLoading && !budgetsQuery.data ? (
            <CardGridSkeleton cards={4} />
          ) : budgetsQuery.isError ? (
            <ErrorState
              title="Unable to load budgets"
              message="Could not fetch your active category spending caps."
              onRetry={() => void budgetsQuery.refetch()}
              retrying={budgetsQuery.isRefetching}
            />
          ) : (
            <div
              className={
                budgetsQuery.isPlaceholderData && budgetsQuery.isFetching
                  ? 'opacity-65 transition-opacity duration-150'
                  : 'transition-opacity duration-150'
              }
            >
              <SpendingBudgetsTab budgets={budgets} monthName={monthName} />
            </div>
          )
        ) : null}

        {activeTab === 'expenses' ? (
          expensesQuery.isLoading && !expensesQuery.data ? (
            <ListRowsSkeleton rows={6} />
          ) : expensesQuery.isError ? (
            <ErrorState
              title="Unable to load expenses"
              message="Could not fetch your expenses for this month."
              onRetry={() => void expensesQuery.refetch()}
              retrying={expensesQuery.isRefetching}
            />
          ) : (
            <div
              className={
                expensesQuery.isPlaceholderData && expensesQuery.isFetching
                  ? 'opacity-65 transition-opacity duration-150'
                  : 'transition-opacity duration-150'
              }
            >
              <SpendingExpensesTab transactions={transactions} monthName={monthName} />
            </div>
          )
        ) : null}

        {activeTab === 'insights' ? (
          (expensesQuery.isLoading && !expensesQuery.data) ||
          (leaksQuery.isLoading && !leaksQuery.data) ? (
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
            <div
              className={
                expensesQuery.isPlaceholderData && expensesQuery.isFetching
                  ? 'opacity-65 transition-opacity duration-150'
                  : 'transition-opacity duration-150'
              }
            >
              <SpendingInsightsTab
                transactions={transactions}
                leaks={leaksQuery.data}
                monthName={monthName}
              />
            </div>
          )
        ) : null}
      </div>
    </AppLayout>
  );
}

export default function SpendingPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <div className="space-y-4 sm:space-y-5">
            <PageHeaderSkeleton />
            <ChartPanelSkeleton heightClass="h-44" />
            <ListRowsSkeleton rows={4} />
          </div>
        </AppLayout>
      }
    >
      <SpendingContent />
    </Suspense>
  );
}
