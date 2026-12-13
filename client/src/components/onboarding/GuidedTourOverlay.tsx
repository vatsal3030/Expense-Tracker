'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import {
  X,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Zap,
  Wallet,
  Handshake,
  Users,
  Trophy,
  Play,
  SkipForward,
  Compass,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useOnboarding, TOUR_STEPS } from '@/providers/OnboardingProvider';
import { cn } from '@/lib/utils';

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function GuidedTourOverlay() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    isTourActive,
    tourStepIndex,
    currentTourStep,
    totalTourSteps,
    showWelcomePill,
    completedStepIds,
    justCompletedStepId,
    startTour,
    nextTourStep,
    skipTourStep,
    prevTourStep,
    jumpToStep,
    endTour,
    dismissWelcomePill,
  } = useOnboarding();

  const [rect, setRect] = useState<TargetRect | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ top: number; left: number } | null>(null);
  const [isMobile, setIsMobile] = useState(false);

  const updateTargetPosition = useCallback(() => {
    if (!isTourActive || !currentTourStep || typeof window === 'undefined') {
      setRect(null);
      setTooltipPos(null);
      return;
    }

    const mobileView = window.innerWidth < 768;
    setIsMobile(mobileView);

    const selectors = currentTourStep.targetSelector.split(',').map((s) => s.trim());
    let el: HTMLElement | null = null;
    for (const sel of selectors) {
      const candidate = document.querySelector(sel) as HTMLElement | null;
      if (candidate && candidate.offsetParent !== null) {
        el = candidate;
        break;
      }
    }

    if (!el) {
      setRect(null);
      setTooltipPos(null);
      return;
    }

    const clientRect = el.getBoundingClientRect();
    setRect({
      top: clientRect.top,
      left: clientRect.left,
      width: clientRect.width,
      height: clientRect.height,
    });

    if (!mobileView) {
      const tooltipW = Math.min(410, window.innerWidth - 32);
      const tooltipH = 290;
      const margin = 16;
      const placement = currentTourStep.preferredPlacement || 'bottom';

      let calcTop = clientRect.bottom + margin;
      let calcLeft = clientRect.left + clientRect.width / 2 - tooltipW / 2;

      if (placement === 'bottom') {
        calcTop = clientRect.bottom + margin;
        if (calcTop + tooltipH > window.innerHeight - 20) {
          calcTop = Math.max(20, clientRect.top - tooltipH - margin);
        }
      } else if (placement === 'top') {
        calcTop = clientRect.top - tooltipH - margin;
        if (calcTop < 20) calcTop = clientRect.bottom + margin;
      } else if (placement === 'right') {
        calcLeft = clientRect.right + margin;
        calcTop = clientRect.top + clientRect.height / 2 - tooltipH / 2;
        if (calcLeft + tooltipW > window.innerWidth - 20) {
          calcLeft = Math.max(20, clientRect.left - tooltipW - margin);
        }
      } else {
        calcLeft = clientRect.left - tooltipW - margin;
        calcTop = clientRect.top + clientRect.height / 2 - tooltipH / 2;
        if (calcLeft < 20) calcLeft = clientRect.right + margin;
      }

      setTooltipPos({
        top: Math.min(Math.max(calcTop, 16), Math.max(16, window.innerHeight - tooltipH - 16)),
        left: Math.min(Math.max(calcLeft, 16), Math.max(16, window.innerWidth - tooltipW - 16)),
      });
    }
  }, [isTourActive, currentTourStep]);

  useEffect(() => {
    if (!isTourActive || !currentTourStep) return;

    const timer = setTimeout(() => {
      const selectors = currentTourStep.targetSelector.split(',').map((s) => s.trim());
      let targetEl: HTMLElement | null = null;
      for (const sel of selectors) {
        const candidate = document.querySelector(sel) as HTMLElement | null;
        if (candidate && candidate.offsetParent !== null) {
          targetEl = candidate;
          break;
        }
      }

      if (targetEl) {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        setTimeout(updateTargetPosition, 260);
      } else {
        updateTargetPosition();
      }
    }, 120);

    return () => clearTimeout(timer);
  }, [isTourActive, currentTourStep, tourStepIndex, pathname, updateTargetPosition]);

  useEffect(() => {
    if (!isTourActive) return;

    const handleUpdate = () => requestAnimationFrame(updateTargetPosition);
    window.addEventListener('resize', handleUpdate, { passive: true });
    window.addEventListener('scroll', handleUpdate, { passive: true });

    return () => {
      window.removeEventListener('resize', handleUpdate);
      window.removeEventListener('scroll', handleUpdate);
    };
  }, [isTourActive, updateTargetPosition]);

  useEffect(() => {
    if (!isTourActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        endTour();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        nextTourStep();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        prevTourStep();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTourActive, endTour, nextTourStep, prevTourStep]);

  const pad = 8;
  const cutoutX = rect ? Math.max(0, rect.left - pad) : 0;
  const cutoutY = rect ? Math.max(0, rect.top - pad) : 0;
  const cutoutW = rect ? Math.max(0, rect.width + pad * 2) : 0;
  const cutoutH = rect ? Math.max(0, rect.height + pad * 2) : 0;
  const cutoutRight = cutoutX + cutoutW;
  const cutoutBottom = cutoutY + cutoutH;

  const isStepCleared = Boolean(
    currentTourStep &&
      (justCompletedStepId === currentTourStep.id ||
        completedStepIds.includes(currentTourStep.id)),
  );
  const needsRouteSwitch = Boolean(currentTourStep && pathname !== currentTourStep.route);

  const renderStepIcon = (type: string) => {
    switch (type) {
      case 'quickadd':
        return <Zap className="h-4 w-4 text-[#34D399]" />;
      case 'radar':
        return <Wallet className="h-4 w-4 text-[#34D399]" />;
      case 'settle':
        return <Handshake className="h-4 w-4 text-[#34D399]" />;
      case 'workspaces':
        return <Users className="h-4 w-4 text-[#2DD4BF]" />;
      case 'fairscore':
        return <Trophy className="h-4 w-4 text-[#FBBF24]" />;
      default:
        return <Sparkles className="h-4 w-4 text-[#34D399]" />;
    }
  };

  const mobilePlacementStyle: React.CSSProperties = rect
    ? rect.top > (typeof window !== 'undefined' ? window.innerHeight * 0.45 : 380)
      ? { top: 14, left: 12, right: 12 }
      : { bottom: 74, left: 12, right: 12 }
    : { bottom: 74, left: 12, right: 12 };

  const desktopPlacementStyle: React.CSSProperties = tooltipPos
    ? { top: tooltipPos.top, left: tooltipPos.left, width: 410 }
    : { top: '50%', left: '50%', transform: 'translate(-50%, -50%)', width: 410 };

  return (
    <>
      {/* 1. Non-Intrusive Setup Wizard Invite Pill */}
      {showWelcomePill && !isTourActive ? (
        <div
          role="region"
          aria-label="Interactive Setup Wizard prompt"
          className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-[1200] flex items-center gap-3 rounded-xl bg-[#0D0D10]/95 backdrop-blur-xl border border-white/[0.12] shadow-[0_20px_48px_-8px_rgba(0,0,0,0.85)] px-3.5 py-2.5 max-w-[calc(100vw-28px)]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-[#34D399]">
            <Sparkles className="h-4 w-4" />
          </div>

          <div className="min-w-0 pr-1">
            <div className="text-xs font-semibold text-[#F5F5F7] truncate">
              Interactive Setup Wizard
            </div>
            <div className="text-[11px] text-[#71717A] truncate">
              Learn by trying 5 quick quests
            </div>
          </div>

          <Button
            type="button"
            variant="primary"
            size="xs"
            onClick={() => startTour(0, false)}
            className="rounded-full shrink-0"
          >
            <Play className="h-3 w-3" />
            <span>Start</span>
          </Button>

          <button
            type="button"
            onClick={dismissWelcomePill}
            aria-label="Dismiss setup wizard prompt"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#71717A] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}

      {/* 2. Interactive Spotlight Window + Live Click-Through Cutout */}
      {isTourActive && currentTourStep ? (
        <div className="fixed inset-0 z-[99990] pointer-events-none">
          {rect ? (
            <>
              {/* Top scrim */}
              <div
                style={{ top: 0, left: 0, right: 0, height: cutoutY }}
                className="fixed bg-[#040406]/72 pointer-events-auto transition-all duration-200"
                onClick={endTour}
              />
              {/* Bottom scrim */}
              <div
                style={{ top: cutoutBottom, left: 0, right: 0, bottom: 0 }}
                className="fixed bg-[#040406]/72 pointer-events-auto transition-all duration-200"
                onClick={endTour}
              />
              {/* Left scrim */}
              <div
                style={{ top: cutoutY, left: 0, width: cutoutX, height: cutoutH }}
                className="fixed bg-[#040406]/72 pointer-events-auto transition-all duration-200"
                onClick={endTour}
              />
              {/* Right scrim */}
              <div
                style={{ top: cutoutY, left: cutoutRight, right: 0, height: cutoutH }}
                className="fixed bg-[#040406]/72 pointer-events-auto transition-all duration-200"
                onClick={endTour}
              />
              {/* Live highlight frame (pointer-events-none so inner UI works directly!) */}
              <div
                style={{ top: cutoutY, left: cutoutX, width: cutoutW, height: cutoutH }}
                className={cn(
                  'fixed rounded-xl pointer-events-none border-2 transition-all duration-200',
                  isStepCleared
                    ? 'border-[#34D399] shadow-[0_0_28px_rgba(16,185,129,0.55)]'
                    : 'border-[#10B981]/85 shadow-[0_0_24px_rgba(16,185,129,0.3)]',
                )}
              />
            </>
          ) : (
            <div
              className="fixed inset-0 bg-[#040406]/75 pointer-events-auto"
              onClick={endTour}
            />
          )}

          {/* Quest HUD Card */}
          <div
            role="dialog"
            aria-label={currentTourStep.title}
            style={isMobile ? mobilePlacementStyle : desktopPlacementStyle}
            className="fixed pointer-events-auto rounded-2xl bg-[#0D0D10]/96 backdrop-blur-xl border border-white/[0.14] shadow-[0_24px_64px_-8px_rgba(0,0,0,0.92)] p-4 sm:p-5 overflow-hidden z-[99995]"
          >
            {/* Header Row: Quest Badge + Skip Wizard */}
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#10B981]/15 border border-[#10B981]/35">
                  {renderStepIcon(currentTourStep.iconType)}
                </div>
                <span className="rounded-full bg-[#10B981]/14 border border-[#10B981]/35 px-2.5 py-0.5 text-[11px] font-semibold text-[#34D399] tabular-nums">
                  {currentTourStep.badge}
                </span>
              </div>

              <button
                type="button"
                onClick={endTour}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[11px] font-medium text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
              >
                <span>Skip Wizard</span>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <h3 className="text-sm sm:text-base font-bold tracking-tight text-[#F5F5F7]">
              {currentTourStep.title}
            </h3>
            <p className="text-[11px] sm:text-xs font-medium text-[#34D399] mt-0.5 mb-1.5">
              {currentTourStep.subtitle}
            </p>
            <p className="text-xs text-[#A1A1AA] leading-relaxed mb-3">
              {currentTourStep.description}
            </p>

            {/* Interactive Action Mission Box */}
            <div
              className={cn(
                'rounded-xl border px-3 py-2.5 flex items-start gap-2.5 mb-3.5 transition-colors',
                isStepCleared
                  ? 'bg-[#10B981]/14 border-[#10B981]/45'
                  : 'bg-[#141418] border-white/[0.09]',
              )}
            >
              <CheckCircle2
                className={cn(
                  'h-4 w-4 shrink-0 mt-0.5 transition-colors',
                  isStepCleared ? 'text-[#34D399]' : 'text-[#FBBF24]',
                )}
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div
                  className={cn(
                    'text-[11px] font-semibold leading-snug',
                    isStepCleared ? 'text-[#34D399]' : 'text-[#F5F5F7]',
                  )}
                >
                  {isStepCleared ? 'Mission cleared! Advancing...' : currentTourStep.actionPrompt}
                </div>
                {needsRouteSwitch ? (
                  <Button
                    type="button"
                    variant="emerald-outline"
                    size="xs"
                    onClick={() => router.push(currentTourStep.route)}
                  >
                    <Compass className="h-3 w-3" />
                    <span>Open Screen</span>
                  </Button>
                ) : null}
              </div>
            </div>

            {/* Footer Controls */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                {TOUR_STEPS.map((step, i) => {
                  const done = completedStepIds.includes(step.id);
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => jumpToStep(i)}
                      aria-label={`Jump to mission ${i + 1}`}
                      className={cn(
                        'h-1.5 rounded-full transition-all cursor-pointer',
                        i === tourStepIndex
                          ? 'w-5 bg-[#10B981]'
                          : done
                            ? 'w-2 bg-[#34D399]/65'
                            : 'w-1.5 bg-white/[0.20] hover:bg-white/[0.40]',
                      )}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                {tourStepIndex > 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={prevTourStep}
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span className="hidden sm:inline">Back</span>
                  </Button>
                ) : null}

                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={skipTourStep}
                  className="text-[#A1A1AA]"
                >
                  <SkipForward className="h-3 w-3" />
                  <span>Skip step</span>
                </Button>

                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  onClick={nextTourStep}
                  className="rounded-full"
                >
                  <span>
                    {tourStepIndex === totalTourSteps - 1 ? 'Finish' : 'Next'}
                  </span>
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}

export default GuidedTourOverlay;
