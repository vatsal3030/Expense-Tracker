'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertTriangle,
  Calendar,
  Clock,
  FileText,
  Pencil,
  Play,
  Plus,
  Repeat,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  PageHeaderSkeleton,
  StatStripSkeleton,
  ListRowsSkeleton,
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
import { dispatchWizardAction } from '@/providers/OnboardingProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { exportApi, recurringApi } from '@/lib/api';
import { triggerDataRefresh, useDataRefresh } from '@/lib/events';
import { extractBlobErrorMessage, saveBlobFromResponse } from '@/lib/exportLedger';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { toastWithUndo } from '@/lib/toast';
import {
  buildDraftKey,
  clearScopedDraft,
  readScopedDraft,
  useDebouncedScopedDraft,
  useUnsavedChangesWarning,
} from '@/lib/useFormDraft';
import { cn, formatINR } from '@/lib/utils';

type Frequency = 'DAILY' | 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY' | 'QUARTERLY' | 'YEARLY';

interface RecurringRule {
  id: string;
  description: string;
  amount: number | string;
  currency?: string;
  category: string;
  frequency: Frequency;
  startDate: string;
  endDate?: string | null;
  nextDueDate: string;
  isActive: boolean;
  daysUntilDue?: number;
  isDueSoon?: boolean;
  isOverdue?: boolean;
  totalGenerated?: number;
}

const CATEGORIES = [
  'SUBSCRIPTIONS',
  'RENT',
  'UTILITIES',
  'FOOD',
  'GROCERIES',
  'TRANSPORT',
  'ENTERTAINMENT',
  'SHOPPING',
  'HEALTH',
  'EDUCATION',
  'TRAVEL',
  'INSURANCE',
  'GENERAL',
  'OTHER',
] as const;

const FREQUENCIES: Array<{ value: Frequency; label: string }> = [
  { value: 'DAILY', label: 'Daily' },
  { value: 'WEEKLY', label: 'Weekly' },
  { value: 'BIWEEKLY', label: 'Bi-Weekly' },
  { value: 'MONTHLY', label: 'Monthly' },
  { value: 'QUARTERLY', label: 'Quarterly' },
  { value: 'YEARLY', label: 'Yearly' },
];

function formatCategoryName(cat?: string | null): string {
  const key = (cat || 'GENERAL').toUpperCase();
  return key.charAt(0) + key.slice(1).toLowerCase();
}

function formatFrequencyName(freq?: string | null): string {
  const found = FREQUENCIES.find((f) => f.value === freq);
  return found ? found.label : (freq || 'Monthly');
}

