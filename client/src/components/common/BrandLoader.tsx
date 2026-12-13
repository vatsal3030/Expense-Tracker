'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Lock, RefreshCw, LogOut } from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';

export type BootPhase = 'session' | 'groups' | 'balances' | 'ready';

interface BrandLoaderProps {
  phase?: BootPhase;
  statusText?: string;
  onRetry?: () => void;
  onSignOut?: () => void;
  error?: boolean;
}

const PHASE_PROGRESS: Record<BootPhase, { progress: number; label: string }> = {
  session: { progress: 33, label: 'Checking your session' },
  groups: { progress: 66, label: 'Loading your groups' },
  balances: { progress: 100, label: 'Calculating balances' },
  ready: { progress: 100, label: 'Ready' },
};

export default function BrandLoader({
  phase = 'session',
  statusText,
  onRetry,
  onSignOut,
  error = false,
}: BrandLoaderProps) {
  const [mounted, setMounted] = useState(false);
  const [isStalled, setIsStalled] = useState(false);
  const [isSecure, setIsSecure] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined' && window.isSecureContext) {
      setIsSecure(true);
    }

    // 8-second stall detection
    const stallTimer = setTimeout(() => {
      setIsStalled(true);
    }, 8000);

    return () => clearTimeout(stallTimer);
  }, []);

  const currentPhase = PHASE_PROGRESS[phase] || PHASE_PROGRESS.session;
  const displayStatus = statusText || (isStalled ? 'Taking longer than usual…' : currentPhase.label);
  const progressPct = error ? 100 : currentPhase.progress;

  const content = (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 grid place-items-center min-h-[100dvh] bg-[#060608]/94 backdrop-blur-2xl select-none"
      style={{ zIndex: 'var(--z-loader)' }}
    >
      <div className="flex flex-col items-center gap-5 text-center px-4 max-w-sm">
        {/* 112px Glass Lens with Specular Rim & SVG Ring */}
        <div className="relative w-28 h-28 flex items-center justify-center rounded-full bg-white/[0.04] border border-white/15 shadow-[0_12px_40px_rgba(0,0,0,0.6)] backdrop-blur-xl overflow-hidden">
          {/* SVG Rotating Progress Arc */}
          <svg
            className={`absolute inset-0 w-full h-full -rotate-90 ${error ? '' : 'loader-ring'}`}
            viewBox="0 0 112 112"
          >
            <defs>
              <linearGradient id="owinoLoaderGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#34D399" />
              </linearGradient>
            </defs>
            {/* Background track */}
            <circle
              cx="56"
              cy="56"
              r="50"
              fill="none"
              stroke="rgba(255, 255, 255, 0.08)"
              strokeWidth="2.5"
            />
            {/* Foreground gradient arc */}
            <circle
              cx="56"
              cy="56"
              r="50"
              fill="none"
              stroke={error ? '#FB7185' : 'url(#owinoLoaderGrad)'}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="314"
              strokeDashoffset={error ? 0 : 314 - (314 * progressPct) / 100}
              className="transition-all duration-500 ease-out"
            />
          </svg>

          {/* Lens Sheen Sweep */}
          <div className="loader-sheen" />

          {/* Owino 48px Brand Logomark */}
          <div className="relative z-10 scale-110">
            <BrandLogo size="md" showText={false} asLink={false} />
          </div>
        </div>

        {/* Brand Name & Status Text */}
        <div className="space-y-1">
          <h2 className="text-xl font-bold tracking-tight text-white">Owino</h2>
          <p
            className={`text-[13px] font-medium transition-colors duration-200 ${
              error ? 'text-rose-400' : 'text-[#A1A1AA]'
            }`}
          >
            {error ? "Couldn't load your data" : displayStatus}
          </p>
        </div>

        {/* 180×3px Determinate Progress Bar */}
        <div className="w-[180px] h-[3px] rounded-full bg-white/10 overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ease-out rounded-full ${
              error ? 'bg-rose-500' : 'bg-gradient-to-r from-[#10B981] to-[#34D399]'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Secure Connection Badge (Render ONLY if window.isSecureContext) */}
        {isSecure && !error && !isStalled && (
          <div className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#71717A] pt-1">
            <Lock className="w-3.5 h-3.5 text-[#34D399]" />
            <span>Secure connection</span>
          </div>
        )}

        {/* Stall & Error Actions */}
        {(isStalled || error) && (
          <div className="flex items-center gap-2 pt-2 animate-fade-in">
            <button
              onClick={() => {
                if (onRetry) onRetry();
                else window.location.reload();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/15 text-[#F5F5F7] border border-white/10 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>

            {error && onSignOut && (
              <button
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (!mounted || typeof document === 'undefined') {
    return content;
  }

  const target = document.getElementById('overlay-root') || document.body;
  return createPortal(content, target);
}
