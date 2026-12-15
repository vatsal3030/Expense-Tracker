'use client';

import React, { useEffect } from 'react';
import { useReducedMotion } from 'motion/react';
import BrandLogo from '@/components/brand/BrandLogo';
import ResultMark from '@/components/feedback/ResultMark';
import { haptic } from '@/components/feedback/haptic';

interface AuthSuccessOverlayProps {
  visible: boolean;
  title?: string;
  subtitle?: string;
  onComplete: () => void;
  delayMs?: number;
}

/**
 * Brief celebratory post-authentication transition overlay reusing ResultMark & BrandLogo.
 * Respects prefers-reduced-motion by collapsing animation wait automatically.
 */
export default function AuthSuccessOverlay({
  visible,
  title = 'Welcome back',
  subtitle = 'Opening your workspace...',
  onComplete,
  delayMs = 620,
}: AuthSuccessOverlayProps) {
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!visible) return;
    haptic('success');
    const wait = prefersReducedMotion ? 100 : delayMs;
    const timer = window.setTimeout(onComplete, wait);
    return () => window.clearTimeout(timer);
  }, [visible, delayMs, onComplete, prefersReducedMotion]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[1500] bg-[#060608]/95 backdrop-blur-md flex items-center justify-center px-4"
    >
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[460px] h-[280px] rounded-full bg-[#10B981]/[0.12] blur-[110px]" />
      </div>

      <div className="relative z-10 w-full max-w-xs rounded-xl bg-[#0D0D10] border border-[#10B981]/30 p-6 text-center shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] owino-route-enter">
        <div className="flex justify-center mb-3">
          <BrandLogo size="sm" asLink={false} />
        </div>

        <div className="flex justify-center mb-3">
          <ResultMark status="success" size={72} />
        </div>

        <h2 className="text-lg font-extrabold tracking-tight text-[#F5F5F7]">
          {title}
        </h2>
        <p className="mt-1 text-xs text-[#A1A1AA]">{subtitle}</p>

        <div className="mt-4 h-1 w-full overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full rounded-full bg-[#10B981] owino-auth-progress"
            style={{
              animationDuration: `${prefersReducedMotion ? 100 : delayMs}ms`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
