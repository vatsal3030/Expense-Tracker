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
      className="fixed inset-0 z-[1500] bg-[#171A1C]/95 backdrop-blur-md flex items-center justify-center px-4"
    >
      <div className="relative z-10 w-full max-w-xs rounded-xl bg-[#252B2E] border border-[#10B981]/30 p-6 text-center shadow-[0_24px_60px_-16px_rgba(0,0,0,0.45)] owino-route-enter">
        <div className="flex justify-center mb-3">
          <BrandLogo size="sm" asLink={false} />
        </div>

        <div className="flex justify-center mb-3">
          <ResultMark status="success" size={72} />
        </div>

        <h2 className="text-lg font-extrabold tracking-tight text-[#F3F4F6]">
          {title}
        </h2>
        <p className="mt-1 text-xs text-[#A1A9AD]">{subtitle}</p>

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
