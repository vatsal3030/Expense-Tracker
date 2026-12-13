'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Compass,
  Loader2,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { showToast } from '@/components/feedback/Toast';
import {
  PREFERENCES_STORAGE_KEY,
  loadStoredPreferences,
  type DefaultSplitType,
} from '@/components/settings/settingsTypes';
import { userApi } from '@/lib/api';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';
import { useOnboarding } from '@/providers/OnboardingProvider';

type PrimaryUseCase = 'ROOMMATES' | 'TRIPS' | 'SOLO' | 'COUPLES' | 'TEAMS';

interface LocalConsentPayload {
  agreed?: boolean;
  version?: string;
  provider?: string;
  pendingSync?: boolean;
  scopes?: {
    essentialLedger?: boolean;
    analyticsInsights?: boolean;
    upiDeepLinks?: boolean;
  };
}

const USE_CASES: ReadonlyArray<{ id: PrimaryUseCase; label: string; hint: string }> = [
  { id: 'ROOMMATES', label: 'Flatmates', hint: 'Rent & bills' },
  { id: 'TRIPS', label: 'Trips', hint: 'Group travel' },
  { id: 'SOLO', label: 'Personal', hint: 'True Spend' },
  { id: 'COUPLES', label: 'Partners', hint: 'Shared home' },
  { id: 'TEAMS', label: 'Teams', hint: 'Offsites' },
];

const BUDGET_PRESETS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 25000, label: '₹25k' },
  { value: 50000, label: '₹50k' },
  { value: 100000, label: '₹1L' },
];

const SPLIT_DEFAULTS: ReadonlyArray<{ id: 'EQUAL' | 'EXACT' | 'PERCENTAGE' | 'SHARES'; label: string }> = [
  { id: 'EQUAL', label: 'Equal' },
  { id: 'EXACT', label: 'Exact' },
  { id: 'PERCENTAGE', label: '%' },
  { id: 'SHARES', label: 'Shares' },
];

const DPDP_NOTICE_VERSION = '2026.2';
const ONBOARDING_DONE_KEY = (uid: string) => `owino_onboarding_done_${uid}`;

function readLocalConsent(): LocalConsentPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('fairshare_terms_consent');
    if (!raw) return null;
    return JSON.parse(raw) as LocalConsentPayload;
  } catch {
    return null;
  }
}

