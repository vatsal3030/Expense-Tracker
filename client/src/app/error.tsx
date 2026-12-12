'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  HandCoins,
  Home,
  LayoutDashboard,
  LifeBuoy,
  RefreshCw,
  ShieldAlert,
  TrendingDown,
  Users,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';

const RECOVERY_LINKS = [
  { label: 'Spending', href: '/spending', icon: TrendingDown },
  { label: 'Groups', href: '/groups', icon: Users },
  { label: 'Settlements', href: '/settlements', icon: HandCoins },
];

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [showDetails, setShowDetails] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [copiedDigest, setCopiedDigest] = useState(false);

  useEffect(() => {
    console.error('Owino Application Interruption:', error);
  }, [error]);

  const handleRetry = () => {
    setRetrying(true);
    setTimeout(() => {
      reset();
      setRetrying(false);
    }, 350);
  };

  const handleCopyDigest = () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    const payload = [
      error?.name || 'Error',
      error?.message || 'Runtime exception',
      error?.digest ? `Digest: ${error.digest}` : null,
    ]
      .filter(Boolean)
      .join(' | ');
    navigator.clipboard.writeText(payload).then(() => {
      setCopiedDigest(true);
      setTimeout(() => setCopiedDigest(false), 2000);
    }).catch(() => {});
  };

  const isNetworkIssue =
    error?.message?.toLowerCase().includes('fetch') ||
    error?.message?.toLowerCase().includes('network');

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#060608] text-[#F5F5F7] flex flex-col justify-between overflow-x-clip">
      {/* Subtle Rose & Emerald Ambient Glow */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute top-[22%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[320px] rounded-full bg-[#FB7185]/[0.07] blur-[130px]" />
        <div className="absolute bottom-[18%] left-1/2 -translate-x-1/2 w-[440px] h-[260px] rounded-full bg-[#10B981]/[0.04] blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      {/* Header */}
      <header className="relative z-10 w-full px-4 sm:px-6 py-3.5 flex items-center justify-between border-b border-white/[0.08] bg-[#060608]/85 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <BrandLogo size="sm" showText asLink href="/" />
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#FB7185]/12 border border-[#FB7185]/30 px-2.5 py-0.5 text-[11px] font-mono text-[#FDA4AF]">
            {isNetworkIssue ? 'NETWORK FAULT' : '500 • RECOVERY'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => window.history.back()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.10] hover:border-white/[0.18] px-3.5 text-xs font-semibold text-[#F5F5F7] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Go Back</span>
        </button>
      </header>

      {/* Main Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-xl">
          <div className="relative rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-6 sm:p-9 shadow-[0_24px_64px_-14px_rgba(0,0,0,0.85)] overflow-hidden text-center">
            <div className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#FB7185]/40 to-transparent" />

            {/* Rose Emblem */}
            <div className="mx-auto mb-5 relative flex h-16 w-16 items-center justify-center rounded-2xl bg-[#141418] border border-[#FB7185]/25 shadow-[0_12px_30px_rgba(0,0,0,0.55)]">
              <AlertTriangle className="h-8 w-8 text-[#FB7185]" />
              <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#0D0D10] border border-[#FB7185]/40">
                <ShieldAlert className="h-3 w-3 text-[#FB7185]" />
              </span>
            </div>

            {/* Crisp Status Badge */}
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FB7185]/12 border border-[#FB7185]/30 px-3 py-1 text-xs font-semibold text-[#FDA4AF] mb-4">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FB7185]" />
              <span>{isNetworkIssue ? 'Connection Disruption • Recovery Mode' : '500 • Recovery Mode'}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F5F7] mb-2.5">
              {isNetworkIssue ? 'Unable to Reach Server' : 'View Interrupted'}
            </h1>
            <p className="text-sm text-[#A1A1AA] max-w-md mx-auto mb-7 leading-relaxed">
              {isNetworkIssue
                ? 'Your request could not reach the Owino service. Check your connection and retry the view.'
                : 'An unexpected client error interrupted this view. Your shared expenses and settlement balances remain safely stored.'}
            </p>

            {/* Primary Recovery Actions */}
            <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 mb-7">
              <button
                type="button"
                onClick={handleRetry}
                disabled={retrying}
                className="w-full sm:w-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-5 text-sm font-bold shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
                <span>{retrying ? 'Retrying...' : 'Retry View'}</span>
              </button>
              <Link
                href="/dashboard"
                className="w-full sm:w-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.12] hover:border-white/[0.20] text-[#F5F5F7] px-5 text-sm font-semibold transition-colors"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Return to Dashboard</span>
              </Link>
              <Link
                href="/"
                className="w-full sm:w-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-transparent hover:bg-white/[0.05] border border-white/[0.10] text-[#B4B4BC] hover:text-[#F5F5F7] px-4 text-sm font-medium transition-colors"
              >
                <Home className="h-4 w-4" />
                <span>Go Home</span>
              </Link>
            </div>

            {/* Quick Recovery Links */}
            <div className="grid grid-cols-3 gap-2.5 pb-6 border-b border-white/[0.08]">
              {RECOVERY_LINKS.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex items-center justify-center gap-1.5 min-h-[44px] rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] hover:border-[#10B981]/35 px-3 text-xs font-medium text-[#B4B4BC] hover:text-[#F5F5F7] transition-colors"
                  >
                    <Icon className="h-3.5 w-3.5 text-[#8A8A94] group-hover:text-[#34D399] shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>

            {/* Expandable & Copyable Diagnostics */}
            <div className="pt-4 text-left">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowDetails((prev) => !prev)}
                  className="inline-flex min-h-[40px] items-center gap-2 text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors cursor-pointer"
                >
                  <span className="font-mono text-[11px]">
                    Diagnostics{error?.digest ? ` (Digest: ${error.digest.slice(0, 12)})` : ''}
                  </span>
                  {showDetails ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyDigest}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.09] px-2.5 text-[11px] font-medium text-[#B4B4BC] hover:text-[#F5F5F7] transition-colors cursor-pointer"
                >
                  {copiedDigest ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#34D399]" />
                      <span className="text-[#34D399]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Details</span>
                    </>
                  )}
                </button>
              </div>

              {showDetails && (
                <div className="mt-3 rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3.5 font-mono text-[11px] text-[#B4B4BC] overflow-x-auto space-y-2">
                  <div className="text-[#FB7185] font-semibold break-words">
                    {error?.name || 'Error'}: {error?.message || 'Unknown runtime error'}
                  </div>
                  {error?.digest && (
                    <div className="text-[#8A8A94] break-all">
                      Digest: {error.digest}
                    </div>
                  )}
                  {error?.stack && (
                    <pre className="text-[10px] text-[#71717A] whitespace-pre-wrap max-h-36 overflow-y-auto">
                      {error.stack}
                    </pre>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full px-4 sm:px-6 py-4 border-t border-white/[0.07] text-xs text-[#8A8A94] flex flex-col sm:flex-row items-center justify-between gap-2">
        <span className="font-mono text-[11px]">Owino Fault Recovery System</span>
        <div className="flex items-center gap-4">
          <Link
            href="/faq"
            className="inline-flex items-center gap-1.5 hover:text-[#F5F5F7] transition-colors"
          >
            <LifeBuoy className="h-3.5 w-3.5" />
            <span>Help &amp; Support</span>
          </Link>
          <span className="text-white/20">•</span>
          <Link href="/auth/login" className="hover:text-[#F5F5F7] transition-colors">
            Sign In Again
          </Link>
        </div>
      </footer>
    </div>
  );
}
