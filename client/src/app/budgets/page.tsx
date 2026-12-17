'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  FileText,
  Flame,
  Pencil,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { StatStrip } from '@/components/ui/StatStrip';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  PageHeaderSkeleton,
  StatStripSkeleton,
  CardGridSkeleton,
} from '@/components/ui/Skeletons';
import { Card } from '@/components/ui/card';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Sheet from '@/components/ui/Sheet';
import CategoryIcon from '@/components/common/CategoryIcon';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { budgetApi, exportApi } from '@/lib/api';
import { triggerDataRefresh, useDataRefresh } from '@/lib/events';
import { extractBlobErrorMessage, saveBlobFromResponse } from '@/lib/exportLedger';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { toastWithUndo } from '@/lib/toast';
import { loadPageFilters, readUrlEnumParam, savePageFilters, updateUrlParams } from '@/lib/useUrlState';
import {
  buildDraftKey,
  clearScopedDraft,
  readScopedDraft,
  useDebouncedScopedDraft,
  useUnsavedChangesWarning,
} from '@/lib/useFormDraft';
import { cn, formatINR } from '@/lib/utils';

type BudgetPeriod = 'WEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

interface BudgetRecord {
  id: string;
  category: string;
  amount: number | string;
  currency?: string;
  period: BudgetPeriod;
  alertAt: number;
  spent: number;
  remaining: number;
  percentage: number;
  isOverBudget?: boolean;
  isAlerted?: boolean;
}

interface BurnRateRecord {
  budgetId: string;
  category: string;
  period: BudgetPeriod;
  budgetAmount: number;
  spent: number;
  remaining: number;
  percentage: number;
  remainingDays: number;
  dailySpendRate: number;
  dailySafeSpend: number;
  pacingStatus: 'on_track' | 'ahead' | 'behind' | 'depleted';
  alertMessage: string | null;
}

const CATEGORIES = [
  'FOOD',
  'GROCERIES',
  'TRANSPORT',
  'ENTERTAINMENT',
  'SHOPPING',
  'UTILITIES',
  'RENT',
  'HEALTH',
  'EDUCATION',
  'TRAVEL',
  'SUBSCRIPTIONS',
  'INSURANCE',
  'GIFTS',
  'GENERAL',
  'OTHER',
] as const;

const PERIODS: Array<{ value: BudgetPeriod; label: string }> = [
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'YEARLY', label: 'Yearly' },
];

const CATEGORY_LABELS: Record<string, string> = {
  FOOD: 'Food & Dining',
  GROCERIES: 'Groceries',
  TRANSPORT: 'Transportation',
  ENTERTAINMENT: 'Entertainment',
  SHOPPING: 'Shopping',
  UTILITIES: 'Utilities',
  RENT: 'Rent & Housing',
  HEALTH: 'Healthcare',
  EDUCATION: 'Education',
  TRAVEL: 'Travel',
  SUBSCRIPTIONS: 'Subscriptions',
  INSURANCE: 'Insurance',
  GIFTS: 'Gifts',
  GENERAL: 'General',
  OTHER: 'Other',
};

function formatCategoryName(category?: string | null): string {
  const key = (category || 'GENERAL').toUpperCase();
  return CATEGORY_LABELS[key] || key.charAt(0) + key.slice(1).toLowerCase();
}

function getBudgetVisualState(pct: number): {
  tone: 'emerald' | 'amber' | 'rose';
  badgeVariant: BadgeVariant;
  barClass: string;
  textClass: string;
} {
  if (pct >= 100) {
    return {
      tone: 'rose',
      badgeVariant: 'rose',
      barClass: 'bg-[#FB7185]',
      textClass: 'text-[#FB7185]',
    };
  }
  if (pct > 75) {
    return {
      tone: 'amber',
      badgeVariant: 'amber',
      barClass: 'bg-[#FBBF24]',
      textClass: 'text-[#FBBF24]',
    };
  }
  return {
    tone: 'emerald',
    badgeVariant: 'emerald',
    barClass: 'bg-[#10B981]',
    textClass: 'text-[#34D399]',
  };
}