function formatDatePill(dateStr?: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function toInputDate(dateStr?: string | null): string {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function getTodayDateString(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getRuleStatus(rule: RecurringRule): {
  label: string;
  variant: BadgeVariant;
} {
  if (!rule.isActive) return { label: 'Paused', variant: 'secondary' };
  if (rule.isOverdue) return { label: 'Overdue', variant: 'rose' };
  if (rule.isDueSoon) return { label: 'Due Soon', variant: 'amber' };
  return { label: 'Active', variant: 'emerald' };
}

function RecurringContent() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();
  const highlightId = searchParams.get('highlight');
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(highlightId);
  const { user, profile } = useAuth();
  const userKey = profile?.id ?? user?.id ?? null;

  useEffect(() => {
    if (!highlightId) return;
    setActiveHighlightId(highlightId);
    const scrollTimer = setTimeout(() => {
      document.getElementById(`recurring-${highlightId}`)?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 150);
    const fadeTimer = setTimeout(() => setActiveHighlightId(null), 4500);
    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(fadeTimer);
    };
  }, [highlightId]);

  const [sheetMode, setSheetMode] = useState<'create' | 'edit' | null>(null);
  const [editingRule, setEditingRule] = useState<RecurringRule | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecurringRule | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const exportingPdfRef = useRef(false);
  const latestActiveIntentRef = useRef<Map<string, boolean>>(new Map());
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<string>('SUBSCRIPTIONS');
  const [frequency, setFrequency] = useState<Frequency>('MONTHLY');
  const [startDate, setStartDate] = useState<string>(() => getTodayDateString());
  const [endDate, setEndDate] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const draftKey = useMemo(() => buildDraftKey('recurring_new', userKey), [userKey]);
  const isCreateDirty =
    sheetMode === 'create' && (description.trim().length > 0 || amount.trim().length > 0);
  const isSheetDirty =
    sheetMode !== null && (description.trim().length > 0 || amount.trim().length > 0);

  useDebouncedScopedDraft({
    storageKey: draftKey,
    userKey,
    data: { description, amount, category, frequency, startDate, endDate },
    enabled: isCreateDirty,
  });
  useUnsavedChangesWarning(isSheetDirty);

  const rulesQuery = useQuery<RecurringRule[]>({
    queryKey: ['recurring', 'list', userKey],
    enabled: Boolean(userKey),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await recurringApi.list();
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  useDataRefresh(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ['recurring'] });
    }, [queryClient]),
  );

  const scheduleSyncAfterMutation = useCallback(() => {
    if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      void invalidateAppQueries([['recurring'], ['expenses'], ['dashboard'], ['spending']]);
      triggerDataRefresh({ type: 'expense' });
    }, 350);
  }, []);

  const syncAfterMutation = async () => {
    await invalidateAppQueries([['recurring'], ['expenses'], ['dashboard'], ['spending']]);
    triggerDataRefresh({ type: 'expense' });
  };

  const createMutation = useMutation({
    mutationFn: async (payload: {
      description: string;
      amount: number;
      category: string;
      frequency: Frequency;
      startDate: string;
      endDate: string | null;
      tempId: string;
      idempotencyKey: string;
    }) =>
      recurringApi.create(
        {
          description: payload.description,
          amount: payload.amount,
          category: payload.category,
          frequency: payload.frequency,
          startDate: payload.startDate,
          endDate: payload.endDate,
        },
        idempotencyConfig(payload.idempotencyKey),
      ),
    onMutate: async (payload) => {
      await queryClient.cancelQueries({ queryKey: ['recurring', 'list', userKey] });
      const previous = queryClient.getQueryData<RecurringRule[]>(['recurring', 'list', userKey]);
      const optimisticRule: RecurringRule = {
        id: payload.tempId,
        description: payload.description,
        amount: payload.amount,
        category: payload.category,
        frequency: payload.frequency,
        nextDueDate: payload.startDate,
        startDate: payload.startDate,
        endDate: payload.endDate,
        isActive: true,
        isDueSoon: false,
        isOverdue: false,
        totalGenerated: 0,
      };
      queryClient.setQueryData<RecurringRule[]>(['recurring', 'list', userKey], (old = []) => [
        optimisticRule,
        ...old,
      ]);
      setSheetMode(null);
      resetForm();
      clearScopedDraft(draftKey);
      return { previous, tempId: payload.tempId };
    },
    onSuccess: (res, _vars, context) => {
      const created = res.data?.data as RecurringRule | undefined;
      if (created?.id) {
        queryClient.setQueryData<RecurringRule[]>(['recurring', 'list', userKey], (old = []) =>
          old.map((r) => (r.id === context?.tempId ? created : r)),
        );
      }
      showToast('Recurring rule scheduled.', 'success');
      void syncAfterMutation();
    },
    onError: (err: unknown, vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['recurring', 'list', userKey], context.previous);
      }
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to create recurring rule.';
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
      data: {
        description?: string;
        amount?: number;
        category?: string;
        frequency?: Frequency;
        endDate?: string | null;
        isActive?: boolean;
      };
      idempotencyKey: string;
    }) =>
      recurringApi.update(
        payload.id,
        payload.data,
        idempotencyConfig(payload.idempotencyKey),
      ),
    onMutate: async (vars) => {
      dispatchWizardAction('guardrail_explore');
      if (vars.data.isActive !== undefined) {
        latestActiveIntentRef.current.set(vars.id, vars.data.isActive);
      }
      await queryClient.cancelQueries({ queryKey: ['recurring', 'list', userKey] });
      const previous = queryClient.getQueryData<RecurringRule[]>(['recurring', 'list', userKey]);
      queryClient.setQueryData<RecurringRule[]>(['recurring', 'list', userKey], (old = []) =>
        old.map((rule) =>
          rule.id === vars.id
            ? {
                ...rule,
                ...vars.data,
                amount: vars.data.amount ?? rule.amount,
              }
            : rule,
        ),
      );
      if (sheetMode === 'edit') {
        setSheetMode(null);
        setEditingRule(null);
        resetForm();
      }
      return { previous };
    },
    onSuccess: (res, vars) => {
      const updated = res.data?.data as RecurringRule | undefined;
      const latestIntent = latestActiveIntentRef.current.get(vars.id);
      const isStaleToggle =
        vars.data.isActive !== undefined &&
        latestIntent !== undefined &&
        latestIntent !== vars.data.isActive;

      if (updated?.id && !isStaleToggle) {
        queryClient.setQueryData<RecurringRule[]>(['recurring', 'list', userKey], (old = []) =>
          old.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)),
        );
      }
      if (vars.data.isActive !== undefined) {
        if (!isStaleToggle) {
          showToast(
            vars.data.isActive ? 'Recurring rule resumed.' : 'Recurring rule paused.',
            'info',
          );
          scheduleSyncAfterMutation();
        }
      } else {
        showToast('Recurring rule updated.', 'success');
        void syncAfterMutation();
      }
    },
    onError: (err: unknown, vars, context) => {
      const latestIntent = latestActiveIntentRef.current.get(vars.id);
      const isStaleToggle =
        vars.data.isActive !== undefined &&
        latestIntent !== undefined &&
        latestIntent !== vars.data.isActive;
      if (!isStaleToggle && context?.previous) {
        queryClient.setQueryData(['recurring', 'list', userKey], context.previous);
      }
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to update recurring rule.';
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
    onSettled: (_res, _err, vars) => {
      if (vars.data.isActive !== undefined) {
        if (latestActiveIntentRef.current.get(vars.id) === vars.data.isActive) {
          latestActiveIntentRef.current.delete(vars.id);
        }
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (vars: {
      id: string;
      snapshot?: RecurringRule;
      idempotencyKey: string;
    }) => recurringApi.delete(vars.id, idempotencyConfig(vars.idempotencyKey)),
    onMutate: async ({ id }) => {
      await queryClient.cancelQueries({ queryKey: ['recurring', 'list', userKey] });
      const previous = queryClient.getQueryData<RecurringRule[]>(['recurring', 'list', userKey]);
      queryClient.setQueryData<RecurringRule[]>(['recurring', 'list', userKey], (old = []) =>
        old.filter((rule) => rule.id !== id),
      );
      setDeleteTarget(null);
      return { previous };
    },
    onSuccess: (_res, vars) => {
      const snap = vars.snapshot;
      if (snap) {
        toastWithUndo(
          'Recurring rule deleted.',
          () =>
            createMutation.mutate({
              description: snap.description,
              amount: Number(snap.amount),
              category: snap.category,
              frequency: snap.frequency,
              startDate: toInputDate(snap.startDate) || getTodayDateString(),
              endDate: toInputDate(snap.endDate) || null,
              tempId: `temp-${Date.now()}`,
              idempotencyKey: createIdempotencyKey('recurring'),
            }),
          { severity: 'info', durationMs: 5000 },
        );
      } else {
        showToast('Recurring rule deleted.', 'info');
      }
      void syncAfterMutation();
    },
    onError: (err: unknown, vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['recurring', 'list', userKey], context.previous);
      }
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Failed to delete recurring rule.';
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

  const processMutation = useMutation({
    mutationFn: async (vars: { idempotencyKey: string }) =>
      recurringApi.process(idempotencyConfig(vars.idempotencyKey)),
    onSuccess: async (res) => {
      await syncAfterMutation();
      showToast(
        res.data?.message || 'Due recurring expenses processed.',
        'success',
      );
    },
    onError: (err: unknown, vars) => {
      const status = (err as { response?: { status?: number } })?.response?.status;
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        'Unable to process due rules right now.';
      if (status === 403) {
        showToast(
          'Manual batch trigger requires administrator access; scheduled rules auto-run daily.',
          'warning',
        );
      } else {
        haptic('error');
        toast.error(msg, {
          duration: 6000,
          action: {
            label: 'Retry',
            onClick: () => processMutation.mutate(vars),
          },
        });
      }
    },
  });

  const resetForm = () => {
    setDescription('');
    setAmount('');
    setCategory('SUBSCRIPTIONS');
    setFrequency('MONTHLY');
    setStartDate(getTodayDateString());
    setEndDate('');
    setFormError('');
  };

  const openCreateSheet = () => {
    dispatchWizardAction('guardrail_explore');
    setEditingRule(null);
    resetForm();
    const restored = readScopedDraft<{
      description?: string;
      amount?: string;
      category?: string;
      frequency?: Frequency;
      startDate?: string;
      endDate?: string;
    }>(draftKey, userKey);
    if (restored?.data) {
      if (restored.data.description) setDescription(restored.data.description);
      if (restored.data.amount) setAmount(restored.data.amount);
      if (restored.data.category) setCategory(restored.data.category);
      if (restored.data.frequency) setFrequency(restored.data.frequency);
      if (restored.data.startDate) setStartDate(restored.data.startDate);
      if (restored.data.endDate) setEndDate(restored.data.endDate);
    }
    setSheetMode('create');
  };

  const openEditSheet = (rule: RecurringRule) => {
    setEditingRule(rule);
    setDescription(rule.description);
    setAmount(String(Number(rule.amount) || ''));
    setCategory(rule.category || 'SUBSCRIPTIONS');
    setFrequency(rule.frequency || 'MONTHLY');
    setStartDate(toInputDate(rule.startDate) || getTodayDateString());
    setEndDate(toInputDate(rule.endDate));
    setFormError('');
    setSheetMode('edit');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isFormSubmitting) return;
    if (!description.trim()) {
      setFormError('Description is required.');
      return;
    }
    const parsedAmt = parseFloat(amount);
    if (Number.isNaN(parsedAmt) || parsedAmt <= 0) {
      setFormError('Amount must be greater than ₹0.');
      return;
    }
    if (parsedAmt > 10_000_000) {
      setFormError('Amount cannot exceed ₹10,000,000.');
      return;
    }

    setFormError('');
    if (sheetMode === 'edit' && editingRule) {
      updateMutation.mutate({
        id: editingRule.id,
        data: {
          description: description.trim(),
          amount: parsedAmt,
          category,
          frequency,
          endDate: endDate || null,
        },
        idempotencyKey: createIdempotencyKey('recurring-update'),
      });
    } else {
      createMutation.mutate({
        description: description.trim(),
        amount: parsedAmt,
        category,
        frequency,
        startDate: startDate || getTodayDateString(),
        endDate: endDate || null,
        tempId: createIdempotencyKey('temp'),
        idempotencyKey: createIdempotencyKey('recurring'),
      });
    }
  };

  const rules = useMemo(() => rulesQuery.data ?? [], [rulesQuery.data]);

  const stats = useMemo(() => {
    const activeRules = rules.filter((r) => r.isActive);
    const dueSoonCount = rules.filter((r) => r.isActive && r.isDueSoon).length;
    const overdueCount = rules.filter((r) => r.isActive && r.isOverdue).length;

    const totalMonthly = activeRules.reduce((acc, r) => {
      const amt = Number(r.amount || 0);
      switch (r.frequency) {
        case 'DAILY':
          return acc + amt * 30;
        case 'WEEKLY':
          return acc + amt * 4.33;
        case 'BIWEEKLY':
          return acc + amt * 2.17;
        case 'MONTHLY':
          return acc + amt;
        case 'QUARTERLY':
          return acc + amt / 3;
        case 'YEARLY':
          return acc + amt / 12;
        default:
          return acc + amt;
      }
    }, 0);

    return {
      activeCount: activeRules.length,
      totalCount: rules.length,
      totalMonthly: Math.round(totalMonthly * 100) / 100,
      dueSoonCount,
      overdueCount,
    };
  }, [rules]);

  const handleExportPdf = async () => {
    if (exportingPdfRef.current) return;
    exportingPdfRef.current = true;
    setExportingPdf(true);
    try {
      const res = await exportApi.recurringPdf();
      await saveBlobFromResponse(
        res.data,
        `owino_recurring_${new Date().toISOString().slice(0, 10)}.pdf`,
        res.headers?.['content-disposition'],
        'application/pdf',
      );
      showToast('Recurring expenses PDF downloaded.', 'success');
    } catch (err: unknown) {
      const msg = await extractBlobErrorMessage(
        err,
        'Failed to export recurring expenses PDF.',
      );
      showToast(msg, 'error');
    } finally {
      exportingPdfRef.current = false;
      setExportingPdf(false);
    }
  };

  const isFormSubmitting =
    createMutation.isPending || (updateMutation.isPending && sheetMode === 'edit');

  const isInitialLoading = rulesQuery.isLoading && !rulesQuery.data;

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="Recurring Expenses"
          subtitle="Automated schedules for rent, subscriptions, and fixed bills"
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
              {profile?.isAdmin ? (
                <HeaderActionButton
                  icon={Play}
                  label="Run Due Now"
                  variant="secondary"
                  hideLabelOnMobile
                  disabled={processMutation.isPending}
                  onClick={() =>
                    processMutation.mutate({
                      idempotencyKey: createIdempotencyKey('recurring-process'),
                    })
                  }
                />
              ) : null}
              <HeaderActionButton
                icon={Plus}
                label="Add Recurring"
                variant="primary"
                hideLabelOnMobile
                onClick={openCreateSheet}
              />
            </>
          }
        />

        {isInitialLoading ? (
          <div className="space-y-4 sm:space-y-5">
            <StatStripSkeleton columns={3} />
            <ListRowsSkeleton rows={5} />
          </div>
        ) : rulesQuery.isError ? (
          <ErrorState
            title="Unable to load recurring schedules"
            message="We couldn't fetch your automated billing rules right now."
            onRetry={() => void rulesQuery.refetch()}
            retrying={rulesQuery.isRefetching}
          />
        ) : rules.length === 0 ? (
          <EmptyState
            icon={Repeat}
            title="No recurring expenses yet"
            description="Schedule rent, streaming plans, Wi-Fi, and fixed commitments so Owino logs them automatically on due dates."
            actionLabel="Add Recurring"
            onAction={openCreateSheet}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left 8 Columns: Unified Divide-Y Recurring Rules Workbench */}
            <div data-tour="recurring-grid" className="lg:col-span-8">
              <Card className="overflow-hidden">
                <div className="px-4 py-3 border-b border-[#394145] flex items-center justify-between gap-2 bg-[#202427]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Repeat className="h-4 w-4 text-[#34D399] shrink-0" />
                    <span className="text-sm font-semibold text-[#F3F4F6] truncate">
                      Scheduled Commitments
                    </span>
                  </div>
                  <Badge variant="secondary" className="tabular-nums shrink-0">
                    {stats.activeCount} active / {stats.totalCount} total
                  </Badge>
                </div>

                <div className="divide-y divide-[#394145]/75">
                  {rules.map((rule) => {
                    const status = getRuleStatus(rule);
                    const isHighlighted = activeHighlightId === rule.id;

                    return (
                      <div
                        id={`recurring-${rule.id}`}
                        key={rule.id}
                        className={cn(
                          'px-3.5 py-3 sm:px-4 sm:py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all',
                          !rule.isActive && 'opacity-70',
                          isHighlighted && 'bg-[#10B981]/10 ring-1 ring-inset ring-[#10B981]/50',
                        )}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div
                            className={cn(
                              'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                              rule.isActive
                                ? 'bg-[#10B981]/12 border-[#10B981]/30 text-[#34D399]'
                                : 'bg-[#2D3437] border-[#394145] text-[#778187]',
                            )}
                          >
                            <CategoryIcon category={rule.category} size={18} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2 min-w-0">
                              <h2 className="text-sm sm:text-[15px] font-semibold text-[#F3F4F6] truncate">
                                {rule.description}
                              </h2>
                              <Badge variant={status.variant} className="shrink-0">
                                {status.label}
                              </Badge>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#A1A9AD]">
                              <span>
                                {formatFrequencyName(rule.frequency)} ·{' '}
                                {formatCategoryName(rule.category)}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[11px] text-[#778187] tabular-nums">
                                <Calendar className="h-3 w-3 text-[#34D399] shrink-0" />
                                Next: {formatDatePill(rule.nextDueDate)}
                              </span>
                              {rule.totalGenerated && rule.totalGenerated > 0 ? (
                                <span className="text-[11px] text-[#778187] tabular-nums">
                                  · {rule.totalGenerated} logged
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pl-13 sm:pl-0">
                          <span className="text-base sm:text-lg font-bold tracking-[-0.02em] text-[#F3F4F6] tabular-nums">
                            {formatINR(Number(rule.amount || 0))}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={rule.isActive}
                              aria-label={
                                rule.isActive
                                  ? `Pause ${rule.description}`
                                  : `Resume ${rule.description}`
                              }
                              onClick={() =>
                                updateMutation.mutate({
                                  id: rule.id,
                                  data: { isActive: !rule.isActive },
                                  idempotencyKey: createIdempotencyKey('recurring-toggle'),
                                })
                              }
                              className={cn(
                                'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]/60',
                                rule.isActive
                                  ? 'bg-[#087F5B] border-[#10B981]/50'
                                  : 'bg-[#2D3437] border-[#394145]',
                              )}
                            >
                              <span
                                className={cn(
                                  'inline-block h-4 w-4 rounded-full transition-transform duration-200 shadow-sm',
                                  rule.isActive
                                    ? 'translate-x-5 bg-[#F3F4F6]'
                                    : 'translate-x-1 bg-[#A1A9AD]',
                                )}
                              />
                            </button>

                            <button
                              type="button"
                              onClick={() => openEditSheet(rule)}
                              aria-label={`Edit ${rule.description}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A9AD] hover:text-[#F3F4F6] hover:bg-white/[0.06] transition-colors cursor-pointer"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rule)}
                              aria-label={`Delete ${rule.description}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A9AD] hover:text-[#F87171] hover:bg-[#F87171]/10 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            </div>

            {/* Right 4 Columns: Monthly/Annual Run-Rate & Due-Soon Commitments */}
            <div className="lg:col-span-4 space-y-4 order-first lg:order-last">
              <Card variant="emerald" className="p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-[#A1A9AD]">
                    Monthly Run-Rate
                  </span>
                  <TrendingUp className="h-4 w-4 text-[#34D399]" />
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#F3F4F6] tabular-nums">
                    {formatINR(stats.totalMonthly)}
                  </span>
                  <span className="text-xs text-[#34D399] font-medium tabular-nums">
                    ~{formatINR(Math.round(stats.totalMonthly * 12))} / yr
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#394145]/80 text-center">
                  <div className="rounded-lg bg-[#252B2E]/90 border border-[#394145] px-2 py-2">
                    <div className="text-[11px] text-[#A1A9AD]">Active</div>
                    <div className="text-sm font-bold text-[#34D399] tabular-nums mt-0.5">
                      {stats.activeCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#252B2E]/90 border border-[#394145] px-2 py-2">
                    <div className="text-[11px] text-[#A1A9AD]">Due 48h</div>
                    <div className="text-sm font-bold text-[#FBBF24] tabular-nums mt-0.5">
                      {stats.dueSoonCount}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#252B2E]/90 border border-[#394145] px-2 py-2">
                    <div className="text-[11px] text-[#A1A9AD]">Overdue</div>
                    <div
                      className={cn(
                        'text-sm font-bold tabular-nums mt-0.5',
                        stats.overdueCount > 0 ? 'text-[#F87171]' : 'text-[#A1A9AD]',
                      )}
                    >
                      {stats.overdueCount}
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="hidden lg:block p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F3F4F6]">
                    Upcoming Schedule
                  </span>
                  <Clock className="h-3.5 w-3.5 text-[#778187]" />
                </div>
                <div className="divide-y divide-[#394145]/70">
                  {rules
                    .filter((r) => r.isActive)
                    .slice(0, 4)
                    .map((r) => (
                      <div key={r.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 text-xs">
                        <span className="text-[#F3F4F6] font-medium truncate">
                          {r.description}
                        </span>
                        <span className="text-[#A1A9AD] tabular-nums shrink-0">
                          {formatDatePill(r.nextDueDate)}
                        </span>
                      </div>
                    ))}
                  {stats.activeCount === 0 ? (
                    <p className="text-xs text-[#778187] py-1">
                      No active rules running right now.
                    </p>
                  ) : null}
                </div>
              </Card>
            </div>
          </div>
        )}

        {/* Create / Edit Recurring Sheet */}
        <Sheet
          open={sheetMode !== null}
          onClose={() => {
            if (!isFormSubmitting) {
              setSheetMode(null);
              setEditingRule(null);
              setFormError('');
            }
          }}
          title={sheetMode === 'edit' ? 'Edit Recurring Rule' : 'Add Recurring Rule'}
          subtitle="Automatically log fixed commitments on your chosen cadence"
          maxWidth={480}
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {formError ? (
              <div className="flex items-start gap-2 rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/30 px-3.5 py-2.5 text-xs text-[#FB7185]">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div className="space-y-1.5">
              <label
                htmlFor="recurring-description"
                className="block text-xs font-medium text-[#A1A9AD]"
              >
                Description
              </label>
              <Input
                id="recurring-description"
                placeholder="e.g. Flat Rent, Fiber Wi-Fi, Spotify"
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  setFormError('');
                }}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label
                  htmlFor="recurring-amount"
                  className="block text-xs font-medium text-[#A1A9AD]"
                >
                  Amount (INR)
                </label>
                <Input
                  id="recurring-amount"
                  type="number"
                  min={1}
                  step="any"
                  placeholder="e.g. 1500"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    setFormError('');
                  }}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="recurring-frequency"
                  className="block text-xs font-medium text-[#A1A9AD]"
                >
                  Frequency
                </label>
                <select
                  id="recurring-frequency"
                  value={frequency}
                  onChange={(e) => setFrequency(e.target.value as Frequency)}
                  className="h-11 w-full rounded-xl bg-[#2D3437] border border-[#394145] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none px-3.5 text-sm text-[#F3F4F6]"
                >
                  {FREQUENCIES.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="recurring-category"
                className="block text-xs font-medium text-[#A1A9AD]"
              >
                Category
              </label>
              <select
                id="recurring-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-11 w-full rounded-xl bg-[#2D3437] border border-[#394145] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none px-3.5 text-sm text-[#F3F4F6]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {formatCategoryName(cat)}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {sheetMode === 'create' ? (
                <div className="space-y-1.5">
                  <label
                    htmlFor="recurring-start"
                    className="block text-xs font-medium text-[#A1A9AD]"
                  >
                    Start Date
                  </label>
                  <input
                    id="recurring-start"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-11 w-full rounded-xl bg-[#2D3437] border border-[#394145] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none px-3.5 text-sm text-[#F3F4F6] tabular-nums"
                  />
                </div>
              ) : null}

              <div className={cn('space-y-1.5', sheetMode === 'edit' && 'sm:col-span-2')}>
                <label
                  htmlFor="recurring-end"
                  className="block text-xs font-medium text-[#A1A9AD]"
                >
                  End Date (Optional)
                </label>
                <input
                  id="recurring-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-11 w-full rounded-xl bg-[#2D3437] border border-[#394145] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none px-3.5 text-sm text-[#F3F4F6] tabular-nums"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={isFormSubmitting}
                onClick={() => {
                  clearScopedDraft(draftKey);
                  setSheetMode(null);
                  setEditingRule(null);
                  setFormError('');
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                loading={isFormSubmitting}
              >
                {sheetMode === 'edit' ? 'Save Changes' : 'Add Recurring'}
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
          title="Delete recurring rule?"
          subtitle="Previously logged expenses remain in your ledger."
          maxWidth={420}
        >
          {deleteTarget ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-[#2D3437] border border-[#394145] p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#F3F4F6] truncate">
                    {deleteTarget.description}
                  </div>
                  <div className="text-xs text-[#778187]">
                    {formatFrequencyName(deleteTarget.frequency)} · Next{' '}
                    {formatDatePill(deleteTarget.nextDueDate)}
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
                  Keep Rule
                </Button>
                <Button
                  variant="destructive"
                  size="md"
                  loading={deleteMutation.isPending}
                  onClick={() =>
                    deleteMutation.mutate({
                      id: deleteTarget.id,
                      snapshot: deleteTarget,
                      idempotencyKey: createIdempotencyKey('recurring-delete'),
                    })
                  }
                >
                  Delete Rule
                </Button>
              </div>
            </div>
          ) : null}
        </Sheet>
      </div>
    </AppLayout>
  );
}

export default function RecurringPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <div className="space-y-4 sm:space-y-5">
            <PageHeaderSkeleton />
            <StatStripSkeleton columns={3} />
            <ListRowsSkeleton rows={5} />
          </div>
        </AppLayout>
      }
    >
      <RecurringContent />
    </Suspense>
  );
}
