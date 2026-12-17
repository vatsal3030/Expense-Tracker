'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { isAppShellRoute } from '@/components/layout/PersistentAppShell';

const SPLASH_SESSION_KEY = 'owino_splash_shown';
const FADE_START_MS = 860;
const UNMOUNT_MS = 1100;

type SplashPhase = 'hidden' | 'playing' | 'fading';

function isStandalonePwa(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const mq = window.matchMedia?.('(display-mode: standalone)').matches;
    const iosStandalone = Boolean(
      (window.navigator as Navigator & { standalone?: boolean }).standalone,
    );
    return Boolean(mq || iosStandalone);
  } catch {
    return false;
  }
}

/**
 * One-shot animated vector entrance on PWA standalone launch or first app-shell
 * route per browser session. Always returns null during SSR and skips on `/`
 * marketing landing pages in regular browsers so SEO LCP stays unblocked.
 */
export default function StartupSplash() {
  const pathname = usePathname();
  const uid = useId().replace(/:/g, '');
  const [phase, setPhase] = useState<SplashPhase>('hidden');
  const timersRef = useRef<number[]>([]);
  const startedRef = useRef(false);

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => clearTimers, []);

  useEffect(() => {
    if (typeof window === 'undefined' || startedRef.current) return;

    try {
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        startedRef.current = true;
        return;
      }
      if (window.sessionStorage.getItem(SPLASH_SESSION_KEY) === '1') {
        startedRef.current = true;
        return;
      }
    } catch {
      startedRef.current = true;
      return;
    }

    const shouldPlay = isStandalonePwa() || isAppShellRoute(pathname);
    if (!shouldPlay) return;

    startedRef.current = true;
    try {
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // Storage unavailable — still show gracefully once this mount
    }

    setPhase('playing');
    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, FADE_START_MS);
    const doneTimer = window.setTimeout(() => {
      setPhase('hidden');
    }, UNMOUNT_MS);
    timersRef.current = [fadeTimer, doneTimer];
  }, [pathname]);

  useEffect(() => {
    if (phase === 'hidden') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearTimers();
        setPhase('hidden');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [phase]);

  if (phase === 'hidden') return null;

  const dismissNow = () => {
    clearTimers();
    setPhase('hidden');
  };

  const bgId = `splash-bg-${uid}`;
  const arcAId = `splash-arca-${uid}`;
  const arcBId = `splash-arcb-${uid}`;
  const slashId = `splash-slash-${uid}`;
  const clipId = `splash-clip-${uid}`;

  return (
    <div
      role="presentation"
      aria-hidden="true"
      onPointerDown={dismissNow}
      className={[
        'fixed inset-0 z-[9998] flex flex-col items-center justify-center bg-[#0D1B17] select-none',
        'transition-opacity duration-[240ms] ease-out',
        phase === 'fading' ? 'opacity-0 pointer-events-none' : 'opacity-100 cursor-pointer',
      ].join(' ')}
    >
      {/* Subtle deep forest ambient depth */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(420px 320px at 50% 48%, rgba(25, 120, 87, 0.22) 0%, rgba(13, 27, 23, 0) 70%)',
        }}
      />

      <div className="relative flex flex-col items-center gap-4">
        <div className="relative h-20 w-20">
          <svg
            width="80"
            height="80"
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-full w-full overflow-visible drop-shadow-[0_14px_34px_rgba(0,0,0,0.5)]"
          >
            <defs>
              <linearGradient id={bgId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
                <stop stopColor="#193A2E" />
                <stop offset="1" stopColor="#0D1B17" />
              </linearGradient>
              <linearGradient id={arcAId} x1="11" y1="11" x2="31" y2="27" gradientUnits="userSpaceOnUse">
                <stop stopColor="#4CE4AE" />
                <stop offset="1" stopColor="#197857" />
              </linearGradient>
              <linearGradient id={arcBId} x1="17" y1="36" x2="36" y2="18" gradientUnits="userSpaceOnUse">
                <stop stopColor="#F3F6F1" />
                <stop offset="1" stopColor="#7CECC3" />
              </linearGradient>
              <linearGradient id={slashId} x1="16" y1="32" x2="32" y2="16" gradientUnits="userSpaceOnUse">
                <stop stopColor="#3AE0A5" />
                <stop offset="0.52" stopColor="#F3F6F1" />
                <stop offset="1" stopColor="#4CE4AE" />
              </linearGradient>
              <clipPath id={clipId}>
                <rect x="3" y="3" width="42" height="42" rx="12" />
              </clipPath>
            </defs>

            {/* Squircle base */}
            <rect
              x="3"
              y="3"
              width="42"
              height="42"
              rx="12"
              fill={`url(#${bgId})`}
              stroke="rgba(240, 244, 236, 0.16)"
              strokeWidth="1.25"
            />

            {/* Outer ring stroke draw */}
            <rect
              x="3"
              y="3"
              width="42"
              height="42"
              rx="12"
              pathLength="1"
              stroke="rgba(76, 228, 174, 0.58)"
              strokeWidth="1.4"
              strokeDasharray="1"
              strokeDashoffset="1"
              style={{
                animation: 'splash-draw 520ms cubic-bezier(0.22, 1, 0.36, 1) 40ms forwards',
              }}
            />

            {/* Receipt corner notch accent */}
            <path
              d="M34 9.5H36.5C37.6046 9.5 38.5 10.3954 38.5 11.5V14"
              pathLength="1"
              stroke="rgba(76, 228, 174, 0.55)"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeDasharray="1"
              strokeDashoffset="1"
              style={{
                animation: 'splash-draw 260ms cubic-bezier(0.22, 1, 0.36, 1) 360ms forwards',
              }}
            />

            {/* Upper-left creditor arc */}
            <path
              d="M14.2 29.2C11.7 24.4 13.0 18.2 17.5 14.9C21.3 12.1 26.4 12.2 30.0 14.8"
              pathLength="1"
              stroke={`url(#${arcAId})`}
              strokeWidth="3.3"
              strokeLinecap="round"
              strokeDasharray="1"
              strokeDashoffset="1"
              style={{
                animation: 'splash-draw 420ms cubic-bezier(0.22, 1, 0.36, 1) 120ms forwards',
              }}
            />

            {/* Lower-right settlement arc */}
            <path
              d="M33.8 18.8C36.3 23.6 35.0 29.8 30.5 33.1C26.7 35.9 21.6 35.8 18.0 33.2"
              pathLength="1"
              stroke={`url(#${arcBId})`}
              strokeWidth="3.3"
              strokeLinecap="round"
              strokeDasharray="1"
              strokeDashoffset="1"
              style={{
                animation: 'splash-draw 420ms cubic-bezier(0.22, 1, 0.36, 1) 180ms forwards',
              }}
            />

            {/* Fair-split diagonal slash */}
            <line
              x1="17.5"
              y1="30.5"
              x2="30.5"
              y2="17.5"
              pathLength="1"
              stroke={`url(#${slashId})`}
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeDasharray="1"
              strokeDashoffset="1"
              style={{
                animation: 'splash-draw 280ms cubic-bezier(0.22, 1, 0.36, 1) 340ms forwards',
              }}
            />

            {/* Dual balance nodes */}
            <circle
              cx="19"
              cy="19"
              r="2.35"
              fill="#4CE4AE"
              style={{
                transformOrigin: '19px 19px',
                animation: 'splash-node-pop 260ms cubic-bezier(0.34, 1.56, 0.64, 1) 420ms both',
              }}
            />
            <circle
              cx="29"
              cy="29"
              r="2.35"
              fill="#F3F6F1"
              style={{
                transformOrigin: '29px 29px',
                animation: 'splash-node-pop 260ms cubic-bezier(0.34, 1.56, 0.64, 1) 470ms both',
              }}
            />

            {/* Subtle receipt glint sweep */}
            <g clipPath={`url(#${clipId})`}>
              <rect
                x="14"
                y="-8"
                width="14"
                height="64"
                fill="rgba(243, 246, 241, 0.24)"
                style={{
                  animation: 'splash-glint 520ms cubic-bezier(0.22, 1, 0.36, 1) 380ms both',
                }}
              />
            </g>
          </svg>
        </div>

        <span
          className="font-heading text-[26px] font-extrabold leading-none text-[#F3F6F1]"
          style={{
            animation: 'splash-wordmark-rise 400ms cubic-bezier(0.22, 1, 0.36, 1) 320ms both',
          }}
        >
          Owino
        </span>
      </div>
    </div>
  );
}
