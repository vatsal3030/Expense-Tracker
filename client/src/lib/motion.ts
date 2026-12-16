'use client';

import { useReducedMotion } from 'motion/react';

export const SPRING_SNAPPY = {
  type: 'spring' as const,
  stiffness: 500,
  damping: 38,
  mass: 0.7,
};

export const SPRING_SOFT = {
  type: 'spring' as const,
  stiffness: 280,
  damping: 30,
  mass: 0.9,
};

export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

export const MOTION_DURATION = {
  micro: 0.14,
  base: 0.24,
  celebrate: 0.7,
  reduced: 0.1,
} as const;

/**
 * Returns true when non-essential motion should run.
 * Always degrades gracefully to short opacity fades when reduced motion is requested.
 */
export function useMotionOk(): boolean {
  const prefersReduced = useReducedMotion();
  return !prefersReduced;
}

export type MotionHapticKind = 'light' | 'success' | 'error';

const HAPTIC_PATTERNS: Record<MotionHapticKind, number | number[]> = {
  light: 8,
  success: 10,
  error: [10, 40, 10],
};

/**
 * Safely triggers a subtle haptic pulse on supporting mobile browsers.
 * Respects user opt-out (`owino:haptics=off`) and prefers-reduced-motion.
 */
export function triggerHaptic(kind: MotionHapticKind): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  try {
    if (localStorage.getItem('owino:haptics') === 'off') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    navigator.vibrate?.(HAPTIC_PATTERNS[kind]);
  } catch {
    // Ignore when blocked by browser permissions or unsupported platform
  }
}
