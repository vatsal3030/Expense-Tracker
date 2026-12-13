'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/AuthProvider';

export type WizardActionName =
  | 'quickadd_interact'
  | 'overview_inspect'
  | 'settle_explore'
  | 'spending_explore'
  | 'guardrail_explore';

export const WIZARD_ACTION_EVENT = 'owino:wizard-action';

export function dispatchWizardAction(action: WizardActionName): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(WIZARD_ACTION_EVENT, { detail: { action } }));
}

export interface TourStep {
  id: string;
  route: string;
  targetSelector: string;
  requiredAction: WizardActionName;
  title: string;
  subtitle: string;
  description: string;
  actionPrompt: string;
  gameTip: string;
  preferredPlacement?: 'top' | 'bottom' | 'left' | 'right';
  badge: string;
  iconType: 'quickadd' | 'radar' | 'settle' | 'workspaces' | 'fairscore';
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: 'quick-add',
    route: routes.dashboard,
    targetSelector: '[data-tour="quick-add-bar"]',
    requiredAction: 'quickadd_interact',
    title: 'Quick-Add Expense Bar',
    subtitle: 'Natural Language Parser',
    description:
      'Log bills in one line like "Dinner 450 Goa" or tap a preset chip inside the highlighted bar.',
    actionPrompt: 'Try it now: type a test item or tap any preset pill inside the spotlight.',
    gameTip: 'Amounts, categories, and matching groups extract automatically as you type.',
    preferredPlacement: 'bottom',
    badge: 'Quest 1 of 5',
    iconType: 'quickadd',
  },
  {
    id: 'financial-overview',
    route: routes.dashboard,
    targetSelector: '[data-tour="financial-overview"]',
    requiredAction: 'overview_inspect',
    title: 'Real-Time Net Balance Strip',
    subtitle: 'Instant Credit & Payables Radar',
    description:
      'Track your net position, pending receivables, and dues updated across every shared group.',
    actionPrompt: 'Click any tile inside the highlighted balance strip to inspect and clear this quest.',
    gameTip: 'Emerald means money coming back to you; Coral shows bills waiting to be settled.',
    preferredPlacement: 'bottom',
    badge: 'Quest 2 of 5',
    iconType: 'radar',
  },
  {
    id: 'settle-up',
    route: routes.settlements,
    targetSelector: '[data-tour="settlements-simplify"], [data-tour="settle-up-btn"]',
    requiredAction: 'settle_explore',
    title: 'Minimum-Transfer Settlements',
    subtitle: 'Simplified Payouts & UPI QR',
    description:
      'Owino collapses circular group debts into the fewest payments so you pay cleanly by UPI.',
    actionPrompt: 'Tap Pay / Remind or review simplified transfers on the Settlements screen.',
    gameTip: 'Owino never holds funds — settlements run straight between bank UPI apps.',
    preferredPlacement: 'bottom',
    badge: 'Quest 3 of 5',
    iconType: 'settle',
  },
  {
    id: 'spending-tabs',
    route: routes.spending,
    targetSelector: '[data-tour="spending-tabs"]',
    requiredAction: 'spending_explore',
    title: 'True Spend & Sub-Views',
    subtitle: 'Overview · Budgets · Expenses · Insights',
    description:
      'Filter personal net consumption month by month, spot leaks, and drill into category caps.',
    actionPrompt: 'Switch to Budgets, Expenses, or Insights inside the highlighted bar.',
    gameTip: 'True Spend strips out money your friends owe back so you see real pocket outflow.',
    preferredPlacement: 'bottom',
    badge: 'Quest 4 of 5',
    iconType: 'workspaces',
  },
  {
    id: 'guardrails',
    route: routes.recurring,
    targetSelector: '[data-tour="recurring-grid"], [data-tour="sidebar-nav"]',
    requiredAction: 'guardrail_explore',
    title: 'Recurring Bills & Guardrails',
    subtitle: 'Automated Commitments',
    description:
      'Keep subscriptions and fixed monthly rent visible with 1-tap instant pause or resume controls.',
    actionPrompt: 'Toggle any subscription switch or open Add Recurring to finish setup.',
    gameTip: 'You can relaunch this interactive Setup Wizard anytime from the sidebar or Hub.',
    preferredPlacement: 'bottom',
    badge: 'Quest 5 of 5',
    iconType: 'fairscore',
  },
];

