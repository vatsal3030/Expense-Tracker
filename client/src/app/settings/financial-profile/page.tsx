'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Calendar,
  Check,
  Flame,
  HeartPulse,
  PauseCircle,
  PlayCircle,
  Plus,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatStrip } from '@/components/ui/StatStrip';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  CardGridSkeleton,
  StatStripSkeleton,
} from '@/components/ui/Skeletons';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import CategoryIcon from '@/components/common/CategoryIcon';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { financeApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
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
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';

type BudgetTone = 'GENTLE' | 'STRAIGHT' | 'ROAST';

interface FixedBill {
  id: string;
  name: string;
  amount: string;
  dueDay: number;
  category: string;
  isAutoPaid: boolean;
}

interface FinanceProfilePayload {
  profile: {
    monthlyIncome: string;
    budgetCycleDay: number;
    savingsGoalRate: number;
    budgetTone: BudgetTone;
    tonePausedUntil?: string | null;
    morningBriefTime?: string;
    nightlyVerdictTime?: string;
  } | null;
  fixedBills: FixedBill[];
}

const TONE_OPTIONS: Array<{
  id: BudgetTone;
  label: string;
  desc: string;
}> = [
  {
    id: 'GENTLE',
    label: 'Gentle (Default)',
    desc: 'Encouraging, supportive phrasing with smooth carry-over guidance.',
  },
  {
    id: 'STRAIGHT',
    label: 'Straight',
    desc: 'Objective financial telemetry without emotional commentary.',
  },
  {
    id: 'ROAST',
    label: 'Roast (Opt-In)',
    desc: 'Playful reality checks on impulse snacks and discretionary splurges.',
  },
];

export default function FinancialProfilePage() {
  const { user } = useAuth();
  const [hydrated, setHydrated] = useState(false);

  const [monthlyIncome, setMonthlyIncome] = useState<string>('60000');
  const [budgetCycleDay, setBudgetCycleDay] = useState<number>(1);
  const [savingsGoalRate, setSavingsGoalRate] = useState<number>(20);
  const [budgetTone, setBudgetTone] = useState<BudgetTone>('GENTLE');
  const [tonePausedUntil, setTonePausedUntil] = useState<string | null>(null);
  const [morningBriefTime, setMorningBriefTime] = useState<string>('08:30');
  const [nightlyVerdictTime, setNightlyVerdictTime] = useState<string>('21:30');

  const [fixedBills, setFixedBills] = useState<FixedBill[]>([]);
  const [newBillName, setNewBillName] = useState('');
  const [newBillAmount, setNewBillAmount] = useState('');
  const [newBillDueDay, setNewBillDueDay] = useState(1);
  const [newBillCategory, setNewBillCategory] = useState('RENT');
  const [savedSnapshot, setSavedSnapshot] = useState('');

  const userKey = user?.id ?? null;
  const draftKey = useMemo(() => buildDraftKey('finance_profile', userKey), [userKey]);
  const currentConfigSnapshot = JSON.stringify({
    monthlyIncome,
    budgetCycleDay,
    savingsGoalRate,
    budgetTone,
    morningBriefTime,
    nightlyVerdictTime,
  });
  const isProfileDirty = hydrated && Boolean(savedSnapshot) && currentConfigSnapshot !== savedSnapshot;
  const hasUnsavedInputs =
    isProfileDirty || newBillName.trim().length > 0 || newBillAmount.trim().length > 0;

  useDebouncedScopedDraft({
    storageKey: draftKey,
    userKey,
    data: {
      monthlyIncome,
      budgetCycleDay,
      savingsGoalRate,
      budgetTone,
      morningBriefTime,
      nightlyVerdictTime,
      newBillName,
      newBillAmount,
      newBillDueDay,
      newBillCategory,
    },
    enabled: hydrated && hasUnsavedInputs,
  });
  useUnsavedChangesWarning(hasUnsavedInputs);

  const profileQuery = useQuery<FinanceProfilePayload>({
    queryKey: ['finance', 'profile'],
    enabled: Boolean(user),
    queryFn: async () => {
      const res = await financeApi.getProfile();
      return (res.data?.data ?? {
        profile: null,
        fixedBills: [],
      }) as FinanceProfilePayload;
    },
  });

  useEffect(() => {
    if (hydrated || !profileQuery.data) return;
    const { profile, fixedBills: bills } = profileQuery.data;
    const baseIncome = profile?.monthlyIncome || '60000';
    const baseCycle = profile?.budgetCycleDay || 1;
    const baseSavings = profile?.savingsGoalRate ?? 20;
    const baseTone = profile?.budgetTone || 'GENTLE';
    const baseMorning = profile?.morningBriefTime || '08:30';
    const baseNightly = profile?.nightlyVerdictTime || '21:30';

    const baselineSnap = JSON.stringify({
      monthlyIncome: baseIncome,
      budgetCycleDay: baseCycle,
      savingsGoalRate: baseSavings,
      budgetTone: baseTone,
      morningBriefTime: baseMorning,
      nightlyVerdictTime: baseNightly,
    });
    setSavedSnapshot(baselineSnap);

    const restored = readScopedDraft<{
      monthlyIncome?: string;
      budgetCycleDay?: number;
      savingsGoalRate?: number;
      budgetTone?: BudgetTone;
      morningBriefTime?: string;
      nightlyVerdictTime?: string;
      newBillName?: string;
      newBillAmount?: string;
      newBillDueDay?: number;
      newBillCategory?: string;
    }>(draftKey, userKey);

    setMonthlyIncome(restored?.data?.monthlyIncome ?? baseIncome);
    setBudgetCycleDay(restored?.data?.budgetCycleDay ?? baseCycle);
    setSavingsGoalRate(restored?.data?.savingsGoalRate ?? baseSavings);
    setBudgetTone(restored?.data?.budgetTone ?? baseTone);
    setTonePausedUntil(profile?.tonePausedUntil || null);
    setMorningBriefTime(restored?.data?.morningBriefTime ?? baseMorning);
    setNightlyVerdictTime(restored?.data?.nightlyVerdictTime ?? baseNightly);
    if (restored?.data?.newBillName) setNewBillName(restored.data.newBillName);
    if (restored?.data?.newBillAmount) setNewBillAmount(restored.data.newBillAmount);
    if (restored?.data?.newBillDueDay) setNewBillDueDay(restored.data.newBillDueDay);
    if (restored?.data?.newBillCategory) setNewBillCategory(restored.data.newBillCategory);

    if (Array.isArray(bills)) {
      setFixedBills(bills);
    }
    setHydrated(true);
  }, [hydrated, profileQuery.data, draftKey, userKey]);

  const parsedIncome = Math.max(0, parseFloat(monthlyIncome) || 0);
  const totalFixed = useMemo(
    () =>
      fixedBills.reduce((acc, curr) => acc + (parseFloat(curr.amount) || 0), 0),
    [fixedBills],
  );
  const savingsAmount = (parsedIncome * savingsGoalRate) / 100;
  const discretionaryPool = Math.max(
    0,
    parsedIncome - totalFixed - savingsAmount,
  );
  const estimatedDaily = Math.round(discretionaryPool / 30);
  const isTonePaused = Boolean(
    tonePausedUntil && new Date(tonePausedUntil) > new Date(),
  );

  const saveProfileMutation = useMutation({
    mutationFn: async (vars: { idempotencyKey: string }) => {
      if (parsedIncome <= 0) {
        throw new Error('Monthly income must be greater than ₹0.');
      }
      return financeApi.updateProfile(
        {
          monthlyIncome: parsedIncome,
          budgetCycleDay,
          savingsGoalRate,
          budgetTone,
          morningBriefTime,
          nightlyVerdictTime,
        },
        idempotencyConfig(vars.idempotencyKey),
      );
    },
    onSuccess: () => {
      setSavedSnapshot(currentConfigSnapshot);
      clearScopedDraft(draftKey);
      void invalidateAppQueries([
        ['finance'],
        ['pulse'],
        ['spending'],
        ['dashboard'],
      ]);
      triggerDataRefresh({ type: 'all' });
      showToast(
        'Financial profile & Safe-to-Spend allowance updated.',
        'success',
      );
    },
    onError: (err: unknown, vars) => {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ||
        (err instanceof Error ? err.message : 'Failed to update profile.');
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => saveProfileMutation.mutate(vars),
        },
      });
    },
  });

  const addBillMutation = useMutation({
    mutationFn: async (draft: {
      name: string;
      amount: number;
      dueDay: number;
      category: string;
      tempId: string;
      idempotencyKey: string;
    }) => {
      const res = await financeApi.createFixedBill(
        {
          name: draft.name,
          amount: draft.amount,
          dueDay: draft.dueDay,
          category: draft.category,
        },
        idempotencyConfig(draft.idempotencyKey),
      );
      return res.data?.data as FixedBill;
    },
    onMutate: (draft) => {
      const prevBills = fixedBills;
      const prevName = newBillName;
      const prevAmount = newBillAmount;
      const optimistic: FixedBill = {
        id: draft.tempId,
        name: draft.name,
        amount: String(draft.amount),
        dueDay: draft.dueDay,
        category: draft.category,
        isAutoPaid: false,
      };
      setFixedBills((prev) => [...prev, optimistic]);
      setNewBillName('');
      setNewBillAmount('');
      return { prevBills, prevName, prevAmount, tempId: draft.tempId };
    },
    onSuccess: (created, _vars, context) => {
      if (created) {
        setFixedBills((prev) =>
          prev.map((b) => (b.id === context?.tempId ? created : b)),
        );
      }
      void invalidateAppQueries([['finance'], ['pulse'], ['spending']]);
      triggerDataRefresh({ type: 'all' });
      showToast(`Added ${created?.name || 'commitment'} to fixed bills.`, 'success');
    },
    onError: (err: unknown, vars, context) => {
      if (context?.prevBills) setFixedBills(context.prevBills);
      if (context?.prevName !== undefined) setNewBillName(context.prevName);
      if (context?.prevAmount !== undefined) setNewBillAmount(context.prevAmount);
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ||
        (err instanceof Error ? err.message : 'Failed to add fixed bill.');
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => addBillMutation.mutate(vars),
        },
      });
    },
  });

  const deleteBillMutation = useMutation({
    mutationFn: async (vars: {
      id: string;
      name: string;
      snapshot?: FixedBill;
      idempotencyKey: string;
    }) =>
      financeApi.deleteFixedBill(
        vars.id,
        idempotencyConfig(vars.idempotencyKey),
      ),
    onMutate: (variables) => {
      const prevBills = fixedBills;
      setFixedBills((prev) => prev.filter((b) => b.id !== variables.id));
      return { prevBills };
    },
    onSuccess: (_, variables) => {
      void invalidateAppQueries([['finance'], ['pulse'], ['spending']]);
      triggerDataRefresh({ type: 'all' });
      const snap = variables.snapshot;
      if (snap) {
        toastWithUndo(
          `Removed ${variables.name} from fixed bills.`,
          () =>
            addBillMutation.mutate({
              name: snap.name,
              amount: parseFloat(snap.amount) || 0,
              dueDay: snap.dueDay,
              category: snap.category,
              tempId: `temp-bill-${Date.now()}`,
              idempotencyKey: createIdempotencyKey('fixed-bill'),
            }),
          { severity: 'info', durationMs: 5000 },
        );
      } else {
        showToast(`Removed ${variables.name} from fixed bills.`, 'info');
      }
    },
    onError: (err: unknown, vars, context) => {
      if (context?.prevBills) setFixedBills(context.prevBills);
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Failed to remove fixed bill.';
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => deleteBillMutation.mutate(vars),
        },
      });
    },
  });

  const toggleToneMutation = useMutation({
    mutationFn: async (vars: {
      currentlyPaused: boolean;
      idempotencyKey: string;
    }) => {
      const cfg = idempotencyConfig(vars.idempotencyKey);
      if (vars.currentlyPaused) {
        await financeApi.resumeTone(cfg);
        return null;
      }
      const res = await financeApi.pauseTone(cfg);
      return (
        (res.data?.data?.tonePausedUntil as string | undefined) ||
        new Date(Date.now() + 7 * 86400000).toISOString()
      );
    },
    onMutate: ({ currentlyPaused }) => {
      const prevPausedUntil = tonePausedUntil;
      const optimisticUntil = currentlyPaused
        ? null
        : new Date(Date.now() + 7 * 86400000).toISOString();
      setTonePausedUntil(optimisticUntil);
      return { prevPausedUntil };
    },
    onSuccess: (nextPausedUntil) => {
      setTonePausedUntil(nextPausedUntil);
      void invalidateAppQueries([['finance'], ['pulse']]);
      showToast(
        nextPausedUntil
          ? 'Roast tone paused for 7 days. Gentle tone active.'
          : 'Tone resumed to your active selection.',
        nextPausedUntil ? 'info' : 'success',
      );
    },
    onError: (err: unknown, vars, context) => {
      if (context) setTonePausedUntil(context.prevPausedUntil);
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Failed to update tone pause status.';
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => toggleToneMutation.mutate(vars),
        },
      });
    },
  });

  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto space-y-5 pb-12">
        <PageHeader
          backHref="/settings"
          backLabel="Settings"
          title="Financial Profile & Safe-to-Spend"
          subtitle="Configure monthly take-home income, fixed commitments, savings goals, and Daily Pulse verdict tone"
          actions={
            <Button
              type="button"
              variant="primary"
              size="sm"
              loading={saveProfileMutation.isPending}
              disabled={saveProfileMutation.isPending}
              onClick={() => {
                if (saveProfileMutation.isPending) return;
                haptic('tick');
                saveProfileMutation.mutate({
                  idempotencyKey: createIdempotencyKey('finance-profile'),
                });
              }}
            >
              <Save className="h-3.5 w-3.5" />
              <span>
                {saveProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
              </span>
            </Button>
          }
        />

        {profileQuery.isLoading ? (
          <div className="space-y-5">
            <StatStripSkeleton columns={3} />
            <CardGridSkeleton cards={2} />
          </div>
        ) : profileQuery.isError ? (
          <ErrorState
            title="Unable to load financial profile"
            message="Could not retrieve your Safe-to-Spend baseline and fixed bills."
            onRetry={() => void profileQuery.refetch()}
            retrying={profileQuery.isRefetching}
          />
        ) : (
          <div className="space-y-5">
            <StatStrip
              columns={4}
              items={[
                {
                  label: 'Daily Safe-to-Spend',
                  value: formatINR(estimatedDaily),
                  hint: '30-day normalized',
                  tone: 'emerald',
                  highlight: true,
                  icon: <Sparkles className="h-3.5 w-3.5 text-[#34D399]" />,
                },
                {
                  label: 'Monthly Income',
                  value: formatINR(parsedIncome),
                },
                {
                  label: `Fixed Bills (${fixedBills.length})`,
                  value: `−${formatINR(totalFixed)}`,
                  tone: 'rose',
                },
                {
                  label: `Savings (${savingsGoalRate}%)`,
                  value: `−${formatINR(Math.round(savingsAmount))}`,
                  tone: 'emerald',
                },
              ]}
            />

            {/* 1. Income & Cycle Day */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wallet className="h-4 w-4 text-[#34D399]" />
                  <span>1. Monthly Income &amp; Salary Cycle</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="fp-income"
                    className="block text-xs font-medium text-[#A1A1AA]"
                  >
                    Net Monthly Income (Take-home ₹)
                  </label>
                  <Input
                    id="fp-income"
                    type="number"
                    min="1"
                    value={monthlyIncome}
                    onChange={(e) => setMonthlyIncome(e.target.value)}
                    placeholder="60000"
                    className="font-mono tabular-nums"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="fp-cycle-day"
                    className="block text-xs font-medium text-[#A1A1AA]"
                  >
                    Salary Cycle Reset Day
                  </label>
                  <select
                    id="fp-cycle-day"
                    value={budgetCycleDay}
                    onChange={(e) =>
                      setBudgetCycleDay(parseInt(e.target.value, 10))
                    }
                    className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none"
                  >
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d} className="bg-[#141418]">
                        Day {d} of each month
                      </option>
                    ))}
                  </select>
                </div>
              </CardContent>
            </Card>

            {/* 2. Savings Goal Rate */}
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#34D399]" />
                  <span>2. Monthly Savings Goal</span>
                </CardTitle>
                <Badge variant="emerald" className="tabular-nums">
                  {savingsGoalRate}% ({formatINR(Math.round(savingsAmount))})
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-xs text-[#A1A1AA]">
                  Ring-fenced from your monthly take-home pay before computing daily Safe-to-Spend caps.
                </p>
                <input
                  type="range"
                  min="0"
                  max="60"
                  step="5"
                  value={savingsGoalRate}
                  onChange={(e) =>
                    setSavingsGoalRate(parseInt(e.target.value, 10))
                  }
                  aria-label="Monthly savings percentage"
                  className="w-full accent-[#10B981] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-[#71717A] tabular-nums">
                  <span>0% (No buffer)</span>
                  <span>20% (Recommended)</span>
                  <span>40% (Aggressive)</span>
                  <span>60% (Frugal)</span>
                </div>
              </CardContent>
            </Card>

            {/* 3. Fixed Commitments */}
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#FB7185]" />
                  <span>3. Fixed Commitments</span>
                </CardTitle>
                <span className="text-xs font-semibold text-[#F5F5F7] tabular-nums">
                  Total: {formatINR(totalFixed)}
                </span>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-xs text-[#A1A1AA]">
                  Fixed bills are isolated from discretionary spend so rent or EMIs never deplete your daily allowance twice.
                </p>

                {fixedBills.length === 0 ? (
                  <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-4 text-center text-xs text-[#71717A]">
                    No fixed commitments configured yet.
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                    {fixedBills.map((bill) => (
                      <div
                        key={bill.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#141418] border border-white/[0.08] text-[#34D399]">
                            <CategoryIcon category={bill.category} size={15} />
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#F5F5F7] truncate">
                              {bill.name}
                            </div>
                            <div className="text-[11px] text-[#71717A]">
                              Due day {bill.dueDay} · {bill.category}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-semibold text-[#FB7185] tabular-nums">
                            {formatINR(parseFloat(bill.amount) || 0)}
                          </span>
                          <button
                            type="button"
                            disabled={
                              deleteBillMutation.isPending &&
                              deleteBillMutation.variables?.id === bill.id
                            }
                            onClick={() => {
                              haptic('light');
                              deleteBillMutation.mutate({
                                id: bill.id,
                                name: bill.name,
                                snapshot: bill,
                                idempotencyKey: createIdempotencyKey('fixed-bill-delete'),
                              });
                            }}
                            aria-label={`Remove ${bill.name}`}
                            className="p-1.5 rounded-lg text-[#71717A] hover:text-[#FB7185] hover:bg-[#FB7185]/10 disabled:opacity-40 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
                  <span className="block text-xs font-semibold text-[#F5F5F7]">
                    Add Fixed Commitment
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-4">
                      <Input
                        placeholder="e.g. Rent, WiFi, EMI"
                        value={newBillName}
                        onChange={(e) => setNewBillName(e.target.value)}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        type="number"
                        min="1"
                        placeholder="Amount ₹"
                        value={newBillAmount}
                        onChange={(e) => setNewBillAmount(e.target.value)}
                        className="font-mono tabular-nums"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <select
                        aria-label="Bill due day"
                        value={newBillDueDay}
                        onChange={(e) =>
                          setNewBillDueDay(parseInt(e.target.value, 10))
                        }
                        className="flex h-11 w-full rounded-xl bg-[#141418] px-2.5 text-base sm:text-xs text-[#F5F5F7] border border-white/[0.10] focus:border-[#10B981]/60 focus:outline-none"
                      >
                        {Array.from({ length: 28 }, (_, i) => i + 1).map(
                          (d) => (
                            <option key={d} value={d} className="bg-[#141418]">
                              Day {d}
                            </option>
                          ),
                        )}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <select
                        aria-label="Bill category"
                        value={newBillCategory}
                        onChange={(e) => setNewBillCategory(e.target.value)}
                        className="flex h-11 w-full rounded-xl bg-[#141418] px-2.5 text-base sm:text-xs text-[#F5F5F7] border border-white/[0.10] focus:border-[#10B981]/60 focus:outline-none"
                      >
                        <option value="RENT" className="bg-[#141418]">
                          Rent / Housing
                        </option>
                        <option value="UTILITIES" className="bg-[#141418]">
                          Utilities / WiFi
                        </option>
                        <option value="INVESTMENTS" className="bg-[#141418]">
                          SIP / Investments
                        </option>
                        <option value="INSURANCE" className="bg-[#141418]">
                          Insurance
                        </option>
                        <option value="SUBSCRIPTIONS" className="bg-[#141418]">
                          Subscriptions
                        </option>
                        <option value="GENERAL" className="bg-[#141418]">
                          General Fixed
                        </option>
                      </select>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      loading={addBillMutation.isPending}
                      disabled={addBillMutation.isPending}
                      onClick={() => {
                        if (addBillMutation.isPending) return;
                        const amt = parseFloat(newBillAmount);
                        if (!newBillName.trim() || Number.isNaN(amt) || amt <= 0) {
                          showToast('Enter a valid commitment name and positive amount.', 'error');
                          return;
                        }
                        addBillMutation.mutate({
                          name: newBillName.trim(),
                          amount: amt,
                          dueDay: newBillDueDay,
                          category: newBillCategory,
                          tempId: `temp-bill-${Date.now()}`,
                          idempotencyKey: createIdempotencyKey('fixed-bill'),
                        });
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add Fixed Bill</span>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 4. Daily Pulse & Tone Engine */}
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
                <CardTitle className="flex items-center gap-2">
                  <Flame className="h-4 w-4 text-[#FBBF24]" />
                  <span>4. Daily Pulse &amp; Tone Selection</span>
                </CardTitle>
                {budgetTone === 'ROAST' ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    loading={toggleToneMutation.isPending}
                    disabled={toggleToneMutation.isPending}
                    onClick={() => {
                      if (toggleToneMutation.isPending) return;
                      haptic('tick');
                      toggleToneMutation.mutate({
                        currentlyPaused: isTonePaused,
                        idempotencyKey: createIdempotencyKey('tone-toggle'),
                      });
                    }}
                  >
                    {isTonePaused ? (
                      <>
                        <PlayCircle className="h-3.5 w-3.5 text-[#34D399]" />
                        <span>Resume Tone</span>
                      </>
                    ) : (
                      <>
                        <PauseCircle className="h-3.5 w-3.5 text-[#FBBF24]" />
                        <span>Pause 7 Days</span>
                      </>
                    )}
                  </Button>
                ) : null}
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {TONE_OPTIONS.map((tone) => {
                    const selected = budgetTone === tone.id;
                    return (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() => setBudgetTone(tone.id)}
                        className={cn(
                          'rounded-xl border p-3.5 text-left transition-colors cursor-pointer',
                          selected
                            ? 'bg-[#10B981]/12 border-[#10B981]/45'
                            : 'bg-[#141418] border-white/[0.09] hover:border-white/[0.18]',
                        )}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span
                            className={cn(
                              'text-xs font-semibold',
                              selected ? 'text-[#34D399]' : 'text-[#F5F5F7]',
                            )}
                          >
                            {tone.label}
                          </span>
                          {selected ? (
                            <Check className="h-3.5 w-3.5 text-[#34D399]" />
                          ) : null}
                        </div>
                        <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
                          {tone.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="fp-morning-time"
                      className="block text-xs font-medium text-[#A1A1AA]"
                    >
                      Morning Brief Time
                    </label>
                    <Input
                      id="fp-morning-time"
                      type="time"
                      value={morningBriefTime}
                      onChange={(e) => setMorningBriefTime(e.target.value)}
                      className="tabular-nums"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label
                      htmlFor="fp-nightly-time"
                      className="block text-xs font-medium text-[#A1A1AA]"
                    >
                      Nightly Verdict Time
                    </label>
                    <Input
                      id="fp-nightly-time"
                      type="time"
                      value={nightlyVerdictTime}
                      onChange={(e) => setNightlyVerdictTime(e.target.value)}
                      className="tabular-nums"
                    />
                  </div>
                </div>

                <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3 flex items-start gap-2.5 text-[11px] text-[#A1A1AA]">
                  <HeartPulse className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-[#F5F5F7]">Safety Guarantee:</strong>{' '}
                    Medical, healthcare, rent, and emergency expenditures are exempt from humorous roasting across all tone profiles.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
