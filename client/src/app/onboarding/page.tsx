'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Check,
  CheckCircle2,
  Coins,
  CreditCard,
  Loader2,
  Mail,
  Phone,
  PiggyBank,
  QrCode,
  Rocket,
  Sparkles,
  User,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  CardGridSkeleton,
  ListRowsSkeleton,
} from '@/components/ui/Skeletons';
import { showToast } from '@/components/feedback/Toast';
import {
  AvatarMonogramBadge,
  AvatarMonogramPicker,
} from '@/components/settings/AvatarMonogramPicker';
import {
  PREFERENCES_STORAGE_KEY,
  isValidAvatarValue,
  loadStoredPreferences,
  sanitizeAvatarUrl,
  type DefaultSplitType,
  type MonogramSwatchId,
} from '@/components/settings/settingsTypes';
import { budgetApi, financeApi, userApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';
import { useOnboarding } from '@/providers/OnboardingProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';

const CURRENCIES = [
  { code: 'INR', label: 'INR (₹) — Indian Rupee' },
  { code: 'USD', label: 'USD ($) — US Dollar' },
  { code: 'EUR', label: 'EUR (€) — Euro' },
  { code: 'GBP', label: 'GBP (£) — British Pound' },
  { code: 'AED', label: 'AED (د.إ) — UAE Dirham' },
  { code: 'CAD', label: 'CAD (C$) — Canadian Dollar' },
  { code: 'AUD', label: 'AUD (A$) — Australian Dollar' },
  { code: 'SGD', label: 'SGD (S$) — Singapore Dollar' },
] as const;

const SPLIT_STRATEGIES: ReadonlyArray<{
  id: DefaultSplitType;
  label: string;
  desc: string;
}> = [
  {
    id: 'EQUAL',
    label: 'Equal Split',
    desc: 'Even division among all involved members (Default)',
  },
  {
    id: 'EXACT',
    label: 'Exact Amounts',
    desc: 'Specify exact monetary sums per participant',
  },
  {
    id: 'PERCENTAGE',
    label: 'Percentage',
    desc: 'Custom percentage shares adding up to 100%',
  },
  {
    id: 'SHARES',
    label: 'Weighted Shares',
    desc: 'Ratio units e.g. 2 shares vs 1 share for unequal consumption',
  },
];

const STEPS = [
  { id: 'identity', label: 'Profile & Identity', icon: User },
  { id: 'contact', label: 'Contact & Currency', icon: Coins },
  { id: 'payments', label: 'Payments & Splits', icon: CreditCard },
  { id: 'budgets', label: 'Budgets & Guardrails', icon: PiggyBank },
  { id: 'ready', label: 'Ready to Launch', icon: Rocket },
] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { user, profile, loading: authLoading, refreshProfile, updateProfileOptimistic } = useAuth();
  const { startTour } = useOnboarding();

  const [currentStep, setCurrentStep] = useState(0);
  const [saving, setSaving] = useState(false);

  const googleAvatar = sanitizeAvatarUrl(
    (user?.user_metadata?.avatar_url as string | undefined) ||
      (user?.user_metadata?.picture as string | undefined) ||
      '',
  );

  const [avatarSwatch, setAvatarSwatch] = useState<MonogramSwatchId>('emerald');
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    avatarUrl: '',
    phone: '',
    email: '',
    currency: 'INR',
    upiId: '',
    defaultSplit: 'EQUAL' as DefaultSplitType,
    enableGreedyDAG: true,
    monthlyIncome: 45000,
    monthlyBudgetCap: 20000,
    budgetTone: 'STRAIGHT' as 'GENTLE' | 'STRAIGHT' | 'ROAST',
    budgetThreshold: 80,
    categoryBudgets: {
      food: 8000,
      groceries: 4000,
      shopping: 5000,
      entertainment: 3000,
    },
  });

  const [upiQrCode, setUpiQrCode] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<
    'idle' | 'checking' | 'available' | 'taken'
  >('idle');

  useEffect(() => {
    const stored = loadStoredPreferences();
    setAvatarSwatch(stored.avatarSwatch || 'emerald');
    setFormData((prev) => ({
      ...prev,
      upiId: stored.upiId || prev.upiId,
      defaultSplit: stored.defaultSplitType || prev.defaultSplit,
      enableGreedyDAG: stored.autoSimplifyDebts ?? prev.enableGreedyDAG,
    }));

    if (!user?.id) return;
    let active = true;
    void Promise.allSettled([userApi.getOnboarding(), financeApi.getProfile()]).then(
      ([onbRes, finRes]) => {
        if (!active) return;
        const survey =
          onbRes.status === 'fulfilled' ? onbRes.value?.data?.data?.survey : null;
        const finProfile =
          finRes.status === 'fulfilled' ? finRes.value?.data?.data?.profile : null;

        setFormData((prev) => ({
          ...prev,
          upiId: survey?.upiVpa || prev.upiId,
          defaultSplit:
            (survey?.preferredSplitType as DefaultSplitType | undefined) || prev.defaultSplit,
          monthlyBudgetCap: Number(survey?.monthlyBudgetTarget) || prev.monthlyBudgetCap,
          monthlyIncome: Number(finProfile?.monthlyIncome) || prev.monthlyIncome,
          budgetTone:
            (finProfile?.budgetTone as 'GENTLE' | 'STRAIGHT' | 'ROAST' | undefined) ||
            (survey?.budgetTone as 'GENTLE' | 'STRAIGHT' | 'ROAST' | undefined) ||
            prev.budgetTone,
        }));
      },
    );
    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(() => {
    if (user || profile) {
      setFormData((prev) => ({
        ...prev,
        name:
          profile?.name ||
          (user?.user_metadata?.full_name as string | undefined) ||
          prev.name,
        email: profile?.email || user?.email || prev.email,
        username:
          profile?.username ||
          prev.username ||
          (user?.email ? user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '') : ''),
        avatarUrl:
          sanitizeAvatarUrl(profile?.avatarUrl) ||
          sanitizeAvatarUrl(user?.user_metadata?.avatar_url as string | undefined) ||
          prev.avatarUrl,
        phone: profile?.phone || prev.phone,
        currency: profile?.defaultCurrency || prev.currency,
      }));
    }
  }, [user, profile]);

  useEffect(() => {
    if (!formData.upiId.trim()) {
      setUpiQrCode('');
      return;
    }
    const upiUrl = `upi://pay?pa=${encodeURIComponent(formData.upiId.trim())}&pn=${encodeURIComponent(
      formData.name || 'Owino User',
    )}&cu=${formData.currency}`;

    QRCode.toDataURL(upiUrl, {
      width: 220,
      margin: 2,
      color: { dark: '#060608', light: '#FFFFFF' },
    })
      .then(setUpiQrCode)
      .catch(() => setUpiQrCode(''));
  }, [formData.upiId, formData.name, formData.currency]);

  useEffect(() => {
    const handle = formData.username.trim().toLowerCase();
    if (!handle || handle === profile?.username?.toLowerCase()) {
      setUsernameStatus('idle');
      return;
    }

    const timer = setTimeout(async () => {
      setUsernameStatus('checking');
      try {
        const res = await userApi.checkUsername(handle);
        setUsernameStatus(res.data?.data?.available ? 'available' : 'taken');
      } catch {
        setUsernameStatus('available');
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [formData.username, profile?.username]);

  const handleSkipInitialOnboarding = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await userApi.saveOnboarding({ completed: true, skipped: true });
      if (user?.id) {
        try {
          localStorage.setItem(`owino_onboarding_done_${user.id}`, '1');
        } catch {}
      }
      showToast('Initial setup skipped — starting interactive tour.', 'info');
      router.push(routes.dashboard);
      setTimeout(() => startTour(0, false), 350);
    } catch {
      router.push(routes.dashboard);
    } finally {
      setSaving(false);
    }
  };

  const handleComplete = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const cleanAvatar = sanitizeAvatarUrl(formData.avatarUrl);
      const validAvatarUrl =
        cleanAvatar && isValidAvatarValue(cleanAvatar) ? cleanAvatar : null;

      const nextPrefs = {
        ...loadStoredPreferences(),
        upiId: formData.upiId.trim(),
        defaultSplitType: formData.defaultSplit,
        autoSimplifyDebts: formData.enableGreedyDAG,
        avatarSwatch,
        budgetAlertThreshold: String(
          [50, 75, 80, 90, 100].includes(formData.budgetThreshold)
            ? formData.budgetThreshold
            : 80,
        ),
      };

      updateProfileOptimistic({
        name: formData.name.trim() || profile?.name || 'Member',
        username: formData.username.trim().toLowerCase() || profile?.username || null,
        avatarUrl: validAvatarUrl,
        phone: formData.phone.trim() || null,
        defaultCurrency: formData.currency,
        preferences: nextPrefs as unknown as Record<string, unknown>,
      });

      await userApi.updateProfile({
        name: formData.name.trim() || undefined,
        username: formData.username.trim().toLowerCase() || undefined,
        avatarUrl: validAvatarUrl,
        phone: formData.phone.trim() || null,
        defaultCurrency: formData.currency,
        preferences: nextPrefs as unknown as Record<string, unknown>,
      });

      const budgetTasks: Array<Promise<unknown>> = [
        financeApi.updateProfile({
          monthlyIncome: Math.max(1, Number(formData.monthlyIncome) || 45000),
          budgetTone: formData.budgetTone,
        }),
      ];

      const catPairs: Array<[string, number]> = [
        ['FOOD', Number(formData.categoryBudgets.food) || 0],
        ['GROCERIES', Number(formData.categoryBudgets.groceries) || 0],
        ['SHOPPING', Number(formData.categoryBudgets.shopping) || 0],
        ['ENTERTAINMENT', Number(formData.categoryBudgets.entertainment) || 0],
      ];
      for (const [cat, amt] of catPairs) {
        if (amt >= 1) {
          budgetTasks.push(
            budgetApi.create({
              category: cat,
              amount: amt,
              period: 'MONTHLY',
              alertAt: Math.min(100, Math.max(1, Number(formData.budgetThreshold) || 80)),
            }),
          );
        }
      }
      await Promise.allSettled(budgetTasks);

      try {
        localStorage.setItem('fairshare_onboarding_completed', 'true');
        localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(nextPrefs));
      } catch {}

      const normalizedSplit =
        formData.defaultSplit === 'EXACT' ||
        formData.defaultSplit === 'PERCENTAGE' ||
        formData.defaultSplit === 'SHARES'
          ? formData.defaultSplit
          : 'EQUAL';

      await userApi.saveOnboarding({
        completed: true,
        preferredSplitType: normalizedSplit,
        upiVpa: formData.upiId.trim(),
        monthlyBudgetTarget: formData.monthlyBudgetCap,
        budgetTone: formData.budgetTone,
        defaultCurrency: formData.currency,
      });

      if (user?.id) {
        try {
          localStorage.setItem(`owino_onboarding_done_${user.id}`, '1');
        } catch {}
      }

      void refreshProfile();
      void invalidateAppQueries([['dashboard'], ['pulse'], ['finance'], ['budgets']]);
      triggerDataRefresh({ type: 'all' });
      showToast('Account setup complete! Explore your workspace with quick quests.', 'success');
      router.push(routes.dashboard);
      if (user?.id) {
        try {
          if (!localStorage.getItem(`fairshare_tour_seen_${user.id}`)) {
            setTimeout(() => startTour(0, false), 400);
          }
        } catch {}
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Could not save all settings. Proceeding to dashboard.';
      showToast(msg, 'error');
      router.push(routes.dashboard);
    } finally {
      setSaving(false);
    }
  };

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      void handleComplete();
    }
  };

  const handleBack = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <AppLayout>
      <div className="max-w-4xl mx-auto space-y-5 pb-12">
        <PageHeader
          title="Welcome to Owino"
          subtitle="Configure your identity, UPI payment rails, currency, and spending guardrails"
          badge={<Badge variant="emerald">Initial Setup</Badge>}
          actions={
            <div className="text-right">
              <div className="text-[11px] font-medium text-[#71717A]">
                Step {currentStep + 1} of {STEPS.length}
              </div>
              <div className="text-xs font-semibold text-[#34D399]">
                {STEPS[currentStep].label}
              </div>
            </div>
          }
        />

        {/* Step Navigation Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            const active = currentStep === idx;
            const passed = currentStep > idx;
            return (
              <button
                key={step.id}
                type="button"
                onClick={() => setCurrentStep(idx)}
                className={cn(
                  'inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border text-xs whitespace-nowrap transition-colors cursor-pointer shrink-0',
                  active
                    ? 'bg-[#10B981] border-[#10B981] text-[#04110B] font-semibold'
                    : passed
                      ? 'bg-[#10B981]/12 border-[#10B981]/35 text-[#34D399] font-medium'
                      : 'bg-[#0D0D10] border-white/[0.09] text-[#A1A1AA] hover:text-[#F5F5F7]',
                )}
              >
                {passed ? (
                  <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                ) : (
                  <Icon className="h-3.5 w-3.5" />
                )}
                <span>{step.label}</span>
              </button>
            );
          })}
        </div>

        {authLoading ? (
          <div className="space-y-4">
            <CardGridSkeleton cards={2} />
            <ListRowsSkeleton rows={3} />
          </div>
        ) : (
          <Card>
            <CardContent className="pt-5 sm:pt-6 space-y-6">
              {/* STEP 1: Profile & Identity */}
              {currentStep === 0 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-lg font-bold text-[#F5F5F7]">
                      Choose Avatar &amp; Handle
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-0.5">
                      Friends and group members recognize you across ledgers and settlements by this name and monogram.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-6 space-y-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="onb-name"
                          className="block text-xs font-medium text-[#A1A1AA]"
                        >
                          Full Display Name
                        </label>
                        <Input
                          id="onb-name"
                          placeholder="e.g. Vatsal Vadgama"
                          value={formData.name}
                          onChange={(e) =>
                            setFormData({ ...formData, name: e.target.value })
                          }
                          leadingIcon={<User className="h-4 w-4" />}
                          required
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <label
                            htmlFor="onb-username"
                            className="block text-xs font-medium text-[#A1A1AA]"
                          >
                            Username / Handle
                          </label>
                          {usernameStatus === 'checking' ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA]">
                              <Loader2 className="h-3 w-3 animate-spin" />
                              Checking
                            </span>
                          ) : usernameStatus === 'available' ? (
                            <Badge variant="emerald">Available</Badge>
                          ) : usernameStatus === 'taken' ? (
                            <Badge variant="rose">Already in use</Badge>
                          ) : null}
                        </div>
                        <Input
                          id="onb-username"
                          placeholder="vatsal_vadgama"
                          value={formData.username}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              username: e.target.value
                                .toLowerCase()
                                .replace(/[^a-z0-9_]/g, ''),
                            })
                          }
                          leadingIcon={<AtSign className="h-4 w-4" />}
                          error={usernameStatus === 'taken'}
                        />
                        <p className="text-[11px] text-[#71717A]">
                          Alphanumeric characters and underscores only.
                        </p>
                      </div>
                    </div>

                    <div className="lg:col-span-6">
                      <AvatarMonogramPicker
                        compact
                        name={formData.name}
                        avatarUrl={formData.avatarUrl}
                        swatch={avatarSwatch}
                        googleAvatarUrl={googleAvatar}
                        onChangeAvatarUrl={(url) =>
                          setFormData({ ...formData, avatarUrl: url })
                        }
                        onChangeSwatch={setAvatarSwatch}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: Contact & Currency */}
              {currentStep === 1 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-lg font-bold text-[#F5F5F7]">
                      Contact &amp; Primary Currency
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-0.5">
                      Used for bilateral friend invites, settlement alerts, and FX conversions.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onb-email"
                        className="block text-xs font-medium text-[#A1A1AA]"
                      >
                        Email Address
                      </label>
                      <Input
                        id="onb-email"
                        value={formData.email}
                        disabled
                        leadingIcon={<Mail className="h-4 w-4" />}
                      />
                      <p className="text-[11px] text-[#71717A]">
                        Bound to your authenticated session.
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="onb-phone"
                        className="block text-xs font-medium text-[#A1A1AA]"
                      >
                        Mobile Phone Number
                      </label>
                      <Input
                        id="onb-phone"
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={formData.phone}
                        onChange={(e) =>
                          setFormData({ ...formData, phone: e.target.value })
                        }
                        leadingIcon={<Phone className="h-4 w-4" />}
                      />
                      <p className="text-[11px] text-[#71717A]">
                        Enables friends to find you by phone number.
                      </p>
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor="onb-currency"
                        className="block text-xs font-medium text-[#A1A1AA]"
                      >
                        Default Primary Currency
                      </label>
                      <select
                        id="onb-currency"
                        value={formData.currency}
                        onChange={(e) =>
                          setFormData({ ...formData, currency: e.target.value })
                        }
                        className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none"
                      >
                        {CURRENCIES.map((c) => (
                          <option
                            key={c.code}
                            value={c.code}
                            className="bg-[#141418]"
                          >
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: Payments & Splits */}
              {currentStep === 2 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-lg font-bold text-[#F5F5F7]">
                      UPI Payment Rails &amp; Split Strategy
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-0.5">
                      Provide your UPI VPA so friends can settle debts instantly by scanning your QR code.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    <div className="lg:col-span-7 space-y-4">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="onb-upi"
                          className="block text-xs font-medium text-[#A1A1AA]"
                        >
                          UPI VPA / ID
                        </label>
                        <Input
                          id="onb-upi"
                          placeholder="yourname@okaxis or 9876543210@paytm"
                          value={formData.upiId}
                          onChange={(e) =>
                            setFormData({ ...formData, upiId: e.target.value })
                          }
                          leadingIcon={<QrCode className="h-4 w-4 text-[#34D399]" />}
                          className="font-mono"
                        />
                      </div>

                      <div className="space-y-2">
                        <span className="block text-xs font-medium text-[#A1A1AA]">
                          Default Split Strategy
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {SPLIT_STRATEGIES.map((strat) => {
                            const selected = formData.defaultSplit === strat.id;
                            return (
                              <button
                                key={strat.id}
                                type="button"
                                onClick={() =>
                                  setFormData({
                                    ...formData,
                                    defaultSplit: strat.id,
                                  })
                                }
                                className={cn(
                                  'rounded-xl border p-3 text-left transition-colors cursor-pointer',
                                  selected
                                    ? 'bg-[#10B981]/12 border-[#10B981]/45'
                                    : 'bg-[#141418] border-white/[0.09] hover:border-white/[0.18]',
                                )}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-[#F5F5F7]">
                                    {strat.label}
                                  </span>
                                  {selected ? (
                                    <Check className="h-3.5 w-3.5 text-[#34D399]" />
                                  ) : null}
                                </div>
                                <p className="text-[11px] text-[#71717A] mt-0.5 leading-snug">
                                  {strat.desc}
                                </p>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#141418] border border-white/[0.09] p-3.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#F5F5F7]">
                            Simplify Group Transfers
                          </div>
                          <p className="text-[11px] text-[#71717A] mt-0.5">
                            Combines overlapping balances into fewer direct payments while keeping totals balanced.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={formData.enableGreedyDAG}
                          aria-label="Toggle simplified group transfers"
                          onClick={() =>
                            setFormData((prev) => ({
                              ...prev,
                              enableGreedyDAG: !prev.enableGreedyDAG,
                            }))
                          }
                          className={cn(
                            'w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer',
                            formData.enableGreedyDAG
                              ? 'bg-[#10B981]'
                              : 'bg-white/[0.14]',
                          )}
                        >
                          <span
                            className={cn(
                              'block w-5 h-5 rounded-full bg-[#060608] transition-transform',
                              formData.enableGreedyDAG
                                ? 'translate-x-[22px]'
                                : 'translate-x-0.5',
                            )}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="lg:col-span-5 rounded-2xl bg-[#0A0A0D] border border-white/[0.08] p-5 flex flex-col items-center justify-center text-center min-h-[240px]">
                      <div className="text-xs font-semibold text-[#F5F5F7] mb-3">
                        Dynamic UPI QR Preview
                      </div>
                      {upiQrCode ? (
                        <div className="rounded-xl bg-white p-2.5 mb-2.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={upiQrCode}
                            alt="UPI QR Preview"
                            className="h-36 w-36 block"
                          />
                        </div>
                      ) : (
                        <div className="h-36 w-36 rounded-xl border border-dashed border-white/[0.16] flex flex-col items-center justify-center text-[#71717A] mb-2.5">
                          <QrCode className="h-8 w-8 mb-1 opacity-60" />
                          <span className="text-[11px]">Enter UPI ID</span>
                        </div>
                      )}
                      <span className="text-xs font-mono text-[#A1A1AA]">
                        {formData.upiId.trim() ||
                          'Instant QR preview appears here'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: Budgets & Guardrails */}
              {currentStep === 3 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-lg font-bold text-[#F5F5F7]">
                      Spending Guardrails &amp; Monthly Caps
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-0.5">
                      Define target spending limits to unlock Safe-to-Spend allowances and velocity tracking.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onb-income"
                        className="block text-xs font-medium text-[#A1A1AA]"
                      >
                        Monthly Take-Home Income (₹)
                      </label>
                      <Input
                        id="onb-income"
                        type="number"
                        value={formData.monthlyIncome}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            monthlyIncome: Number(e.target.value),
                          })
                        }
                        className="font-mono tabular-nums"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="onb-cap"
                        className="block text-xs font-medium text-[#A1A1AA]"
                      >
                        Overall Monthly Spending Cap (₹)
                      </label>
                      <Input
                        id="onb-cap"
                        type="number"
                        value={formData.monthlyBudgetCap}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            monthlyBudgetCap: Number(e.target.value),
                          })
                        }
                        className="font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-[#F5F5F7]">
                      Recommended Category Targets (₹)
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {(
                        [
                          ['food', 'Food & Dining'],
                          ['groceries', 'Groceries'],
                          ['shopping', 'Shopping'],
                          ['entertainment', 'Entertainment'],
                        ] as const
                      ).map(([key, label]) => (
                        <div key={key} className="space-y-1.5">
                          <label className="block text-[11px] font-medium text-[#A1A1AA]">
                            {label}
                          </label>
                          <Input
                            type="number"
                            value={formData.categoryBudgets[key]}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                categoryBudgets: {
                                  ...formData.categoryBudgets,
                                  [key]: Number(e.target.value),
                                },
                              })
                            }
                            className="font-mono tabular-nums text-base sm:text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="onb-tone"
                        className="block text-xs font-medium text-[#A1A1AA]"
                      >
                        Daily Pulse Coach Tone
                      </label>
                      <select
                        id="onb-tone"
                        value={formData.budgetTone}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            budgetTone: e.target.value as
                              | 'GENTLE'
                              | 'STRAIGHT'
                              | 'ROAST',
                          })
                        }
                        className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] focus:border-[#10B981]/60 focus:outline-none"
                      >
                        <option value="GENTLE" className="bg-[#141418]">
                          Gentle &amp; Encouraging
                        </option>
                        <option value="STRAIGHT" className="bg-[#141418]">
                          Straight &amp; Analytical (Default)
                        </option>
                        <option value="ROAST" className="bg-[#141418]">
                          Roast &amp; Playful
                        </option>
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="onb-threshold"
                        className="block text-xs font-medium text-[#A1A1AA]"
                      >
                        Alert Threshold (%)
                      </label>
                      <Input
                        id="onb-threshold"
                        type="number"
                        min={10}
                        max={100}
                        value={formData.budgetThreshold}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            budgetThreshold: Number(e.target.value),
                          })
                        }
                        className="font-mono tabular-nums"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 5: Ready to Launch */}
              {currentStep === 4 && (
                <div className="space-y-5">
                  <div>
                    <h2 className="text-lg font-bold text-[#F5F5F7]">
                      Review Setup &amp; Launch
                    </h2>
                    <p className="text-xs text-[#A1A1AA] mt-0.5">
                      Confirm your identity and financial preferences before entering your dashboard.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="rounded-xl bg-[#141418] border border-white/[0.09] p-4 flex items-center gap-3.5">
                      <AvatarMonogramBadge
                        name={formData.name}
                        avatarUrl={formData.avatarUrl}
                        swatch={avatarSwatch}
                        size="lg"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#F5F5F7] truncate">
                          {formData.name || 'Owino User'}
                        </div>
                        <div className="text-xs font-mono text-[#34D399]">
                          @{formData.username || 'username'}
                        </div>
                        <div className="text-[11px] text-[#71717A] truncate mt-0.5">
                          {formData.email}
                          {formData.phone ? ` · ${formData.phone}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-[#141418] border border-white/[0.09] p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[#71717A]">Default Currency</span>
                        <span className="font-semibold text-[#F5F5F7]">
                          {formData.currency}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#71717A]">UPI Rail</span>
                        <span className="font-mono font-semibold text-[#F5F5F7]">
                          {formData.upiId.trim() || 'Not configured'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#71717A]">Split Default</span>
                        <span className="font-semibold text-[#F5F5F7]">
                          {formData.defaultSplit}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#71717A]">
                          Monthly Budget Cap
                        </span>
                        <span className="font-semibold text-[#34D399] tabular-nums">
                          {formatINR(formData.monthlyBudgetCap)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl bg-[#10B981]/[0.08] border border-[#10B981]/30 p-3.5 flex items-center gap-2.5 text-xs text-[#34D399]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      All preferences stay editable anytime inside Account Settings.
                    </span>
                  </div>
                </div>
              )}

              {/* Footer Actions */}
              <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3 flex-wrap">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={currentStep === 0 || saving}
                  onClick={handleBack}
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </Button>

                <div className="flex items-center gap-2 flex-wrap">
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={saving}
                    onClick={() => void handleSkipInitialOnboarding()}
                    className="text-[#A1A1AA]"
                  >
                    Skip Initial Setup
                  </Button>
                  {currentStep < STEPS.length - 1 ? (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={saving}
                      onClick={handleNext}
                    >
                      Skip step
                    </Button>
                  ) : null}

                  <Button
                    type="button"
                    variant="primary"
                    loading={saving}
                    onClick={handleNext}
                  >
                    {currentStep === STEPS.length - 1 ? (
                      <Sparkles className="h-4 w-4" />
                    ) : null}
                    <span>
                      {saving
                        ? 'Saving Settings...'
                        : currentStep === STEPS.length - 1
                          ? 'Complete Setup & Launch'
                          : 'Save & Continue'}
                    </span>
                    {currentStep < STEPS.length - 1 ? (
                      <ArrowRight className="h-4 w-4" />
                    ) : null}
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
