'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

const MAX_PROGRESS_MS = 5000;

/**
 * Non-blocking top navigation progress bar.
 * - Tracks every timer in refs so aborted/completed navigations never resurrect the bar.
 * - Ignores modifier clicks, same-route clicks, hash links, downloads, and external links.
 * - Auto-dismisses on route commit, popstate, pageshow, visibility change, or 5s timeout.
 * - Strictly pointer-events-none so it can never block or freeze mobile touch interactions.
 */
export default function TopProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() ?? ''}`;

  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);

  const activeRef = useRef(false);
  const timersRef = useRef<number[]>([]);
  const safetyTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  const clearScheduledTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  }, []);

  const resetImmediately = useCallback(() => {
    clearScheduledTimers();
    activeRef.current = false;
    setVisible(false);
    setProgress(0);
  }, [clearScheduledTimers]);

  const completeNavigation = useCallback(() => {
    if (!activeRef.current) return;
    clearScheduledTimers();
    activeRef.current = false;
    setProgress(100);
    finishTimerRef.current = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
      finishTimerRef.current = null;
    }, 180);
  }, [clearScheduledTimers]);

  const startNavigation = useCallback(() => {
    clearScheduledTimers();
    activeRef.current = true;
    setVisible(true);
    setProgress(22);

    timersRef.current.push(
      window.setTimeout(() => {
        if (activeRef.current) setProgress((p) => (p < 62 ? 62 : p));
      }, 140),
      window.setTimeout(() => {
        if (activeRef.current) setProgress((p) => (p < 82 ? 82 : p));
      }, 420),
    );

    // Hard safety cap so a cancelled/slow navigation can never strand the bar
    safetyTimerRef.current = window.setTimeout(() => {
      resetImmediately();
    }, MAX_PROGRESS_MS);
  }, [clearScheduledTimers, resetImmediately]);

  // Complete progress whenever route path or query string commits
  useEffect(() => {
    completeNavigation();
  }, [routeKey, completeNavigation]);

  // Safety cleanup on browser history restore, tab backgrounding, or unmount
  useEffect(() => {
    const onPageShow = () => resetImmediately();
    const onPopState = () => completeNavigation();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') resetImmediately();
    };

    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('popstate', onPopState);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      clearScheduledTimers();
    };
  }, [clearScheduledTimers, completeNavigation, resetImmediately]);

  // Global listener for real internal link navigations only
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;

      const anchor = (e.target as HTMLElement | null)?.closest('a');
      if (!anchor) return;
      if (anchor.hasAttribute('download') || anchor.dataset.noProgress === 'true') return;
      if (anchor.target && anchor.target !== '_self') return;

      const rawHref = anchor.getAttribute('href');
      if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('mailto:') || rawHref.startsWith('tel:')) {
        return;
      }

      let url: URL;
      try {
        url = new URL(anchor.href, window.location.origin);
      } catch {
        return;
      }

      if (url.origin !== window.location.origin) return;
      const samePath = url.pathname === window.location.pathname;
      const sameQuery = url.search === window.location.search;
      if (samePath && sameQuery) return;

      startNavigation();
    };

    document.addEventListener('click', handleClick, { capture: true });
    return () => {
      document.removeEventListener('click', handleClick, { capture: true });
    };
  }, [startNavigation]);

  if (!visible) return null;

  return (
    <div
      role="progressbar"
      aria-label="Page loading"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
      className="fixed top-0 left-0 right-0 h-[2.5px] pointer-events-none select-none overflow-hidden"
      style={{
        zIndex: 'var(--z-loader)',
        marginTop: 'var(--safe-top, 0px)',
      }}
    >
      <div
        className="h-full w-full origin-left bg-gradient-to-r from-[#2FD39A]/65 via-[#2FD39A] to-[#6EE7B7] shadow-[0_0_8px_rgba(47,211,154,0.55)] transition-transform duration-200 ease-out"
        style={{
          transform: `scaleX(${Math.max(0.05, Math.min(1, progress / 100))})`,
        }}
      />
    </div>
  );
}