function getPacingMeta(status: BurnRateRecord['pacingStatus']): {
  label: string;
  variant: BadgeVariant;
} {
  switch (status) {
    case 'ahead':
      return { label: 'Under pace', variant: 'emerald' };
    case 'behind':
      return { label: 'Over pace', variant: 'amber' };
    case 'depleted':
      return { label: 'Depleted', variant: 'rose' };
    default:
      return { label: 'On track', variant: 'secondary' };
  }
}

type BudgetPeriodFilter = 'ALL' | BudgetPeriod;

const PERIOD_FILTER_VALUES: readonly BudgetPeriodFilter[] = [
  'ALL',
  'WEEKLY',
  'MONTHLY',
  'QUARTERLY',
  'YEARLY',
];

const PERIOD_FILTER_OPTIONS = [
  { value: 'ALL' as const, label: 'All' },
  { value: 'WEEKLY' as const, label: 'Weekly' },
  { value: 'MONTHLY' as const, label: 'Monthly' },
  { value: 'QUARTERLY' as const, label: 'Quarterly' },
  { value: 'YEARLY' as const, label: 'Yearly' },
];

const BUDGETS_URL_DEFAULTS = { period: 'ALL' };

function BudgetsContent() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const userKey = profile?.id ?? user?.id ?? null;

  const [selectedPeriod, setSelectedPeriod] = useState<BudgetPeriodFilter>(() =>
    readUrlEnumParam(searchParams, 'period', PERIOD_FILTER_VALUES, 'ALL'),
  );
  const [exportingPdf, setExportingPdf] = useState(false);
  const exportingPdfRef = useRef(false);

  const [sheetMode, setSheetMode] = useState<'create' | 'edit' | null>(null);
  const [editingBudget, setEditingBudget] = useState<BudgetRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BudgetRecord | null>(null);
  const restoredSavedRef = useRef(false);

  useEffect(() => {
    if (!userKey || restoredSavedRef.current) return;
    restoredSavedRef.current = true;
    if (searchParams.has('period')) return;
    const saved = loadPageFilters<{ period?: BudgetPeriodFilter }>('budgets', userKey);
    if (saved?.period && PERIOD_FILTER_VALUES.includes(saved.period) && saved.period !== 'ALL') {
      setSelectedPeriod(saved.period);
      updateUrlParams({ period: saved.period }, { mode: 'replace', defaults: BUDGETS_URL_DEFAULTS });
    }
  }, [userKey, searchParams]);

  useEffect(() => {
    if (!userKey || !restoredSavedRef.current) return;
    savePageFilters('budgets', userKey, { period: selectedPeriod });
  }, [userKey, selectedPeriod]);

  useEffect(() => {
    if (searchParams.has('period')) {
      setSelectedPeriod(readUrlEnumParam(searchParams, 'period', PERIOD_FILTER_VALUES, 'ALL'));
    }
  }, [searchParams]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setSelectedPeriod(readUrlEnumParam(params, 'period', PERIOD_FILTER_VALUES, 'ALL'));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [formCategory, setFormCategory] = useState<string>('FOOD');
  const [formAmount, setFormAmount] = useState<string>('');
  const [formPeriod, setFormPeriod] = useState<BudgetPeriod>('MONTHLY');
  const [formAlertAt, setFormAlertAt] = useState<string>('80');
  const [formError, setFormError] = useState<string>('');

  const draftKey = useMemo(() => buildDraftKey('budget_new', userKey), [userKey]);
  const isCreateDirty = sheetMode === 'create' && formAmount.trim().length > 0;
  useDebouncedScopedDraft({
    storageKey: draftKey,
    userKey,
    data: { formCategory, formAmount, formPeriod, formAlertAt },
    enabled: isCreateDirty,
  });
  useUnsavedChangesWarning(sheetMode !== null && formAmount.trim().length > 0);

  const budgetsQuery = useQuery<BudgetRecord[]>({
    queryKey: ['budgets', 'list', userKey],
    enabled: Boolean(userKey),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await budgetApi.list();
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  const burnRateQuery = useQuery<BurnRateRecord[]>({
    queryKey: ['budgets', 'burn-rate', userKey],
    enabled: Boolean(userKey),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await budgetApi.getBurnRate();
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  useDataRefresh(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ['budgets'] });
    }, [queryClient]),
  );

  const syncAfterMutation = async () => {
    await invalidateAppQueries([['budgets'], ['spending'], ['dashboard']]);
    triggerDataRefresh({ type: 'all' });
  };

  const createMutation = useMutation({
    mutationFn: async (payload: {
      category: string;
      amount: number;
      period: BudgetPeriod;
      alertAt: number;
      tempId: string;
      idempotencyKey: string;
    }) =>
      budgetApi.create(
        {
          category: payload.category,
          amount: payload.amount,
          period: payload.period,
          alertAt: payload.alertAt,
        },
        idempotencyConfig(payload.idempotencyKey),
      ),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ['budgets', 'list', userKey] });
      const previous = queryClient.getQueryData<BudgetRecord[]>(['budgets', 'list', userKey]);
      const optimisticBudget: BudgetRecord = {
        id: payload.tempId,
        category: payload.category,
        amount: payload.amount,
        period: payload.period,
        alertAt: payload.alertAt,
        spent: 0,
        remaining: payload.amount,
        percentage: 0,
      };
      queryClient.setQueryData<BudgetRecord[]>(['budgets', 'list', userKey], (old = []) => [
        optimisticBudget,
        ...old,
      ]);
      setSheetMode(null);
      resetForm();
      clearScopedDraft(draftKey);
      return { previous, tempId: payload.tempId };
    },
    onSuccess: (res, _vars, context) => {
      const created = res.data?.data as BudgetRecord | undefined;
      if (created?.id) {
        queryClient.setQueryData<BudgetRecord[]>(['budgets', 'list', userKey], (old = []) =>
          old.map((b) => (b.id === context?.tempId ? created : b)),
        );
      }
      showToast('Budget cap created.', 'success');
      void syncAfterMutation();
    },
    onError: (err: unknown, vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['budgets', 'list', userKey], context.previous);
      }
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to create budget.';
      setFormError(msg);
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => createMutation.mutate(vars),
        },
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      amount: number;
      period: BudgetPeriod;
      alertAt: number;
      idempotencyKey: string;
    }) =>
      budgetApi.update(
        payload.id,
        {
          amount: payload.amount,
          period: payload.period,
          alertAt: payload.alertAt,
        },
        idempotencyConfig(payload.idempotencyKey),
      ),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ['budgets', 'list', userKey] });
      const previous = queryClient.getQueryData<BudgetRecord[]>(['budgets', 'list', userKey]);
      queryClient.setQueryData<BudgetRecord[]>(['budgets', 'list', userKey], (old = []) =>
        old.map((b) => {
          if (b.id !== payload.id) return b;
          const spent = Number(b.spent || 0);
          const pct = payload.amount > 0 ? Math.round((spent / payload.amount) * 100) : 0;
          return {
            ...b,
            amount: payload.amount,
            period: payload.period,
            alertAt: payload.alertAt,
            remaining: Math.max(0, payload.amount - spent),
            percentage: pct,
          };
        }),
      );
      setSheetMode(null);
      setEditingBudget(null);
      resetForm();
      return { previous };
    },
    onSuccess: () => {
      showToast('Budget updated.', 'success');
      void syncAfterMutation();
    },
    onError: (err: unknown, vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['budgets', 'list', userKey], context.previous);
      }
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to update budget.';
      setFormError(msg);
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => updateMutation.mutate(vars),
        },
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (vars: {
      id: string;
      snapshot?: BudgetRecord;
      idempotencyKey: string;
    }) => budgetApi.delete(vars.id, idempotencyConfig(vars.idempotencyKey)),
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: ['budgets', 'list', userKey] });
      const previous = queryClient.getQueryData<BudgetRecord[]>(['budgets', 'list', userKey]);
      queryClient.setQueryData<BudgetRecord[]>(['budgets', 'list', userKey], (old = []) =>
        old.filter((b) => b.id !== id),
      );
      setDeleteTarget(null);
      return { previous };
    },
    onSuccess: (_res, vars) => {
      const snap = vars.snapshot;
      if (snap) {
        toastWithUndo(
          'Budget deleted.',
          () =>
            createMutation.mutate({
              category: snap.category,
              amount: Number(snap.amount),
              period: snap.period,
              alertAt: snap.alertAt ?? 80,
              tempId: `temp-${Date.now()}`,
              idempotencyKey: createIdempotencyKey('budget'),
            }),
          { severity: 'info', durationMs: 5000 },
        );
      } else {
        showToast('Budget deleted.', 'info');
      }
      void syncAfterMutation();
    },
    onError: (err: unknown, vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['budgets', 'list', userKey], context.previous);
      }
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to delete budget.';
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => deleteMutation.mutate(vars),
        },
      });
    },
  });

  const resetForm = () => {
    setFormCategory('FOOD');
    setFormAmount('');
    setFormPeriod('MONTHLY');
    setFormAlertAt('80');
    setFormError('');
  };

  const openCreateSheet = () => {
    setEditingBudget(null);
    resetForm();
    const restored = readScopedDraft<{
      formCategory?: string;
      formAmount?: string;
      formPeriod?: BudgetPeriod;
      formAlertAt?: string;
    }>(draftKey, userKey);
    if (restored?.data) {
      if (restored.data.formCategory) setFormCategory(restored.data.formCategory);
      if (restored.data.formAmount) setFormAmount(restored.data.formAmount);
      if (restored.data.formPeriod) setFormPeriod(restored.data.formPeriod);
      if (restored.data.formAlertAt) setFormAlertAt(restored.data.formAlertAt);
    }
    setSheetMode('create');
  };

  const openEditSheet = (budget: BudgetRecord) => {
    setEditingBudget(budget);
    setFormCategory(budget.category);
    setFormAmount(String(Number(budget.amount) || ''));
    setFormPeriod(budget.period || 'MONTHLY');
    setFormAlertAt(String(budget.alertAt ?? 80));
    setFormError('');
    setSheetMode('edit');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isMutating) return;
    const parsedAmount = parseFloat(formAmount);
    if (Number.isNaN(parsedAmount) || parsedAmount < 1) {
      setFormError('Budget amount must be at least ₹1.');
      return;
    }
    if (parsedAmount > 10_000_000) {
      setFormError('Budget amount cannot exceed ₹10,000,000.');
      return;
    }
    const parsedAlert = parseInt(formAlertAt, 10);
    if (Number.isNaN(parsedAlert) || parsedAlert < 1 || parsedAlert > 100) {
      setFormError('Alert threshold must be between 1% and 100%.');
      return;
    }

    setFormError('');
    if (sheetMode === 'edit' && editingBudget) {
      updateMutation.mutate({
        id: editingBudget.id,
        amount: parsedAmount,
        period: formPeriod,
        alertAt: parsedAlert,
        idempotencyKey: createIdempotencyKey('budget-update'),
      });
    } else {
      createMutation.mutate({
        category: formCategory,
        amount: parsedAmount,
        period: formPeriod,
        alertAt: parsedAlert,
        tempId: `temp-${Date.now()}`,
        idempotencyKey: createIdempotencyKey('budget'),
      });
    }
  };

  const budgets = useMemo(() => budgetsQuery.data ?? [], [budgetsQuery.data]);
  const visibleBudgets = useMemo(
    () =>
      selectedPeriod === 'ALL'
        ? budgets
        : budgets.filter((b) => b.period === selectedPeriod),
    [budgets, selectedPeriod],
  );
  const burnRateMap = useMemo(() => {
    const map = new Map<string, BurnRateRecord>();
    for (const item of burnRateQuery.data ?? []) {
      map.set(item.budgetId, item);
    }
    return map;
  }, [burnRateQuery.data]);

  const totals = useMemo(() => {
    let cap = 0;
    let spent = 0;
    let alertedCount = 0;

    for (const b of visibleBudgets) {
      const bCap = Number(b.amount || 0);
      const bSpent = Number(b.spent || 0);
      cap += bCap;
      spent += bSpent;
      const pct = bCap > 0 ? Math.round((bSpent / bCap) * 100) : 0;
      if (pct >= (b.alertAt || 80) || bSpent > bCap) {
        alertedCount += 1;
      }
    }

    const remaining = Math.max(0, cap - spent);
    const overBy = Math.max(0, spent - cap);
    return {
      cap: Math.round(cap * 100) / 100,
      spent: Math.round(spent * 100) / 100,
      remaining: Math.round(remaining * 100) / 100,
      overBy: Math.round(overBy * 100) / 100,
      alertedCount,
    };
  }, [visibleBudgets]);

  const handleExportPdf = async () => {
    if (exportingPdfRef.current) return;
    exportingPdfRef.current = true;
    setExportingPdf(true);
    try {
      const res = await exportApi.budgetsPdf();
      await saveBlobFromResponse(
        res.data,
        `owino_budgets_${new Date().toISOString().slice(0, 10)}.pdf`,
        res.headers?.['content-disposition'],
        'application/pdf',
      );
      showToast('Budgets PDF downloaded.', 'success');
    } catch (err: unknown) {
      const msg = await extractBlobErrorMessage(err, 'Failed to export budgets PDF.');
      showToast(msg, 'error');
    } finally {
      exportingPdfRef.current = false;
      setExportingPdf(false);
    }
  };

  const isMutating = createMutation.isPending || updateMutation.isPending;

  const isInitialLoading = budgetsQuery.isLoading && !budgetsQuery.data;

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="Budgets"
          subtitle="Category spending caps, burn-rate pacing, and proactive alerts"
          actions={
            <>
              <HeaderActionButton
                icon={FileText}
                label={exportingPdf ? 'Exporting PDF...' : 'Export PDF'}
                variant="secondary"
                hideLabelOnMobile
                loading={exportingPdf}
                onClick={() => void handleExportPdf()}
              />
              <HeaderActionButton
                icon={Plus}
                label="Create Budget"
                variant="primary"
                hideLabelOnMobile
                onClick={openCreateSheet}
              />
            </>
          }
        />

        {budgets.length > 0 ? (
          <div className="flex justify-start">
            <SegmentedControl
              options={PERIOD_FILTER_OPTIONS}
              value={selectedPeriod}
              onChange={(next) => {
                setSelectedPeriod(next);
                updateUrlParams(
                  { period: next },
                  { mode: 'push', defaults: BUDGETS_URL_DEFAULTS },
                );
              }}
              size="sm"
              fullWidthOnMobile
              aria-label="Filter budgets by cycle period"
            />
          </div>
        ) : null}

        {isInitialLoading ? (
          <div className="space-y-4 sm:space-y-5">
            <StatStripSkeleton columns={3} />
            <CardGridSkeleton cards={4} />
          </div>
        ) : budgetsQuery.isError ? (
          <ErrorState
            title="Unable to load budgets"
            message="We couldn't fetch your category caps and burn rates. Please retry."
            onRetry={() => {
              void budgetsQuery.refetch();
              void burnRateQuery.refetch();
            }}
            retrying={budgetsQuery.isRefetching}
          />
        ) : budgets.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No budgets configured"
            description="Set monthly or weekly spending caps per category to monitor your burn rate and catch overspending early."
            actionLabel="Create Budget"
            onAction={openCreateSheet}
          />
        ) : visibleBudgets.length === 0 ? (
          <EmptyState
            icon={Target}
            tone="neutral"
            compact
            title={`No ${selectedPeriod.toLowerCase()} budgets`}
            description="Create a cap for this cycle period or switch back to all budgets."
            actionLabel="Show all periods"
            onAction={() => {
              setSelectedPeriod('ALL');
              updateUrlParams(
                { period: 'ALL' },
                { mode: 'push', defaults: BUDGETS_URL_DEFAULTS },
              );
            }}
          />
        ) : (
          <>
            <StatStrip
              columns={3}
              items={[
                {
                  label:
                    selectedPeriod === 'ALL'
                      ? 'Total Cap'
                      : `${selectedPeriod.charAt(0) + selectedPeriod.slice(1).toLowerCase()} Cap`,
                  value: formatINR(totals.cap),
                  tone: 'default',
                  icon: <Target className="h-3.5 w-3.5" />,
                  hint: `${visibleBudgets.length} active ${visibleBudgets.length === 1 ? 'category cap' : 'category caps'}`,
                },
                {
                  label: 'Total Spent',
                  value: formatINR(totals.spent),
                  tone: totals.overBy > 0 ? 'rose' : totals.alertedCount > 0 ? 'amber' : 'default',
                  icon: <Flame className="h-3.5 w-3.5 text-[#FBBF24]" />,
                  hint:
                    totals.alertedCount > 0
                      ? `${totals.alertedCount} ${totals.alertedCount === 1 ? 'category' : 'categories'} near or over cap`
                      : 'All categories within threshold',
                },
                {
                  label: totals.overBy > 0 ? 'Over Cap' : 'Remaining',
                  value: totals.overBy > 0 ? formatINR(totals.overBy) : formatINR(totals.remaining),
                  tone: totals.overBy > 0 ? 'rose' : 'emerald',
                  highlight: totals.overBy === 0,
                  hint:
                    totals.cap > 0
                      ? `${Math.min(100, Math.round((totals.spent / totals.cap) * 100))}% of combined cap used`
                      : 'Active pool',
                },
              ]}
            />

            {/* Responsive 2-Column Pure Obsidian Budget Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleBudgets.map((budget) => {
                const cap = Number(budget.amount || 0);
                const spent = Number(budget.spent || 0);
                const pct =
                  cap > 0
                    ? Math.round((spent / cap) * 100)
                    : Number(budget.percentage || 0);
                const clampedPct = Math.min(100, Math.max(0, pct));
                const remaining = Math.max(0, cap - spent);
                const overAmount = Math.max(0, spent - cap);
                const visual = getBudgetVisualState(pct);
                const burn = burnRateMap.get(budget.id);
                const pacing = burn ? getPacingMeta(burn.pacingStatus) : null;

                return (
                  <Card key={budget.id} className="p-4 sm:p-5 space-y-3.5">
                    {/* Card Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                            visual.tone === 'rose'
                              ? 'bg-[#FB7185]/12 border-[#FB7185]/30 text-[#FB7185]'
                              : visual.tone === 'amber'
                                ? 'bg-[#FBBF24]/12 border-[#FBBF24]/30 text-[#FBBF24]'
                                : 'bg-[#10B981]/12 border-[#10B981]/30 text-[#34D399]',
                          )}
                        >
                          <CategoryIcon category={budget.category} size={18} />
                        </div>
                        <div className="min-w-0">
                          <h2 className="text-sm sm:text-[15px] font-semibold text-[#F3F4F6] truncate">
                            {formatCategoryName(budget.category)}
                          </h2>
                          <p className="text-xs text-[#778187] capitalize">
                            {budget.period.toLowerCase()} · Alert at {budget.alertAt}%
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Badge variant={visual.badgeVariant} className="tabular-nums mr-1">
                          {pct}% used
                        </Badge>
                        <button
                          type="button"
                          onClick={() => openEditSheet(budget)}
                          aria-label={`Edit ${formatCategoryName(budget.category)} budget`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A9AD] hover:text-[#F3F4F6] hover:bg-white/[0.06] transition-colors cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(budget)}
                          aria-label={`Delete ${formatCategoryName(budget.category)} budget`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A9AD] hover:text-[#FB7185] hover:bg-[#FB7185]/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Backlit Progress Meter */}
                    <div className="space-y-2">
                      <div className="flex items-baseline justify-between gap-2 text-xs tabular-nums">
                        <span className="text-[#A1A9AD]">
                          Spent{' '}
                          <strong className="text-sm font-bold text-[#F3F4F6]">
                            {formatINR(spent)}
                          </strong>{' '}
                          <span className="text-[#778187]">/ {formatINR(cap)}</span>
                        </span>
                        <span className={cn('font-semibold', visual.textClass)}>
                          {pct >= 100
                            ? `${formatINR(overAmount)} over`
                            : `${formatINR(remaining)} left`}
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-white/[0.06] border border-white/[0.06] overflow-hidden">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all duration-500',
                            visual.barClass,
                          )}
                          style={{ width: `${clampedPct}%` }}
                        />
                      </div>
                    </div>

                    {/* Burn-Rate Pace Telemetry & Warning */}
                    {burn ? (
                      <div className="rounded-xl bg-[#202427] border border-[#394145]/80 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-4 text-[11px] tabular-nums">
                            <div>
                              <span className="text-[#778187] block">Safe pace</span>
                              <span className="font-semibold text-[#F3F4F6]">
                                {formatINR(burn.dailySafeSpend)}/day
                              </span>
                            </div>
                            <div>
                              <span className="text-[#778187] block">Current rate</span>
                              <span className="font-semibold text-[#A1A9AD]">
                                {formatINR(burn.dailySpendRate)}/day
                              </span>
                            </div>
                            <div>
                              <span className="text-[#778187] block">Remaining</span>
                              <span className="font-semibold text-[#A1A9AD]">
                                {burn.remainingDays}d
                              </span>
                            </div>
                          </div>
                          {pacing ? (
                            <Badge variant={pacing.variant} className="shrink-0">
                              {pacing.label}
                            </Badge>
                          ) : null}
                        </div>

                        {burn.alertMessage ? (
                          <div className="flex items-start gap-1.5 pt-1.5 border-t border-white/[0.06] text-[11px] font-medium text-[#FB7185] leading-snug">
                            <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                            <span>{burn.alertMessage}</span>
                          </div>
                        ) : null}
                      </div>
                    ) : null}
                  </Card>
                );
              })}
            </div>
          </>
        )}

        {/* Create / Edit Budget Sheet */}
        <Sheet
          open={sheetMode !== null}
          onClose={() => {
            if (!isMutating) {
              setSheetMode(null);
              setEditingBudget(null);
              setFormError('');
            }
          }}
          title={
            sheetMode === 'edit' && editingBudget
              ? `Edit ${formatCategoryName(editingBudget.category)} Budget`
              : 'Create Budget'
          }
          subtitle={
            sheetMode === 'edit'
              ? 'Update your spending limit, cycle period, or alert threshold'
              : 'Set a spending cap and proactive warning threshold'
          }
          maxWidth={460}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError ? (
              <div className="flex items-start gap-2 rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/30 px-3.5 py-2.5 text-xs text-[#FB7185]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            ) : null}

            {sheetMode === 'create' ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="budget-category"
                  className="block text-xs font-medium text-[#A1A9AD]"
                >
                  Category
                </label>
                <select
                  id="budget-category"
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="h-11 w-full rounded-xl bg-[#2D3437] border border-[#394145] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none px-3.5 text-sm text-[#F3F4F6]"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {formatCategoryName(cat)}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 rounded-xl bg-[#2D3437] border border-[#394145]/80 px-3.5 py-2.5">
                <CategoryIcon category={formCategory} size={16} className="text-[#34D399]" />
                <span className="text-sm font-medium text-[#F3F4F6]">
                  {formatCategoryName(formCategory)}
                </span>
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="budget-amount"
                className="block text-xs font-medium text-[#A1A9AD]"
              >
                Spending Cap (INR)
              </label>
              <Input
                id="budget-amount"
                type="number"
                min={1}
                max={10000000}
                step="any"
                placeholder="e.g. 12000"
                value={formAmount}
                onChange={(e) => {
                  setFormAmount(e.target.value);
                  setFormError('');
                }}
                required
              />
              <p className="text-[11px] text-[#778187]">Allowed range: ₹1 to ₹1,00,00,000</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="budget-period"
                  className="block text-xs font-medium text-[#A1A9AD]"
                >
                  Cycle Period
                </label>
                <select
                  id="budget-period"
                  value={formPeriod}
                  onChange={(e) => setFormPeriod(e.target.value as BudgetPeriod)}
                  className="h-11 w-full rounded-xl bg-[#2D3437] border border-[#394145] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none px-3.5 text-sm text-[#F3F4F6]"
                >
                  {PERIODS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="budget-alert"
                  className="block text-xs font-medium text-[#A1A9AD]"
                >
                  Alert Threshold (%)
                </label>
                <Input
                  id="budget-alert"
                  type="number"
                  min={1}
                  max={100}
                  value={formAlertAt}
                  onChange={(e) => {
                    setFormAlertAt(e.target.value);
                    setFormError('');
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={isMutating}
                onClick={() => {
                  clearScopedDraft(draftKey);
                  setSheetMode(null);
                  setEditingBudget(null);
                  setFormError('');
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={isMutating}
              >
                {sheetMode === 'edit' ? 'Save Changes' : 'Create Budget'}
              </Button>
            </div>
          </form>
        </Sheet>

        {/* Delete Confirmation Sheet */}
        <Sheet
          open={Boolean(deleteTarget)}
          onClose={() => {
            if (!deleteMutation.isPending) setDeleteTarget(null);
          }}
          title="Delete budget cap?"
          subtitle="Spending history remains intact; only this alert cap is removed."
          maxWidth={420}
        >
          {deleteTarget ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#2D3437] border border-[#394145] p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CategoryIcon
                    category={deleteTarget.category}
                    size={16}
                    className="text-[#FB7185] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F3F4F6] truncate">
                      {formatCategoryName(deleteTarget.category)}
                    </div>
                    <div className="text-xs text-[#778187] capitalize">
                      {deleteTarget.period.toLowerCase()}
                    </div>
                  </div>
                </div>
                <span className="text-sm font-semibold text-[#F3F4F6] tabular-nums shrink-0">
                  {formatINR(Number(deleteTarget.amount || 0))}
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <Button
                  variant="secondary"
                  size="md"
                  disabled={deleteMutation.isPending}
                  onClick={() => setDeleteTarget(null)}
                >
                  Keep Budget
                </Button>
                <Button
                  variant="destructive"
                  size="md"
                  loading={deleteMutation.isPending}
                  onClick={() =>
                    deleteMutation.mutate({
                      id: deleteTarget.id,
                      snapshot: deleteTarget,
                      idempotencyKey: createIdempotencyKey('budget-delete'),
                    })
                  }
                >
                  Delete Budget
                </Button>
              </div>
            </div>
          ) : null}
        </Sheet>
      </div>
    </AppLayout>
  );
}

export default function BudgetsPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <div className="space-y-4 sm:space-y-5">
            <PageHeaderSkeleton />
            <StatStripSkeleton columns={3} />
            <CardGridSkeleton cards={4} />
          </div>
        </AppLayout>
      }
    >
      <BudgetsContent />
    </Suspense>
  );
}
