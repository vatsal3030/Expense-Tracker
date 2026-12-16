'use client';

import React, { useEffect, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface OwinoInteractiveLoaderProps {
  variant?: 'inline' | 'fullscreen';
  statusText?: string;
  onRetry?: () => void;
  onSignOut?: () => void;
  isStalled?: boolean;
  className?: string;
  /** Delay before revealing the full branded loader card (default 1200ms). */
  delayMs?: number;
  /** Optional skeleton content shown while waiting for delayMs to elapse. */
  fallback?: React.ReactNode;
}

const SYNC_STAGES = [
  'Balancing active ledgers',
  'Calculating net ₹ positions',
  'Preparing UPI channels',
] as const;

const LEDGER_TIPS = [
  'Greedy debt matching turns 9 back-and-forth IOUs into ~3 direct transfers.',
  'Press Ctrl + K (or tap search) anywhere to jump across groups or bills.',
  'Drafts on Expense Creator & Financial Profile auto-save cleanly against accidental refreshes.',
  'True Spend isolates what left your pocket from amounts friends owe back.',
] as const;

export default function OwinoInteractiveLoader({
  variant = 'inline',
  statusText,
  onRetry,
  onSignOut,
  isStalled = false,
  className,
  delayMs = 1200,
  fallback,
}: OwinoInteractiveLoaderProps) {
  const [stageIdx, setStageIdx] = useState(0);
  const [tipIdx, setTipIdx] = useState(0);
  const [pulseCount, setPulseCount] = useState(0);
  const [pastDelay, setPastDelay] = useState(delayMs <= 0);

  useEffect(() => {
    if (delayMs <= 0) {
      setPastDelay(true);
      return;
    }
    setPastDelay(false);
    const delayTimer = setTimeout(() => {
      setPastDelay(true);
    }, delayMs);
    return () => clearTimeout(delayTimer);
  }, [delayMs]);

  useEffect(() => {
    const timer = setInterval(() => {
      setStageIdx((prev) => (prev + 1) % SYNC_STAGES.length);
    }, 1600);
    return () => clearInterval(timer);
  }, []);

  const handleCycleTip = () => {
    setTipIdx((prev) => (prev + 1) % LEDGER_TIPS.length);
    setPulseCount((prev) => prev + 1);
  };

  if (!pastDelay && !isStalled) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    return (
      <div
        role="status"
        aria-label={statusText || 'Loading'}
        className={cn(
          'w-full space-y-4 py-4 animate-pulse',
          variant === 'fullscreen' ? 'max-w-[960px] mx-auto px-5' : '',
          className,
        )}
      >
        <div className="space-y-2">
          <div className="h-7 w-48 rounded-lg bg-white/[0.06]" />
          <div className="h-4 w-72 max-w-full rounded-md bg-white/[0.04]" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="h-24 rounded-xl bg-white/[0.05] border border-white/[0.06]" />
          <div className="h-24 rounded-xl bg-white/[0.05] border border-white/[0.06]" />
          <div className="h-24 rounded-xl bg-white/[0.05] border border-white/[0.06]" />
        </div>
        <div className="h-52 rounded-xl bg-white/[0.04] border border-white/[0.06]" />
      </div>
    );
  }

  const activeStage = statusText || SYNC_STAGES[stageIdx];

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-center justify-center w-full select-none',
        variant === 'fullscreen' ? 'min-h-[320px] px-5 py-8' : 'min-h-[46vh] px-4 py-10',
        className,
      )}
    >
      <div className="w-full max-w-[380px] rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-5 sm:p-6 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.75)]">
        {/* Interactive Ledger Equilibrium Core */}
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={handleCycleTip}
            aria-label="Cycle ledger tip and sync pulse"
            className="relative h-14 w-14 shrink-0 rounded-xl bg-[#10B981]/10 border border-[#10B981]/30 flex items-center justify-center group cursor-pointer active:scale-95 transition-transform focus-visible:outline-2 focus-visible:outline-[#10B981]"
          >
            {/* Outer breathing arc */}
            <svg
              width="48"
              height="48"
              viewBox="0 0 48 48"
              className="motion-safe:animate-[spin_3.2s_linear_infinite]"
              aria-hidden="true"
            >
              <circle
                cx="24"
                cy="24"
                r="20"
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth="2.5"
              />
              <path
                d="M24 4 A20 20 0 0 1 44 24"
                fill="none"
                stroke="#10B981"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="44" cy="24" r="2.2" fill="#34D399" />
            </svg>
            <span
              key={pulseCount}
              className="absolute inset-0 flex items-center justify-center text-lg font-extrabold text-[#34D399] tabular-nums"
            >
              ₹
            </span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-[#F5F5F7]">
                Owino Sync
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-[#10B981]/15 border border-[#10B981]/30 px-1.5 py-0.5 text-[10px] font-semibold text-[#34D399]">
                Live
              </span>
            </div>
            <p className="mt-1 text-xs text-[#A1A1AA] truncate">
              {isStalled ? 'Taking longer than expected...' : activeStage}
            </p>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full w-1/2 rounded-full bg-gradient-to-r from-[#059669] via-[#10B981] to-[#34D399] motion-safe:animate-[pulse_1.4s_ease-in-out_infinite]" />
            </div>
          </div>
        </div>

        {/* Interactive Tip Pill (tap to explore tips while waiting) */}
        <button
          type="button"
          onClick={handleCycleTip}
          className="mt-4 w-full text-left rounded-xl bg-[#141418] hover:bg-[#18181D] border border-white/[0.08] px-3.5 py-2.5 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between gap-2 text-[10.5px] font-semibold text-[#34D399]">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3 w-3" />
              Ledger Insight {tipIdx + 1}/{LEDGER_TIPS.length}
            </span>
            <span className="text-[#71717A] group-hover:text-[#A1A1AA] transition-colors">
              Tap for next →
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#D4D4D8]">
            {LEDGER_TIPS[tipIdx]}
          </p>
        </button>

        {isStalled && (onRetry || onSignOut) ? (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="flex-1 h-9 px-3 rounded-lg bg-[#10B981] text-[#04110B] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#34D399] transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Sync
              </button>
            ) : null}
            {onSignOut ? (
              <button
                type="button"
                onClick={onSignOut}
                className="h-9 px-3 rounded-lg bg-white/[0.05] border border-white/[0.1] text-[#D4D4D8] text-xs font-medium hover:bg-white/[0.09] transition-colors cursor-pointer"
              >
                Sign out
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
