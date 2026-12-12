'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Handshake,
  Pause,
  Play,
  Sparkles,
  Trophy,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { TOUR_STEPS, useOnboarding } from '@/providers/OnboardingProvider';

interface TargetRect {
  top: number;
  left: number;
  width: number;
  height: number;
  bottom: number;
  right: number;
}

export default function GuidedTourOverlay() {
  const {
    isTourActive,
    tourStepIndex,
    currentTourStep,
    totalTourSteps,
    isAutoPlay,
    autoPlayProgress,
    showWelcomePill,
    startTour,
    pauseTour,
    resumeTour,
    toggleAutoPlay,
    nextTourStep,
    prevTourStep,
    jumpToStep,
    endTour,
    dismissWelcomePill,
  } = useOnboarding();

  const [isMobile, setIsMobile] = useState(false);
  const [rect, setRect] = useState<TargetRect | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ top: number; left: number } | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const handleMouseEnter = () => {
    if (isAutoPlay) pauseTour();
  };

  const handleMouseLeave = () => {
    resumeTour();
  };

  const updateTargetPosition = useCallback(() => {
    if (!isTourActive || !currentTourStep) {
      setRect(null);
      return;
    }

    let targetEl = document.querySelector(
      currentTourStep.targetSelector,
    ) as HTMLElement | null;

    if (isMobile) {
      if (currentTourStep.id === 'sidebar-nav') {
        targetEl =
          (document.querySelector('[data-tour="mobile-nav"]') as HTMLElement | null) ||
          targetEl;
      } else if (currentTourStep.id === 'fairscore-badge') {
        targetEl = null;
      }
    }

    if (!targetEl || targetEl.offsetParent === null) {
      setRect(null);
      if (typeof window !== 'undefined') {
        const tooltipW = 410;
        const tooltipH = 260;
        setTooltipPos({
          top: Math.max(20, Math.floor((window.innerHeight - tooltipH) / 2)),
          left: Math.max(16, Math.floor((window.innerWidth - tooltipW) / 2)),
        });
      }
      return;
    }

    const clientRect = targetEl.getBoundingClientRect();
    if (clientRect.width === 0 || clientRect.height === 0) {
      setRect(null);
      return;
    }

    setRect({
      top: clientRect.top,
      left: clientRect.left,
      width: clientRect.width,
      height: clientRect.height,
      bottom: clientRect.bottom,
      right: clientRect.right,
    });

    if (tooltipRef.current && typeof window !== 'undefined') {
      const tooltipBox = tooltipRef.current.getBoundingClientRect();
      const tooltipW = tooltipBox.width || 410;
      const tooltipH = tooltipBox.height || 260;
      const margin = 16;
      const placement = currentTourStep.preferredPlacement || 'bottom';

      let calcTop = 0;
      let calcLeft = 0;

      if (placement === 'bottom') {
        calcTop = clientRect.bottom + margin;
        calcLeft = clientRect.left + clientRect.width / 2 - tooltipW / 2;
        if (calcTop + tooltipH > window.innerHeight - 20) {
          calcTop = Math.max(20, clientRect.top - tooltipH - margin);
        }
      } else if (placement === 'top') {
        calcTop = clientRect.top - tooltipH - margin;
        calcLeft = clientRect.left + clientRect.width / 2 - tooltipW / 2;
        if (calcTop < 20) {
          calcTop = clientRect.bottom + margin;
        }
      } else if (placement === 'right') {
        calcLeft = clientRect.right + margin;
        calcTop = clientRect.top + clientRect.height / 2 - tooltipH / 2;
        if (calcLeft + tooltipW > window.innerWidth - 20) {
          calcLeft = Math.max(20, clientRect.left - tooltipW - margin);
        }
      } else {
        calcLeft = clientRect.left - tooltipW - margin;
        calcTop = clientRect.top + clientRect.height / 2 - tooltipH / 2;
        if (calcLeft < 20) {
          calcLeft = clientRect.right + margin;
        }
      }

      const minLeft = 16;
      const maxLeft = Math.max(16, window.innerWidth - tooltipW - 16);
      const minTop = 16;
      const maxTop = Math.max(16, window.innerHeight - tooltipH - 16);

      setTooltipPos({
        top: Math.min(Math.max(calcTop, minTop), maxTop),
        left: Math.min(Math.max(calcLeft, minLeft), maxLeft),
      });
    }
  }, [isTourActive, currentTourStep, isMobile]);

  useEffect(() => {
    if (!isTourActive || !currentTourStep) return;

    const timer = setTimeout(() => {
      const targetEl = document.querySelector(
        currentTourStep.targetSelector,
      ) as HTMLElement | null;
      if (targetEl) {
        targetEl.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
          inline: 'nearest',
        });
        setTimeout(updateTargetPosition, 300);
      } else {
        updateTargetPosition();
      }
    }, 50);

    return () => clearTimeout(timer);
  }, [isTourActive, currentTourStep, tourStepIndex, updateTargetPosition]);

  useEffect(() => {
    if (!isTourActive) return;

    const handleUpdate = () => {
      requestAnimationFrame(updateTargetPosition);
    };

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
      } else if (e.key === ' ') {
        const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
        if (tag !== 'input' && tag !== 'textarea') {
          e.preventDefault();
          toggleAutoPlay();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTourActive, endTour, nextTourStep, prevTourStep, toggleAutoPlay]);

  const pad = 8;
  const cutoutX = rect ? Math.max(0, rect.left - pad) : 0;
  const cutoutY = rect ? Math.max(0, rect.top - pad) : 0;
  const cutoutW = rect ? rect.width + pad * 2 : 0;
  const cutoutH = rect ? rect.height + pad * 2 : 0;

  const renderStepIcon = (type: string) => {
    switch (type) {
      case 'quickadd':
        return <Zap className="h-4 w-4 text-[#34D399]" />;
      case 'radar':
        return <Wallet className="h-4 w-4 text-[#34D399]" />;
      case 'settle':
        return <Handshake className="h-4 w-4 text-[#34D399]" />;
      case 'workspaces':
        return <Users className="h-4 w-4 text-[#A5B4FC]" />;
      case 'fairscore':
        return <Trophy className="h-4 w-4 text-[#FBBF24]" />;
      default:
        return <Sparkles className="h-4 w-4 text-[#34D399]" />;
    }
  };

  const mobilePlacementStyle: React.CSSProperties = rect
    ? rect.top > (typeof window !== 'undefined' ? window.innerHeight / 2 : 400)
      ? { top: 16, left: 14, right: 14 }
      : { bottom: 76, left: 14, right: 14 }
    : { bottom: 84, left: 14, right: 14 };

  const desktopPlacementStyle: React.CSSProperties = tooltipPos
    ? { top: tooltipPos.top, left: tooltipPos.left, width: 410 }
    : {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: 410,
      };

  return (
    <>
      {/* 1. Non-Intrusive Welcome Tour Pill */}
      {showWelcomePill && !isTourActive && (
        <div
          role="region"
          aria-label="Explore FairShare tour invite"
          className="fixed bottom-20 sm:bottom-6 right-4 sm:right-6 z-[1200] flex items-center gap-3 rounded-2xl bg-[#0D0D10]/95 backdrop-blur-xl border border-white/[0.12] shadow-[0_20px_48px_-8px_rgba(0,0,0,0.85)] px-3.5 py-2.5 max-w-[calc(100vw-32px)]"
        >
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-[#34D399]">
            <Sparkles className="h-4 w-4" />
          </div>

          <div className="min-w-0 pr-1">
            <div className="text-xs font-semibold text-[#F5F5F7] truncate">
              Explore FairShare
            </div>
            <div className="text-[11px] text-[#71717A] truncate">
              Quick 5-step feature tour
            </div>
          </div>

          <Button
            type="button"
            variant="primary"
            size="xs"
            onClick={() => startTour(0, true)}
            className="rounded-full shrink-0"
          >
            <Play className="h-3 w-3" />
            <span>Start Tour</span>
          </Button>

          <button
            type="button"
            onClick={dismissWelcomePill}
            aria-label="Dismiss tour prompt"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#71717A] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* 2. Interactive Spotlight Canvas & Cutout Mask */}
      {isTourActive && currentTourStep && (
        <div className="fixed inset-0 z-[99990] pointer-events-none">
          <svg
            width="100%"
            height="100%"
            className="fixed inset-0 w-screen h-screen pointer-events-none"
          >
            <defs>
              <mask id="owino-tour-spotlight-mask">
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {rect ? (
                  <rect
                    x={cutoutX}
                    y={cutoutY}
                    width={cutoutW}
                    height={cutoutH}
                    rx="14"
                    ry="14"
                    fill="black"
                  />
                ) : null}
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill="rgba(4, 4, 6, 0.78)"
              mask="url(#owino-tour-spotlight-mask)"
              className="pointer-events-auto"
              onClick={endTour}
            />
          </svg>

          {/* Emerald Highlight Frame around Target */}
          {rect ? (
            <div
              style={{
                top: cutoutY,
                left: cutoutX,
                width: cutoutW,
                height: cutoutH,
              }}
              className="fixed rounded-[14px] border-2 border-[#10B981]/80 shadow-[0_0_24px_rgba(16,185,129,0.35),inset_0_0_12px_rgba(16,185,129,0.15)] pointer-events-none transition-all duration-300 z-[99995]"
            />
          ) : null}

          {/* 3. Pure Obsidian Tour HUD Card */}
          <div
            ref={tooltipRef}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            style={isMobile ? mobilePlacementStyle : desktopPlacementStyle}
            className={cn(
              'fixed z-[100000] pointer-events-auto overflow-hidden',
              'rounded-2xl bg-[#0D0D10]/96 backdrop-blur-2xl border border-white/[0.12]',
              'shadow-[0_24px_60px_-10px_rgba(0,0,0,0.9)] p-4 sm:p-5',
              isMobile ? 'mx-auto max-w-[calc(100vw-28px)]' : 'max-w-[calc(100vw-32px)]',
            )}
          >
            {/* Auto-Play Countdown Bar */}
            {isAutoPlay ? (
              <div
                style={{ width: `${autoPlayProgress}%` }}
                className="absolute top-0 left-0 h-[3px] bg-[#10B981] shadow-[0_0_10px_rgba(16,185,129,0.6)] transition-[width] duration-75 ease-linear"
              />
            ) : null}

            {/* HUD Header */}
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#141418] border border-white/[0.10]">
                  {renderStepIcon(currentTourStep.iconType)}
                </span>
                <Badge variant="emerald" className="uppercase tracking-wider">
                  {currentTourStep.badge}
                </Badge>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={toggleAutoPlay}
                  className={cn(
                    'inline-flex items-center gap-1 h-6 px-2.5 rounded-full border text-[11px] font-semibold transition-colors cursor-pointer',
                    isAutoPlay
                      ? 'bg-[#10B981]/14 border-[#10B981]/35 text-[#34D399]'
                      : 'bg-transparent border-white/[0.12] text-[#A1A1AA] hover:text-[#F5F5F7]',
                  )}
                >
                  {isAutoPlay ? (
                    <Pause className="h-3 w-3" />
                  ) : (
                    <Play className="h-3 w-3" />
                  )}
                  <span>{isAutoPlay ? 'Auto' : 'Paused'}</span>
                </button>

                <button
                  type="button"
                  onClick={endTour}
                  aria-label="Exit tour"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-[#71717A] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <h3 className="text-base font-bold tracking-tight text-[#F5F5F7]">
              {currentTourStep.title}
            </h3>
            <p className="text-xs font-medium text-[#34D399] mt-0.5 mb-2.5">
              {currentTourStep.subtitle}
            </p>
            <p className="text-xs sm:text-[13px] text-[#A1A1AA] leading-relaxed mb-3.5">
              {currentTourStep.description}
            </p>

            {currentTourStep.gameTip ? (
              <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-3 flex items-start gap-2 mb-4">
                <CheckCircle2 className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
                <span className="text-[11px] font-medium text-[#A1A1AA] leading-relaxed">
                  {currentTourStep.gameTip}
                </span>
              </div>
            ) : null}

            {/* Footer Dots & Navigation */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                {TOUR_STEPS.map((step, i) => (
                  <button
                    key={step.id}
                    type="button"
                    onClick={() => jumpToStep(i)}
                    aria-label={`Jump to step ${i + 1}`}
                    className={cn(
                      'h-1.5 rounded-full transition-all cursor-pointer',
                      i === tourStepIndex
                        ? 'w-5 bg-[#10B981]'
                        : 'w-1.5 bg-white/[0.20] hover:bg-white/[0.40]',
                    )}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                {tourStepIndex > 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    onClick={prevTourStep}
                  >
                    <ArrowLeft className="h-3 w-3" />
                    <span>Back</span>
                  </Button>
                ) : null}

                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  onClick={nextTourStep}
                  className="rounded-full"
                >
                  <span>
                    {tourStepIndex === totalTourSteps - 1
                      ? 'Finish Tour'
                      : 'Next'}
                  </span>
                  <ArrowRight className="h-3 w-3" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