export function FirstTimeWelcomeModal() {
  const { user, profile, loading: authLoading } = useAuth();
  const { startTour } = useOnboarding();
  const pathname = usePathname();
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [needsDpdpConsent, setNeedsDpdpConsent] = useState(false);
  const [dpdpAgreed, setDpdpAgreed] = useState(false);
  const [analyticsOptIn, setAnalyticsOptIn] = useState(true);
  const [showConsentNotice, setShowConsentNotice] = useState(false);

  const [useCase, setUseCase] = useState<PrimaryUseCase>('ROOMMATES');
  const [monthlyTarget, setMonthlyTarget] = useState<number>(50000);
  const [preferredSplit, setPreferredSplit] = useState<'EQUAL' | 'EXACT' | 'PERCENTAGE' | 'SHARES'>('EQUAL');
  const [upiVpa, setUpiVpa] = useState('');
  const [submitting, setSubmitting] = useState<'wizard' | 'skip' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const checkedUserIdRef = useRef<string | null>(null);

  const doneKey = user?.id ? ONBOARDING_DONE_KEY(user.id) : null;

  // Sync any pending DPDP consent stored before OAuth/email verification, then inspect onboarding status
  useEffect(() => {
    if (authLoading || !user?.id || !profile) return;
    if (pathname === routes.onboarding || pathname.startsWith('/auth')) {
      setOpen(false);
      return;
    }

    const uid = user.id;
    const localDone = (() => {
      try {
        return localStorage.getItem(ONBOARDING_DONE_KEY(uid)) === '1';
      } catch {
        return false;
      }
    })();

    const localConsent = readLocalConsent();
    if (localConsent?.agreed && localConsent.pendingSync) {
      void userApi
        .recordConsent({
          agreed: true,
          version: localConsent.version || DPDP_NOTICE_VERSION,
          provider: localConsent.provider || 'email',
          essentialLedger: true,
          analyticsInsights: localConsent.scopes?.analyticsInsights ?? true,
          upiDeepLinks: localConsent.scopes?.upiDeepLinks ?? true,
        })
        .then(() => {
          try {
            localStorage.setItem(
              'fairshare_terms_consent',
              JSON.stringify({ ...localConsent, pendingSync: false })
            );
          } catch {}
        })
        .catch(() => {});
    }

    if (localDone && localConsent?.agreed) return;
    if (checkedUserIdRef.current === uid) return;
    checkedUserIdRef.current = uid;

    let cancelled = false;

    void userApi
      .getOnboarding()
      .then((res) => {
        if (cancelled) return;
        const data = res?.data?.data;
        if (!data) return;

        const hasLocalConsent = Boolean(localConsent?.agreed);
        const serverConsent = Boolean(data.dpdpConsentAgreed) || hasLocalConsent;
        const onboardingFinished = Boolean(data.onboardingCompleted || data.onboardingSkipped);

        if (serverConsent && !data.dpdpConsentAgreed && hasLocalConsent) {
          void userApi.recordConsent({
            agreed: true,
            version: localConsent?.version || DPDP_NOTICE_VERSION,
            provider: localConsent?.provider || 'email',
            essentialLedger: true,
            analyticsInsights: localConsent?.scopes?.analyticsInsights ?? true,
            upiDeepLinks: localConsent?.scopes?.upiDeepLinks ?? true,
          });
        }

        if (data.survey?.primaryUseCase) {
          setUseCase(data.survey.primaryUseCase as PrimaryUseCase);
        }
        if (data.survey?.preferredSplitType) {
          const split = data.survey.preferredSplitType;
          if (split === 'EQUAL' || split === 'EXACT' || split === 'PERCENTAGE' || split === 'SHARES') {
            setPreferredSplit(split);
          }
        }
        if (data.survey?.upiVpa) {
          setUpiVpa(data.survey.upiVpa);
        }

        // Legacy accounts that already set up a financial profile and gave consent do not see the modal
        if (serverConsent && (onboardingFinished || data.hasFinancialProfile)) {
          try {
            localStorage.setItem(ONBOARDING_DONE_KEY(uid), '1');
          } catch {}
          return;
        }

        setNeedsDpdpConsent(!serverConsent);
        setDpdpAgreed(serverConsent);
        setOpen(true);
      })
      .catch(() => {
        // Silent fail: do not block workspace if status check temporarily fails
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, user?.id, profile, pathname]);

  const persistLocalPreferences = useCallback(
    (cleanUpi: string, splitChoice: DefaultSplitType) => {
      try {
        const existing = loadStoredPreferences();
        localStorage.setItem(
          PREFERENCES_STORAGE_KEY,
          JSON.stringify({
            ...existing,
            defaultSplitType: splitChoice,
            upiId: cleanUpi || existing.upiId,
          })
        );
      } catch {}
    },
    []
  );

  const persistConsentIfNeeded = useCallback(async (): Promise<boolean> => {
    if (needsDpdpConsent && !dpdpAgreed) {
      setErrorMsg('Please confirm consent for ledger & account processing under India DPDP Act 2023.');
      return false;
    }

    const existingLocal = readLocalConsent();
    if (needsDpdpConsent || existingLocal?.pendingSync) {
      await userApi.recordConsent({
        agreed: true,
        version: DPDP_NOTICE_VERSION,
        provider: 'oauth_or_first_run',
        essentialLedger: true,
        analyticsInsights: analyticsOptIn,
        upiDeepLinks: true,
      });
      try {
        localStorage.setItem(
          'fairshare_terms_consent',
          JSON.stringify({
            agreed: true,
            version: DPDP_NOTICE_VERSION,
            pendingSync: false,
            scopes: {
              essentialLedger: true,
              analyticsInsights: analyticsOptIn,
              upiDeepLinks: true,
            },
          })
        );
      } catch {}
    }
    return true;
  }, [needsDpdpConsent, dpdpAgreed, analyticsOptIn]);

  const handleContinueWizard = async () => {
    setErrorMsg('');
    setSubmitting('wizard');
    try {
      const ok = await persistConsentIfNeeded();
      if (!ok) {
        setSubmitting(null);
        return;
      }

      const cleanUpi = upiVpa.trim();
      persistLocalPreferences(cleanUpi, preferredSplit);

      await userApi.saveOnboarding({
        completed: false,
        primaryUseCase: useCase,
        monthlyBudgetTarget: monthlyTarget,
        preferredSplitType: preferredSplit,
        upiVpa: cleanUpi,
      });

      setOpen(false);
      router.push(routes.onboarding);
    } catch {
      setErrorMsg('Could not save your preferences right now. Please try again.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleSkipToTour = async () => {
    setErrorMsg('');
    setSubmitting('skip');
    try {
      const ok = await persistConsentIfNeeded();
      if (!ok) {
        setSubmitting(null);
        return;
      }

      const cleanUpi = upiVpa.trim();
      persistLocalPreferences(cleanUpi, preferredSplit);

      await userApi.saveOnboarding({
        completed: true,
        skipped: true,
        primaryUseCase: useCase,
        monthlyBudgetTarget: monthlyTarget,
        preferredSplitType: preferredSplit,
        upiVpa: cleanUpi,
      });

      if (doneKey) {
        try {
          localStorage.setItem(doneKey, '1');
        } catch {}
      }

      setOpen(false);
      if (pathname !== routes.dashboard) {
        router.push(routes.dashboard);
        setTimeout(() => startTour(0, false), 350);
      } else {
        setTimeout(() => startTour(0, false), 200);
      }
      showToast('Preferences saved. Take a quick look around Owino.', 'success');
    } catch {
      setErrorMsg('Unable to finalize setup right now. Please retry.');
    } finally {
      setSubmitting(null);
    }
  };

  const handleDismiss = () => {
    if (needsDpdpConsent && !dpdpAgreed) {
      setErrorMsg('Please confirm the essential DPDP Act 2023 notice before entering your workspace.');
      return;
    }
    void handleSkipToTour();
  };

  if (!open) return null;

  return (
    <Sheet
      open={open}
      onClose={handleDismiss}
      dragHandle={!needsDpdpConsent}
      snapPoint="auto"
      maxWidth={500}
    >
      <div className="space-y-3.5 pb-1">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#10B981]/12 border border-[#10B981]/25 text-[11px] font-medium text-[#34D399]">
              <Sparkles className="h-3 w-3" />
              <span>Welcome to Owino</span>
            </div>
            <h2 className="text-lg font-semibold tracking-tight text-[#F5F5F7]">
              Personalize your workspace (optional)
            </h2>
            <p className="text-xs text-[#A1A1AA]">
              30-second setup to tune split defaults, True Spend pacing &amp; UPI QR ready links.
            </p>
          </div>
        </div>

        {/* Statutory DPDP Act 2023 Consent Block (shown when not yet consented, e.g. OAuth first login) */}
        {needsDpdpConsent && (
          <div className="rounded-lg bg-[#09090B] border border-white/[0.12] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#34D399]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>DPDP Act 2023 Data Notice</span>
              </div>
              <button
                type="button"
                onClick={() => setShowConsentNotice((prev) => !prev)}
                className="text-[11px] text-[#34D399] hover:text-[#6EE7B7] underline underline-offset-2 cursor-pointer"
              >
                {showConsentNotice ? 'Hide notice' : 'View data notice'}
              </button>
            </div>

            {showConsentNotice && (
              <div className="rounded-md bg-[#121216] border border-white/[0.08] p-2 text-[11px] leading-relaxed text-[#A1A1AA] space-y-1">
                <p>
                  <strong className="text-[#F5F5F7]">Data Fiduciary:</strong> Owino processes email,
                  shared ledgers, and optional UPI ID strictly for multi-party split simplification
                  under the Digital Personal Data Protection Act, 2023.
                </p>
                <p>
                  <strong className="text-[#F5F5F7]">Zero Custody:</strong> Owino never accesses bank
                  credentials. You may export or delete all records anytime in Settings.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setDpdpAgreed((prev) => !prev);
                setErrorMsg('');
              }}
              aria-pressed={dpdpAgreed}
              className="w-full flex items-start gap-2.5 text-left cursor-pointer"
            >
              <span
                className={cn(
                  'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                  dpdpAgreed
                    ? 'bg-[#10B981] border-[#10B981] text-[#04110B]'
                    : 'bg-[#141418] border-white/[0.22]'
                )}
              >
                {dpdpAgreed && <Check className="h-3 w-3 stroke-[2.5]" />}
              </span>
              <span className="text-[12px] leading-snug text-[#D4D4D8]">
                I give explicit consent under India&apos;s DPDP Act 2023 to process my account &amp;
                shared ledger data under the{' '}
                <Link
                  href="/privacy"
                  target="_blank"
                  onClick={(e) => e.stopPropagation()}
                  className="text-[#34D399] hover:underline"
                >
                  Privacy Policy
                </Link>{' '}
                &amp;{' '}
                <Link
                  href="/terms"
                  target="_blank"
                  onClick={(e) => e.stopPropagation()}
                  className="text-[#34D399] hover:underline"
                >
                  Terms
                </Link>
                .
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAnalyticsOptIn((prev) => !prev)}
              aria-pressed={analyticsOptIn}
              className="w-full flex items-center gap-2.5 text-left pt-0.5 cursor-pointer"
            >
              <span
                className={cn(
                  'flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors',
                  analyticsOptIn
                    ? 'bg-[#10B981]/25 border-[#10B981]/60 text-[#34D399]'
                    : 'bg-[#141418] border-white/[0.16]'
                )}
              >
                {analyticsOptIn && <Check className="h-3 w-3 stroke-[2.5]" />}
              </span>
              <span className="text-[11px] text-[#A1A1AA]">
                Optional: Enable local True Spend leak alerts &amp; budget threshold insights
              </span>
            </button>
          </div>
        )}

        {/* Question 1: Primary Use Case */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-[#34D399]" />
              How will you mostly use Owino?
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {USE_CASES.map((item) => {
              const active = useCase === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setUseCase(item.id)}
                  className={cn(
                    'flex flex-col items-start p-2 rounded-lg border text-left transition-colors cursor-pointer',
                    active
                      ? 'bg-[#10B981]/12 border-[#10B981]/50 text-[#F5F5F7]'
                      : 'bg-[#0C0C0F] border-white/[0.08] text-[#A1A1AA] hover:border-white/[0.18]'
                  )}
                >
                  <span className="text-xs font-semibold">{item.label}</span>
                  <span className="text-[10px] text-[#71717A]">{item.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Question 2 & 3: Budget + Default Split */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
              <Wallet className="h-3.5 w-3.5 text-[#34D399]" />
              <span>Monthly Comfort Cap</span>
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {BUDGET_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setMonthlyTarget(preset.value)}
                  className={cn(
                    'h-9 rounded-lg border text-xs font-mono font-medium transition-colors cursor-pointer',
                    monthlyTarget === preset.value
                      ? 'bg-[#10B981]/14 border-[#10B981]/50 text-[#34D399]'
                      : 'bg-[#0C0C0F] border-white/[0.08] text-[#A1A1AA] hover:border-white/[0.18]'
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA] block">
              Default Split Rule
            </label>
            <div className="grid grid-cols-4 gap-1">
              {SPLIT_DEFAULTS.map((split) => (
                <button
                  key={split.id}
                  type="button"
                  onClick={() => setPreferredSplit(split.id)}
                  className={cn(
                    'h-9 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer',
                    preferredSplit === split.id
                      ? 'bg-[#10B981] border-[#10B981] text-[#04110B] font-semibold'
                      : 'bg-[#0C0C0F] border-white/[0.08] text-[#A1A1AA] hover:border-white/[0.18]'
                  )}
                >
                  {split.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Question 4: Optional UPI VPA */}
        <div className="space-y-1">
          <label
            htmlFor="survey-upi-vpa"
            className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]"
          >
            <span>UPI ID (Optional, for instant QR payouts)</span>
            <span className="font-normal lowercase text-[#71717A]">skip anytime</span>
          </label>
          <Input
            id="survey-upi-vpa"
            type="text"
            placeholder="e.g. name@okaxis or 98xxxxxxxx@upi"
            value={upiVpa}
            onChange={(e) => setUpiVpa(e.target.value)}
            className="h-9 rounded-lg bg-[#09090B] border-white/[0.12] text-sm font-mono"
          />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-lg bg-[#FB7185]/10 border border-[#FB7185]/30 px-3 py-2 text-xs text-[#FB7185]"
          >
            {errorMsg}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            disabled={submitting !== null}
            onClick={handleSkipToTour}
            className="h-10 rounded-lg border-white/[0.12] bg-[#0C0C0F] text-xs font-medium text-[#D4D4D8] hover:text-[#F5F5F7] sm:flex-1"
          >
            {submitting === 'skip' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
            ) : (
              <Compass className="h-3.5 w-3.5 mr-1.5 text-[#34D399]" />
            )}
            <span>Skip Wizard &amp; Start Tour</span>
          </Button>
          <Button
            type="button"
            disabled={submitting !== null}
            onClick={handleContinueWizard}
            className="h-10 rounded-lg bg-[#10B981] hover:bg-[#059669] text-[#04110B] text-xs font-semibold sm:flex-1"
          >
            {submitting === 'wizard' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
            ) : null}
            <span>Continue Setup Wizard</span>
            <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
          </Button>
        </div>
      </div>
    </Sheet>
  );
}
