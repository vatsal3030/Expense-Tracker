export type HapticKind = 'tick' | 'light' | 'medium' | 'success' | 'warning' | 'error';

const PATTERNS: Record<HapticKind, number | number[]> = {
  tick: 8,
  light: 12,
  medium: 20,
  success: [12, 40, 18],
  warning: [20, 50, 20],
  error: [30, 60, 30, 60, 30],
};

export function haptic(kind: HapticKind): void {
  if (typeof window === 'undefined' || typeof navigator === 'undefined' || !('vibrate' in navigator)) {
    return;
  }
  try {
    if (localStorage.getItem('owino:haptics') === 'off') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // Graceful fallback when vibrating is blocked by OS or browser permissions
  }
}