interface OnboardingContextType {
  isTourActive: boolean;
  tourStepIndex: number;
  currentTourStep: TourStep | null;
  totalTourSteps: number;
  isAutoPlay: boolean;
  autoPlayProgress: number;
  showWelcomePill: boolean;
  completedStepIds: string[];
  justCompletedStepId: string | null;
  startTour: (startIndex?: number, autoPlay?: boolean) => void;
  pauseTour: () => void;
  resumeTour: () => void;
  toggleAutoPlay: () => void;
  nextTourStep: () => void;
  skipTourStep: () => void;
  prevTourStep: () => void;
  jumpToStep: (stepIndex: number) => void;
  endTour: () => void;
  dismissWelcomePill: () => void;
}

const OnboardingContext = createContext<OnboardingContextType | undefined>(undefined);

const STEP_DURATION_MS = 8000;

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [isTourActive, setIsTourActive] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [isAutoPlay, setIsAutoPlay] = useState(false);
  const [autoPlayProgress, setAutoPlayProgress] = useState(0);
  const [showWelcomePill, setShowWelcomePill] = useState(false);
  const [completedStepIds, setCompletedStepIds] = useState<string[]>([]);
  const [justCompletedStepId, setJustCompletedStepId] = useState<string | null>(null);

  const storageKey = useMemo(() => {
    return user?.id ? `fairshare_tour_seen_${user.id}` : 'fairshare_tour_seen_guest';
  }, [user?.id]);

  // Never nudge welcome pill while already inside initial onboarding or auth screens
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (
      pathname === routes.onboarding ||
      pathname.startsWith('/auth') ||
      pathname === '/'
    ) {
      setShowWelcomePill(false);
      return;
    }

    try {
      const seen = localStorage.getItem(storageKey);
      if (!seen && !authLoading && user) {
        const timer = setTimeout(() => {
          setShowWelcomePill(true);
        }, 1200);
        return () => clearTimeout(timer);
      }
      setShowWelcomePill(false);
    } catch {
      setShowWelcomePill(false);
    }
  }, [storageKey, authLoading, user, pathname]);

  const dismissWelcomePill = useCallback(() => {
    setShowWelcomePill(false);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, 'dismissed');
      } catch {}
    }
  }, [storageKey]);

  const markTourSeen = useCallback(() => {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(storageKey, 'completed');
      } catch {}
    }
  }, [storageKey]);

  const startTour = useCallback(
    (startIndex = 0, autoPlay = false) => {
      const bounded = Math.max(0, Math.min(startIndex, TOUR_STEPS.length - 1));
      setTourStepIndex(bounded);
      setIsAutoPlay(autoPlay);
      setAutoPlayProgress(0);
      setJustCompletedStepId(null);
      setIsTourActive(true);
      setShowWelcomePill(false);

      const targetRoute = TOUR_STEPS[bounded]?.route;
      if (targetRoute && pathname !== targetRoute) {
        router.push(targetRoute);
      }
    },
    [pathname, router],
  );

  const endTour = useCallback(() => {
    setIsTourActive(false);
    setIsAutoPlay(false);
    setAutoPlayProgress(0);
    setJustCompletedStepId(null);
    markTourSeen();
  }, [markTourSeen]);

  const goToStep = useCallback(
    (nextIdx: number) => {
      if (nextIdx >= TOUR_STEPS.length) {
        endTour();
        return;
      }
      const bounded = Math.max(0, nextIdx);
      setAutoPlayProgress(0);
      setJustCompletedStepId(null);
      setTourStepIndex(bounded);
      const targetRoute = TOUR_STEPS[bounded]?.route;
      if (targetRoute && pathname !== targetRoute) {
        router.push(targetRoute);
      }
    },
    [endTour, pathname, router],
  );

  const nextTourStep = useCallback(() => {
    goToStep(tourStepIndex + 1);
  }, [goToStep, tourStepIndex]);

  const skipTourStep = useCallback(() => {
    goToStep(tourStepIndex + 1);
  }, [goToStep, tourStepIndex]);

  const prevTourStep = useCallback(() => {
    goToStep(Math.max(0, tourStepIndex - 1));
  }, [goToStep, tourStepIndex]);

  const jumpToStep = useCallback(
    (stepIndex: number) => {
      if (stepIndex >= 0 && stepIndex < TOUR_STEPS.length) {
        goToStep(stepIndex);
      }
    },
    [goToStep],
  );

  const toggleAutoPlay = useCallback(() => {
    setIsAutoPlay((prev) => !prev);
  }, []);

  const pauseTour = useCallback(() => {
    setIsAutoPlay(false);
  }, []);

  const resumeTour = useCallback(() => {
    setIsAutoPlay(true);
  }, []);

  // Listen for real user UI actions to clear active quests organically
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!isTourActive) return;
    const activeStep = TOUR_STEPS[tourStepIndex];
    if (!activeStep) return;

    const handleAction = (ev: Event) => {
      const detail = (ev as CustomEvent<{ action?: WizardActionName }>).detail;
      if (!detail?.action || detail.action !== activeStep.requiredAction) return;

      setCompletedStepIds((prev) =>
        prev.includes(activeStep.id) ? prev : [...prev, activeStep.id],
      );
      setJustCompletedStepId(activeStep.id);

      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = setTimeout(() => {
        goToStep(tourStepIndex + 1);
      }, 750);
    };

    window.addEventListener(WIZARD_ACTION_EVENT, handleAction);
    return () => {
      window.removeEventListener(WIZARD_ACTION_EVENT, handleAction);
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    };
  }, [isTourActive, tourStepIndex, goToStep]);

  // Optional auto-play countdown (disabled by default for interactive quest pace)
  const autoPlayTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    if (!isTourActive || !isAutoPlay) {
      if (autoPlayTimerRef.current) clearInterval(autoPlayTimerRef.current);
      return;
    }

    const intervalTime = 100;
    const stepIncrement = (intervalTime / STEP_DURATION_MS) * 100;

    autoPlayTimerRef.current = setInterval(() => {
      setAutoPlayProgress((prev) => {
        if (prev + stepIncrement >= 100) {
          nextTourStep();
          return 0;
        }
        return prev + stepIncrement;
      });
    }, intervalTime);

    return () => {
      if (autoPlayTimerRef.current) clearInterval(autoPlayTimerRef.current);
    };
  }, [isTourActive, isAutoPlay, nextTourStep]);

  const currentTourStep =
    isTourActive && TOUR_STEPS[tourStepIndex] ? TOUR_STEPS[tourStepIndex] : null;

  const value = useMemo(
    () => ({
      isTourActive,
      tourStepIndex,
      currentTourStep,
      totalTourSteps: TOUR_STEPS.length,
      isAutoPlay,
      autoPlayProgress,
      showWelcomePill,
      completedStepIds,
      justCompletedStepId,
      startTour,
      pauseTour,
      resumeTour,
      toggleAutoPlay,
      nextTourStep,
      skipTourStep,
      prevTourStep,
      jumpToStep,
      endTour,
      dismissWelcomePill,
    }),
    [
      isTourActive,
      tourStepIndex,
      currentTourStep,
      isAutoPlay,
      autoPlayProgress,
      showWelcomePill,
      completedStepIds,
      justCompletedStepId,
      startTour,
      pauseTour,
      resumeTour,
      toggleAutoPlay,
      nextTourStep,
      skipTourStep,
      prevTourStep,
      jumpToStep,
      endTour,
      dismissWelcomePill,
    ],
  );

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
}

export function useOnboarding() {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
}
