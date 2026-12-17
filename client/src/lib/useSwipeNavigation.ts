'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { haptic } from '@/components/feedback/haptic';

export interface SwipeCueState {
  direction: 'left' | 'right' | null;
  progress: number;
}

export interface UseSwipeNavigationOptions {
  /** Ordered mobile route paths for horizontal swipe switching (e.g. ['/dashboard', '/groups', '/spending']). */
  routes?: readonly string[];
  /** Custom callback when the user completes a swipe to the left (next item). */
  onSwipeLeft?: () => void;
  /** Custom callback when the user completes a swipe to the right (previous item). */
  onSwipeRight?: () => void;
  /** Enable/disable the listener (default true). */
  enabled?: boolean;
}

const IGNORED_SELECTOR =
  'input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="dialog"], [aria-modal="true"], [data-no-swipe], canvas, svg.recharts-surface';

const EDGE_GUARD_PX = 22;
const CUE_THRESHOLD_PX = 24;
const SWIPE_DISTANCE_PX = 64;
const SWIPE_DOMINANCE_RATIO = 1.8;
const CUE_DOMINANCE_RATIO = 1.6;
const SWIPE_MAX_DURATION_MS = 450;

function hasHorizontalScrollableAncestor(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  let el: Element | null = target;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.scrollWidth > el.clientWidth + 1) {
      const style = window.getComputedStyle(el);
      const overflowX = style.overflowX;
      if (overflowX === 'auto' || overflowX === 'scroll') {
        return true;
      }
    }
    el = el.parentElement;
  }
  return false;
}

/**
 * Conflict-free horizontal swipe navigation for mobile viewports (<768px).
 * Respects OS edge-back gestures, form controls, dialogs, charts, and
 * horizontally scrollable tab/chip strips. Returns lightweight cue state
 * for GPU-only directional edge feedback.
 */
export function useSwipeNavigation({
  routes,
  onSwipeLeft,
  onSwipeRight,
  enabled = true,
}: UseSwipeNavigationOptions): { cue: SwipeCueState } {
  const pathname = usePathname();
  const router = useRouter();
  const [cue, setCue] = useState<SwipeCueState>({ direction: null, progress: 0 });

  const routesRef = useRef(routes);
  const pathnameRef = useRef(pathname);
  const onLeftRef = useRef(onSwipeLeft);
  const onRightRef = useRef(onSwipeRight);
  const lastCueRef = useRef<SwipeCueState>({ direction: null, progress: 0 });

  useEffect(() => {
    routesRef.current = routes;
    pathnameRef.current = pathname;
    onLeftRef.current = onSwipeLeft;
    onRightRef.current = onSwipeRight;
  }, [routes, pathname, onSwipeLeft, onSwipeRight]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    let active = false;
    let canceled = false;
    let startX = 0;
    let startY = 0;
    let startTime = 0;

    const updateCue = (next: SwipeCueState) => {
      const prev = lastCueRef.current;
      if (
        prev.direction === next.direction &&
        Math.abs(prev.progress - next.progress) < 0.06 &&
        next.progress !== 0 &&
        next.progress !== 1
      ) {
        return;
      }
      lastCueRef.current = next;
      setCue(next);
    };

    const clearCue = () => {
      if (lastCueRef.current.direction !== null || lastCueRef.current.progress !== 0) {
        lastCueRef.current = { direction: null, progress: 0 };
        setCue({ direction: null, progress: 0 });
      }
    };

    const resolveTargets = (): { canLeft: boolean; canRight: boolean; nextRoute?: string; prevRoute?: string } => {
      const list = routesRef.current;
      if (list && list.length > 0) {
        const idx = list.indexOf(pathnameRef.current);
        if (idx !== -1) {
          const nextRoute = idx < list.length - 1 ? list[idx + 1] : undefined;
          const prevRoute = idx > 0 ? list[idx - 1] : undefined;
          return {
            canLeft: Boolean(nextRoute || onLeftRef.current),
            canRight: Boolean(prevRoute || onRightRef.current),
            nextRoute,
            prevRoute,
          };
        }
        return {
          canLeft: Boolean(onLeftRef.current),
          canRight: Boolean(onRightRef.current),
        };
      }
      return {
        canLeft: Boolean(onLeftRef.current),
        canRight: Boolean(onRightRef.current),
      };
    };

    const handleTouchStart = (e: TouchEvent) => {
      if (window.innerWidth >= 768 || e.touches.length !== 1) {
        active = false;
        return;
      }

      const touch = e.touches[0];
      if (touch.clientX < EDGE_GUARD_PX || touch.clientX > window.innerWidth - EDGE_GUARD_PX) {
        active = false;
        return;
      }

      const target = e.target;
      if (target instanceof Element && target.closest(IGNORED_SELECTOR)) {
        active = false;
        return;
      }

      if (hasHorizontalScrollableAncestor(target)) {
        active = false;
        return;
      }

      const targets = resolveTargets();
      if (!targets.canLeft && !targets.canRight) {
        active = false;
        return;
      }

      active = true;
      canceled = false;
      startX = touch.clientX;
      startY = touch.clientY;
      startTime = performance.now();
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!active || canceled || e.touches.length !== 1) return;

      const touch = e.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (absY > 18 && absY > absX) {
        canceled = true;
        clearCue();
        return;
      }

      if (absX > CUE_THRESHOLD_PX && absX > absY * CUE_DOMINANCE_RATIO) {
        const targets = resolveTargets();
        const dir: 'left' | 'right' = dx < 0 ? 'left' : 'right';
        if ((dir === 'left' && targets.canLeft) || (dir === 'right' && targets.canRight)) {
          const progress = Math.min(1, (absX - CUE_THRESHOLD_PX) / 56);
          updateCue({ direction: dir, progress });
        } else {
          clearCue();
        }
      } else {
        clearCue();
      }
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!active || canceled) {
        active = false;
        canceled = false;
        clearCue();
        return;
      }

      const dt = performance.now() - startTime;
      const touch = e.changedTouches[0];
      active = false;
      clearCue();

      if (!touch || dt >= SWIPE_MAX_DURATION_MS) return;

      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (absX <= SWIPE_DISTANCE_PX || absX <= absY * SWIPE_DOMINANCE_RATIO) {
        return;
      }

      const targets = resolveTargets();
      if (dx < 0 && targets.canLeft) {
        haptic('tick');
        if (onLeftRef.current) {
          onLeftRef.current();
        } else if (targets.nextRoute) {
          router.push(targets.nextRoute, { scroll: false });
        }
      } else if (dx > 0 && targets.canRight) {
        haptic('tick');
        if (onRightRef.current) {
          onRightRef.current();
        } else if (targets.prevRoute) {
          router.push(targets.prevRoute, { scroll: false });
        }
      }
    };

    const handleTouchCancel = () => {
      active = false;
      canceled = false;
      clearCue();
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchCancel, { passive: true });

    return () => {
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchCancel);
      clearCue();
    };
  }, [enabled, router]);

  return { cue };
}
