'use client';

import React from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Loader2,
  QrCode,
  Receipt,
  Scale,
  ShieldCheck,
  Utensils,
  Car,
  Sparkles,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';

export function GoogleGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
      />
    </svg>
  );
}

export function AuthLoadingFallback() {
  return (
    <div className="min-h-[100dvh] w-full bg-[#060608] text-[#F5F5F7] flex items-center justify-center px-4">
      <div className="w-full max-w-xs rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-6 text-center shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)]">
        <div className="flex justify-center mb-4">
          <BrandLogo size="sm" asLink={false} />
        </div>
        <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin text-[#10B981]" />
        <p className="text-xs text-[#A1A1AA]">Preparing secure authentication...</p>
      </div>
    </div>
  );
}

interface AuthSplitShellProps {
  badgeText: string;
  children: React.ReactNode;
  footerNote?: string;
}

const SAMPLE_LEDGER_ROWS = [
  {
    title: 'Dinner & Drinks',
    subtitle: 'Paid by you • Equal 4-way split',
    amount: '+₹1,800',
    positive: true,
    icon: Utensils,
  },
  {
    title: 'Airport Cab',
    subtitle: 'Paid by roommate • Your share',
    amount: '−₹450',
    positive: false,
    icon: Car,
  },
  {
    title: 'Apartment Groceries',
    subtitle: 'Paid by you • Verified share',
    amount: '+₹920',
    positive: true,
    icon: Receipt,
  },
];

export function AuthSplitShell({
  badgeText,
  children,
  footerNote = 'Secured by Supabase Auth · End-to-End TLS',
}: AuthSplitShellProps) {
  return (
    <div className="relative min-h-[100dvh] w-full bg-[#060608] text-[#F5F5F7] flex flex-col lg:flex-row overflow-x-clip">
      {/* Subtle Ambient Emerald + Indigo Background Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-24 left-[12%] h-[420px] w-[420px] rounded-full bg-[#10B981]/[0.07] blur-[130px]" />
        <div className="absolute bottom-0 right-[8%] h-[380px] w-[380px] rounded-full bg-[#818CF8]/[0.05] blur-[130px]" />
      </div>

      {/* Left Column: Auth Surface */}
      <div className="relative z-10 flex-1 lg:flex-[0_0_50%] xl:flex-[0_0_46%] flex flex-col justify-center items-center px-4 sm:px-6 lg:px-10 py-6 sm:py-10 min-h-[100dvh]">
        <div className="w-full max-w-[420px]">
          <div className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-5 sm:p-7 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)]">
            {/* Top Brand Header */}
            <div className="flex items-center justify-between gap-3 mb-5">
              <BrandLogo size="sm" asLink href="/" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/10 border border-[#10B981]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#34D399]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                {badgeText}
              </span>
            </div>

            {children}

            {/* Security & Non-Custodial Statutory Note */}
            <div className="mt-6 pt-4 border-t border-white/[0.08] space-y-2 text-center">
              <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#A1A1AA]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#10B981]" />
                <span>{footerNote}</span>
              </div>
              <p className="text-[11px] leading-relaxed text-[#71717A]">
                Owino is an expense-tracking tool. It does not hold or move money. Payments happen directly between you and the other person in your UPI app.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Obsidian Ledger & Capability Summary (Desktop) */}
      <aside className="relative z-10 hidden lg:flex lg:flex-[0_0_50%] xl:flex-[0_0_54%] flex-col justify-center items-center p-10 xl:p-14 border-l border-white/[0.08] bg-[#08080B]">
        <div className="w-full max-w-[460px] space-y-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#141418] border border-white/[0.09] px-3 py-1 text-[11px] font-semibold text-[#B4B4BC]">
              <Sparkles className="h-3.5 w-3.5 text-[#10B981]" />
              Sample Ledger Preview
            </span>
            <Link
              href="/features/debt-simplification"
              className="text-xs font-medium text-[#34D399] hover:text-[#10B981] transition-colors"
            >
              How DAG Math Works →
            </Link>
          </div>

          {/* Net Balance Preview Card */}
          <div className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-6 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.85)] space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A94]">
                  Sample Net Position
                </p>
                <p className="mt-1 text-3xl font-extrabold tracking-tight text-[#34D399] font-mono tabular-nums">
                  +₹2,270
                </p>
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/12 border border-[#10B981]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#34D399]">
                  Zero-Sum Conserved (∑ = 0)
                </div>
              </div>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#141418] border border-white/[0.10] text-[#10B981]">
                <Scale className="h-5 w-5" />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A94]">
                Split Activity Sample
              </p>
              {SAMPLE_LEDGER_ROWS.map((row) => {
                const Icon = row.icon;
                return (
                  <div
                    key={row.title}
                    className="flex items-center justify-between gap-3 rounded-xl bg-[#141418] border border-white/[0.07] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0D0D10] border border-white/[0.09] text-[#B4B4BC]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#F5F5F7]">
                          {row.title}
                        </p>
                        <p className="truncate text-[11px] text-[#8A8A94]">{row.subtitle}</p>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-bold font-mono tabular-nums shrink-0 ${
                        row.positive ? 'text-[#34D399]' : 'text-[#FB7185]'
                      }`}
                    >
                      {row.amount}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-white/[0.08] grid grid-cols-2 gap-3 text-[11px]">
              <div className="flex items-center gap-2 text-[#B4B4BC]">
                <QrCode className="h-4 w-4 text-[#10B981] shrink-0" />
                <span>Direct UPI 2.0 QR</span>
              </div>
              <div className="flex items-center gap-2 text-[#B4B4BC]">
                <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
                <span>Up to 70% Fewer Transfers</span>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function AuthCenteredShell({
  badgeText,
  children,
}: {
  badgeText: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-[100dvh] w-full bg-[#060608] text-[#F5F5F7] flex items-center justify-center px-4 py-8 overflow-x-clip">
      <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div className="absolute -top-24 left-1/2 -translate-x-1/2 h-[380px] w-[520px] rounded-full bg-[#10B981]/[0.07] blur-[130px]" />
      </div>

      <div className="relative z-10 w-full max-w-[420px]">
        <div className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-6 sm:p-7 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)]">
          <div className="flex items-center justify-between gap-3 mb-5">
            <BrandLogo size="sm" asLink href="/" />
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981]/10 border border-[#10B981]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#34D399]">
              {badgeText}
            </span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
