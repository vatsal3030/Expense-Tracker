'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  ArrowRight,
  Bell,
  Check,
  Flame,
  HeartPulse,
  Lightbulb,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/ErrorState';
import { CardGridSkeleton, StatStripSkeleton } from '@/components/ui/Skeletons';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { formatCategoryLabel } from '@/components/spending/spendingUtils';
import { financeApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';

type PulseTone = 'GENTLE' | 'STRAIGHT' | 'ROAST';

interface BillRow {
  id: string;
  name: string;
  amount: number;
  dueDay: number;
  category: string;
  isPersisted?: boolean;
}

interface FinanceProfilePayload {
  profile: {
    monthlyIncome: string;
    savingsGoalRate: number;
    budgetCycleDay: number;
    budgetTone: PulseTone;
    morningBriefTime?: string;
    nightlyVerdictTime?: string;
    pushEnabled?: boolean;
    emailEnabled?: boolean;
  } | null;
  fixedBills: Array<{
    id: string;
    name: string;
    amount: string;
    dueDay: number;
    category: string;
    isAutoPaid: boolean;
  }>;
}

const CYCLE_DAYS = [1, 5, 10, 15, 20, 25, 28] as const;

const BILL_PRESETS = [
  { name: 'Rent', category: 'RENT', dueDay: 1 },
  { name: 'Broadband Wi-Fi', category: 'UTILITIES', dueDay: 5 },
  { name: 'Electricity', category: 'UTILITIES', dueDay: 10 },
] as const;

const TONE_CARDS: Array<{
  id: PulseTone;
  name: string;
  desc: string;
  sample: string;
  icon: React.ElementType;
}> = [
  {
    id: 'GENTLE',
    name: 'Gentle Encouragement',
    desc: 'Supportive guidance that celebrates rollover savings without judgment.',
    sample: '"Steady pace today. Unspent allowance rolls cleanly into tomorrow."',
    icon: HeartPulse,
  },
  {
    id: 'STRAIGHT',
    name: 'Straight & Objective',
    desc: 'Direct financial telemetry with crisp numbers and daily pace tracking.',
    sample: '"Under daily cap. Discretionary pool remains on pace for your savings goal."',
    icon: ShieldCheck,
  },
  {
    id: 'ROAST',
    name: 'Roast Tone',
    desc: 'Witty reality checks for discretionary splurges. Medical & rent are always excluded.',
    sample: '"Another impulse delivery tap? Your daily cap noticed immediately."',
    icon: Flame,
  },
];

function formatOrdinal(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export default function SafeToSpendSetupPage() {
  const router = useRouter();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [hydrated, setHydrated] = useState(false);

  // Step 1: Income & Savings Target
  const [monthlyIncome, setMonthlyIncome] = useState<string>('');
  const [savingsRate, setSavingsRate] = useState<number>(20);
  const [budgetCycleDay, setBudgetCycleDay] = useState<number>(1);

  // Step 2: Fixed Obligations
  const [bills, setBills] = useState<BillRow[]>([]);
  const [removedBillIds, setRemovedBillIds] = useState<string[]>([]);
  const [newBillName, setNewBillName] = useState('');
  const [newBillAmount, setNewBillAmount] = useState('');
  const [newBillDueDay, setNewBillDueDay] = useState('1');
  const [newBillCategory, setNewBillCategory] = useState('RENT');

  // Step 3: Tone & Delivery Schedule
  const [tone, setTone] = useState<PulseTone>('STRAIGHT');
  const [morningTime, setMorningTime] = useState('08:30');
  const [nightlyTime, setNightlyTime] = useState('21:30');
  const [pushEnabled, setPushEnabled] = useState(true);

  const profileQuery = useQuery({
    queryKey: ['pulse', 'profile'],
    enabled: Boolean(user),
    queryFn: async () => {
      const res = await financeApi.getProfile();
      return (res.data?.data ?? { profile: null, fixedBills: [] }) as FinanceProfilePayload;
    },
  });

  useEffect(() => {
    if (hydrated || !profileQuery.data) return;
    const { profile, fixedBills } = profileQuery.data;

    if (profile) {
      setMonthlyIncome(String(Number(profile.monthlyIncome) || ''));
      setSavingsRate(profile.savingsGoalRate ?? 20);
      setBudgetCycleDay(profile.budgetCycleDay ?? 1);
      setTone(profile.budgetTone ?? 'STRAIGHT');
      setMorningTime(profile.morningBriefTime ?? '08:30');
      setNightlyTime(profile.nightlyVerdictTime ?? '21:30');
      setPushEnabled(profile.pushEnabled ?? true);
    }

    if (Array.isArray(fixedBills)) {
      setBills(
        fixedBills.map((fb) => ({
          id: fb.id,
          name: fb.name,
          amount: Number(fb.amount) || 0,
          dueDay: fb.dueDay,
          category: fb.category || 'GENERAL',
          isPersisted: true,
        })),
      );
    }

    setHydrated(true);
  }, [hydrated, profileQuery.data]);

  const parsedIncome = useMemo(
    () => Math.max(0, parseFloat(monthlyIncome) || 0),
    [monthlyIncome],
  );
  const totalBills = useMemo(
    () => bills.reduce((acc, b) => acc + (b.amount || 0), 0),
    [bills],
  );
  const savingsAmount = useMemo(
    () => (parsedIncome * savingsRate) / 100,
    [parsedIncome, savingsRate],
  );
  const rawDiscretionary = useMemo(
    () => parsedIncome - totalBills - savingsAmount,
    [parsedIncome, totalBills, savingsAmount],
  );
  const monthlyDiscretionary = Math.max(0, rawDiscretionary);
  const dailyAllowance = useMemo(
    () => Math.round(monthlyDiscretionary / 30),
    [monthlyDiscretionary],
  );

  const handleAddBill = () => {
    const trimmedName = newBillName.trim();
    const amount = parseFloat(newBillAmount);
    if (!trimmedName || Number.isNaN(amount) || amount <= 0) {
      showToast({
        message: 'Enter a valid commitment name and positive amount.',
        severity: 'warning',
      });
      return;
    }

    setBills((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}`,
        name: trimmedName,
        amount,
        dueDay: parseInt(newBillDueDay, 10) || 1,
        category: newBillCategory,
        isPersisted: false,
      },
    ]);
    setNewBillName('');
    setNewBillAmount('');
    haptic('tick');
  };

  const handleRemoveBill = (bill: BillRow) => {
    setBills((prev) => prev.filter((b) => b.id !== bill.id));
    if (bill.isPersisted) {
      setRemovedBillIds((prev) => [...prev, bill.id]);
    }
    haptic('tick');
  };

  const saveSetupMutation = useMutation({
    mutationFn: async (vars: { idempotencyKey: string }) => {
      if (parsedIncome <= 0) {
        throw new Error('Monthly take-home income must be greater than ₹0.');
      }

      await financeApi.updateProfile(
        {
          monthlyIncome: parsedIncome,
          savingsGoalRate: savingsRate,
          budgetCycleDay,
          budgetTone: tone,
          morningBriefTime: morningTime,
          nightlyVerdictTime: nightlyTime,
          pushEnabled,
        },
        idempotencyConfig(`${vars.idempotencyKey}:profile`),
      );

      for (const removedId of removedBillIds) {
        await financeApi.deleteFixedBill(
          removedId,
          idempotencyConfig(`${vars.idempotencyKey}:del:${removedId}`),
        );
      }

      const newBills = bills.filter((b) => !b.isPersisted);
      for (const bill of newBills) {
        await financeApi.createFixedBill(
          {
            name: bill.name,
            amount: bill.amount,
            dueDay: bill.dueDay,
            category: bill.category,
            isAutoPaid: true,
          },
          idempotencyConfig(`${vars.idempotencyKey}:bill:${bill.id}`),
        );
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pulse'] });
      queryClient.invalidateQueries({ queryKey: ['spending'] });
      triggerDataRefresh({ type: 'all' });
      showToast({
        message: 'Daily Pulse & Safe-to-Spend activated!',
        severity: 'success',
      });
      router.push(routes.pulse);
    },
    onError: (err: unknown, vars) => {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not save your Safe-to-Spend profile. Please try again.';
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => saveSetupMutation.mutate(vars),
        },
      });
    },
  });

  return (
    <AppLayout>
      <div className="space-y-5">
        <PageHeader
          backHref={routes.pulse}
          backLabel="Daily Pulse"
          title="Safe-to-Spend Setup"
          subtitle={`Step ${step} of 3 · Private income & fixed commitment configuration`}
          actions={
            <div className="flex items-center gap-1.5" aria-label={`Step ${step} of 3`}>
              {([1, 2, 3] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => {
                    if (s === 1 || parsedIncome > 0) setStep(s);
                  }}
                  aria-label={`Go to step ${s}`}
                  className={cn(
                    'h-2 rounded-full transition-all cursor-pointer',
                    s === step
                      ? 'w-7 bg-[#10B981]'
                      : s < step
                        ? 'w-2.5 bg-[#34D399]/60'
                        : 'w-2.5 bg-white/[0.14]',
                  )}
                />
              ))}
            </div>
          }
        />

        {profileQuery.isLoading ? (
          <div className="space-y-5">
            <StatStripSkeleton columns={3} />
            <CardGridSkeleton cards={2} />
          </div>
        ) : profileQuery.isError ? (
          <ErrorState
            title="Unable to load your financial profile"
            message="Could not fetch existing income and fixed commitments."
            onRetry={() => void profileQuery.refetch()}
            retrying={profileQuery.isRefetching}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: 3-Step Form */}
            <div className="lg:col-span-7 space-y-5">
              {/* STEP 1: INCOME & SAVINGS */}
              {step === 1 ? (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#F5F5F7]">
                      Monthly Take-Home Inflow
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-1">
                      Your post-tax monthly earnings. Only visible to you and never shared with groups.
                    </p>
                  </div>

                  <Card className="p-5 space-y-3">
                    <label
                      htmlFor="pulse-monthly-income"
                      className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA] block"
                    >
                      Net Monthly Inflow (₹)
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="text-2xl sm:text-3xl font-bold text-[#71717A]">₹</span>
                      <input
                        id="pulse-monthly-income"
                        type="number"
                        min="0"
                        value={monthlyIncome}
                        onChange={(e) => setMonthlyIncome(e.target.value)}
                        placeholder="65000"
                        className="w-full bg-transparent text-2xl sm:text-3xl font-bold text-[#F5F5F7] placeholder:text-[#52525B] focus:outline-none tabular-nums"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 pt-2 border-t border-white/[0.07] text-[11px] text-[#71717A]">
                      <ShieldCheck className="h-3.5 w-3.5 text-[#34D399] shrink-0" />
                      <span>Stored privately in your financial profile with zero third-party exposure.</span>
                    </div>
                  </Card>

                  <Card className="p-5 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA] block">
                          Target Monthly Savings
                        </span>
                        <span className="text-xs text-[#71717A]">
                          Ring-fenced before computing your daily discretionary budget
                        </span>
                      </div>
                      <span className="text-sm sm:text-base font-bold text-[#34D399] tabular-nums shrink-0">
                        {savingsRate}% ({formatINR(savingsAmount)})
                      </span>
                    </div>

                    <input
                      type="range"
                      min="0"
                      max="50"
                      step="5"
                      value={savingsRate}
                      onChange={(e) => setSavingsRate(parseInt(e.target.value, 10))}
                      aria-label="Target monthly savings percentage"
                      className="w-full accent-[#10B981] cursor-pointer h-2 bg-white/[0.08] rounded-lg"
                    />

                    <div className="flex justify-between text-[11px] text-[#71717A] tabular-nums">
                      <span>0%</span>
                      <span>20% (Recommended)</span>
                      <span>35%</span>
                      <span>50%</span>
                    </div>
                  </Card>

                  <Card className="p-5 flex items-center justify-between gap-3">
                    <div>
                      <label
                        htmlFor="pulse-cycle-day"
                        className="text-sm font-semibold text-[#F5F5F7] block"
                      >
                        Salary Cycle Day
                      </label>
                      <span className="text-xs text-[#A1A1AA]">
                        Day of the month your budget cycle resets
                      </span>
                    </div>
                    <select
                      id="pulse-cycle-day"
                      value={budgetCycleDay}
                      onChange={(e) => setBudgetCycleDay(parseInt(e.target.value, 10))}
                      className="h-10 rounded-xl bg-[#141418] border border-white/[0.12] px-3 text-xs font-medium text-[#F5F5F7] focus:outline-none focus:border-[#10B981]/60"
                    >
                      {CYCLE_DAYS.map((day) => (
                        <option key={day} value={day}>
                          {formatOrdinal(day)} of month
                        </option>
                      ))}
                    </select>
                  </Card>

                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    disabled={parsedIncome <= 0}
                    onClick={() => {
                      haptic('light');
                      setStep(2);
                    }}
                  >
                    <span>Continue to Fixed Bills</span>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}

              {/* STEP 2: FIXED OBLIGATIONS */}
              {step === 2 ? (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#F5F5F7]">
                      Fixed Monthly Obligations
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-1">
                      Expenses due every month (rent, Wi-Fi, EMIs). Ring-fencing them keeps your daily cap purely discretionary.
                    </p>
                  </div>

                  <Card className="overflow-hidden">
                    {bills.length > 0 ? (
                      <div className="divide-y divide-white/[0.07]">
                        {bills.map((bill) => (
                          <div
                            key={bill.id}
                            className="p-4 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <span className="text-sm font-medium text-[#F5F5F7] block truncate">
                                {bill.name}
                              </span>
                              <span className="text-xs text-[#71717A]">
                                Due day {bill.dueDay} · {formatCategoryLabel(bill.category)}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-sm font-semibold text-[#F5F5F7] tabular-nums">
                                {formatINR(bill.amount)}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveBill(bill)}
                                className="p-1.5 rounded-lg text-[#71717A] hover:text-[#FB7185] hover:bg-[#FB7185]/10 transition-colors cursor-pointer"
                                aria-label={`Remove ${bill.name}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-6 text-center text-xs text-[#A1A1AA]">
                        No fixed bills added yet. Add recurring commitments below or continue if none apply.
                      </div>
                    )}
                  </Card>

                  <Card className="p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
                        Add Fixed Commitment
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {BILL_PRESETS.map((preset) => (
                          <button
                            key={preset.name}
                            type="button"
                            onClick={() => {
                              setNewBillName(preset.name);
                              setNewBillCategory(preset.category);
                              setNewBillDueDay(String(preset.dueDay));
                            }}
                            className="px-2.5 py-1 rounded-full bg-[#141418] border border-white/[0.10] text-[11px] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.20] transition-colors cursor-pointer"
                          >
                            + {preset.name}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-5">
                        <Input
                          type="text"
                          value={newBillName}
                          onChange={(e) => setNewBillName(e.target.value)}
                          placeholder="e.g. Apartment Rent"
                          containerClassName="h-10"
                          className="h-10 text-base sm:text-xs"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Input
                          type="number"
                          min="1"
                          value={newBillAmount}
                          onChange={(e) => setNewBillAmount(e.target.value)}
                          placeholder="Amount ₹"
                          containerClassName="h-10"
                          className="h-10 text-base sm:text-xs tabular-nums"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <select
                          value={newBillDueDay}
                          onChange={(e) => setNewBillDueDay(e.target.value)}
                          aria-label="Bill due day"
                          className="w-full h-10 rounded-xl bg-[#141418] border border-white/[0.10] px-2.5 text-base sm:text-xs text-[#F5F5F7] focus:outline-none focus:border-[#10B981]/60"
                        >
                          {CYCLE_DAYS.map((d) => (
                            <option key={d} value={d}>
                              Day {d}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <Button
                          variant="secondary"
                          size="md"
                          className="w-full"
                          onClick={handleAddBill}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          <span>Add</span>
                        </Button>
                      </div>
                    </div>
                  </Card>

                  <Card variant="inset" className="p-4 flex items-center justify-between text-xs">
                    <span className="text-[#A1A1AA]">Total Monthly Fixed Bills</span>
                    <span className="text-sm font-bold text-[#F5F5F7] tabular-nums">
                      {formatINR(totalBills)}
                    </span>
                  </Card>

                  <div className="flex gap-3">
                    <Button variant="secondary" size="lg" onClick={() => setStep(1)}>
                      Back
                    </Button>
                    <Button
                      variant="primary"
                      size="lg"
                      className="flex-1"
                      onClick={() => {
                        haptic('light');
                        setStep(3);
                      }}
                    >
                      <span>Continue to Daily Pulse</span>
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ) : null}

              {/* STEP 3: TONE, SCHEDULE & ACTIVATE */}
              {step === 3 ? (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-[#F5F5F7]">
                      Daily Pulse &amp; Delivery Tone
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-1">
                      Choose how Owino delivers your morning allowance brief and nightly verdict.
                    </p>
                  </div>

                  <div className="space-y-3">
                    {TONE_CARDS.map((t) => {
                      const Icon = t.icon;
                      const isSelected = tone === t.id;
                      return (
                        <Card
                          key={t.id}
                          variant={isSelected ? 'emerald' : 'interactive'}
                          onClick={() => {
                            setTone(t.id);
                            haptic('tick');
                          }}
                          className="p-4 space-y-3"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={cn(
                                  'h-9 w-9 rounded-xl border flex items-center justify-center shrink-0',
                                  isSelected
                                    ? 'bg-[#10B981]/15 border-[#10B981]/35 text-[#34D399]'
                                    : 'bg-[#141418] border-white/[0.10] text-[#A1A1AA]',
                                )}
                              >
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <span className="text-sm font-semibold text-[#F5F5F7] block">
                                  {t.name}
                                </span>
                                <span className="text-xs text-[#A1A1AA]">{t.desc}</span>
                              </div>
                            </div>

                            <div
                              className={cn(
                                'h-5 w-5 rounded-full border flex items-center justify-center shrink-0',
                                isSelected
                                  ? 'bg-[#10B981] border-[#10B981] text-[#04110B]'
                                  : 'border-white/[0.16]',
                              )}
                            >
                              {isSelected ? <Check className="h-3 w-3 stroke-[3]" /> : null}
                            </div>
                          </div>

                          <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.07] p-2.5 text-xs italic text-[#A1A1AA]">
                            {t.sample}
                          </div>
                        </Card>
                      );
                    })}
                  </div>

                  <Card className="p-5 space-y-4">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA] block">
                      Delivery Timings &amp; Alerts
                    </span>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3">
                        <label
                          htmlFor="pulse-morning-time"
                          className="text-[11px] text-[#71717A] block"
                        >
                          Morning Brief
                        </label>
                        <input
                          id="pulse-morning-time"
                          type="time"
                          value={morningTime}
                          onChange={(e) => setMorningTime(e.target.value)}
                          className="w-full bg-transparent text-sm font-semibold text-[#F5F5F7] mt-1 focus:outline-none tabular-nums"
                        />
                      </div>

                      <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3">
                        <label
                          htmlFor="pulse-nightly-time"
                          className="text-[11px] text-[#71717A] block"
                        >
                          Nightly Verdict
                        </label>
                        <input
                          id="pulse-nightly-time"
                          type="time"
                          value={nightlyTime}
                          onChange={(e) => setNightlyTime(e.target.value)}
                          className="w-full bg-transparent text-sm font-semibold text-[#F5F5F7] mt-1 focus:outline-none tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.07]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Bell className="h-4 w-4 text-[#34D399] shrink-0" />
                        <div className="min-w-0">
                          <span className="text-xs font-semibold text-[#F5F5F7] block">
                            Push Notifications
                          </span>
                          <span className="text-[11px] text-[#71717A]">
                            Deliver morning allowance &amp; evening verdict alerts
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={pushEnabled}
                        aria-label="Toggle push notifications"
                        onClick={() => setPushEnabled((v) => !v)}
                        className={cn(
                          'w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer',
                          pushEnabled ? 'bg-[#10B981]' : 'bg-white/[0.14]',
                        )}
                      >
                        <span
                          className={cn(
                            'block w-5 h-5 rounded-full bg-[#060608] transition-transform',
                            pushEnabled ? 'translate-x-[22px]' : 'translate-x-0.5',
                          )}
                        />
                      </button>
                    </div>
                  </Card>

                  {/* Mobile inline waterfall summary before submit */}
                  <Card variant="emerald" className="p-4 lg:hidden flex items-center justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA] block">
                        Calculated Safe-to-Spend
                      </span>
                      <span className="text-2xl font-bold text-[#F5F5F7] tabular-nums">
                        {formatINR(dailyAllowance)}{' '}
                        <span className="text-xs font-normal text-[#A1A1AA]">/ day</span>
                      </span>
                    </div>
                    <Badge variant="emerald">{formatINR(monthlyDiscretionary)} / mo</Badge>
                  </Card>

                  <div className="flex gap-3">
                    <Button variant="secondary" size="lg" onClick={() => setStep(2)}>
                      Back
                    </Button>
                    <Button
                      variant="primary"
                      size="lg"
                      className="flex-1"
                      loading={saveSetupMutation.isPending}
                      onClick={() => {
                        haptic('light');
                        saveSetupMutation.mutate({
                          idempotencyKey: createIdempotencyKey('pulse-setup'),
                        });
                      }}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {saveSetupMutation.isPending
                          ? 'Activating Pulse...'
                          : 'Activate Daily Pulse'}
                      </span>
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Right Column: Sticky Live Waterfall Preview */}
            <div className="lg:col-span-5 hidden lg:block sticky top-24">
              <Card className="p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
                    Live Calculation Preview
                  </span>
                  <Badge variant="emerald">
                    <Sparkles className="h-3 w-3" />
                    <span>Dynamic</span>
                  </Badge>
                </div>

                <Card variant="emerald" className="p-4 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA] block">
                    Calculated Safe-to-Spend
                  </span>
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold text-[#F5F5F7] tabular-nums">
                      {formatINR(dailyAllowance)}
                    </span>
                    <span className="text-xs font-medium text-[#A1A1AA]">/ day</span>
                  </div>
                  <p className="text-[11px] text-[#A1A1AA] pt-1">
                    30-day cycle baseline starting on the {formatOrdinal(budgetCycleDay)} of each month.
                  </p>
                </Card>

                {rawDiscretionary < 0 ? (
                  <div className="rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/30 p-3 text-xs text-[#FBBF24]">
                    Fixed bills and savings exceed income by {formatINR(Math.abs(rawDiscretionary))}. Daily cap will clamp at ₹0 until adjusted.
                  </div>
                ) : null}

                <div className="space-y-2.5 text-xs divide-y divide-white/[0.07]">
                  <div className="flex justify-between items-center pt-1">
                    <span className="text-[#A1A1AA]">Net Monthly Inflow</span>
                    <span className="font-semibold text-[#F5F5F7] tabular-nums">
                      {formatINR(parsedIncome)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-2.5">
                    <span className="text-[#A1A1AA]">Ring-Fenced Bills ({bills.length})</span>
                    <span className="font-semibold text-[#FB7185] tabular-nums">
                      −{formatINR(totalBills)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-2.5">
                    <span className="text-[#A1A1AA]">Savings Goal ({savingsRate}%)</span>
                    <span className="font-semibold text-[#34D399] tabular-nums">
                      −{formatINR(savingsAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-2.5 font-semibold">
                    <span className="text-[#F5F5F7]">Monthly Discretionary Pool</span>
                    <span className="text-sm font-bold text-[#F5F5F7] tabular-nums">
                      {formatINR(monthlyDiscretionary)}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3 text-[11px] text-[#A1A1AA] flex items-start gap-2 leading-relaxed">
                  <Lightbulb className="h-3.5 w-3.5 text-[#FBBF24] shrink-0 mt-0.5" />
                  <span>
                    When you log a variable expense, your Safe-to-Spend deducts your personal share immediately so you always know what remains before midnight.
                  </span>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
