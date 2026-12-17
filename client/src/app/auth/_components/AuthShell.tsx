'use client';

import React from 'react';
import Link from 'next/link';
import {
  Car,
  Download,
  Home,
  Loader2,
  ShieldCheck,
  Trash2,
  Utensils,
  Wallet,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import { GOA_BILLS, GOA_MEMBERS, formatINR } from '@/components/landing/goaDemo';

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

export const AUTH_PRIMARY_BTN_CLS =
  'bg-[#146348] hover:bg-[#197857] text-[#F5F1EB] border-[#3AE0A5]/30 shadow-[0_10px_24px_-12px_rgba(20,99,72,0.9)] focus-visible:ring-[#3AE0A5]/60 focus-visible:ring-offset-[#12100E]';

export const AUTH_SECONDARY_BTN_CLS =
  'bg-[#1F1B17] hover:bg-[#26211D] text-[#F5F1EB] border-[rgba(245,238,228,0.16)] hover:border-[rgba(245,238,228,0.28)] focus-visible:ring-[#3AE0A5]/60 focus-visible:ring-offset-[#12100E]';

export const AUTH_INPUT_CONTAINER_CLS =
  'bg-[#12100E] border-[rgba(245,238,228,0.16)] hover:border-[rgba(245,238,228,0.26)] focus-within:border-[#3AE0A5]/70 focus-within:ring-[#3AE0A5]/20';

export const AUTH_INPUT_TEXT_CLS = 'text-[#F5F1EB] placeholder:text-[#7E988E]';

function getCategoryIcon(category: 'Stay' | 'Ride' | 'Food') {
  if (category === 'Stay') return <Home className="h-3.5 w-3.5 text-[#C8BEB3]" strokeWidth={1.8} aria-hidden="true" />;
  if (category === 'Ride') return <Car className="h-3.5 w-3.5 text-[#C8BEB3]" strokeWidth={1.8} aria-hidden="true" />;
  return <Utensils className="h-3.5 w-3.5 text-[#C8BEB3]" strokeWidth={1.8} aria-hidden="true" />;
}

export function AuthLoadingFallback() {
  return (
    <div className="min-h-[100dvh] w-full bg-[#12100E] text-[#F5F1EB] flex items-center justify-center px-4">
      <div className="w-full max-w-xs rounded-2xl bg-[#1A1613]/85 backdrop-blur-xl border border-[rgba(245,238,228,0.12)] p-6 text-center shadow-[0_24px_56px_-18px_rgba(6,5,4,0.8)]">
        <div className="flex justify-center mb-4">
          <BrandLogo size="sm" asLink={false} textColor="text-[#F5F1EB]" />
        </div>
        <Loader2 className="mx-auto mb-3 h-6 w-6 animate-spin text-[#3AE0A5]" aria-hidden="true" />
        <p className="text-[13px] text-[#C8BEB3]">Preparing sign-in...</p>
      </div>
    </div>
  );
}

interface AuthSplitShellProps {
  badgeText: string;
  children: React.ReactNode;
  footerNote?: string;
}

const TRUST_POINTS = [
  {
    icon: ShieldCheck,
    text: 'Owino never holds your money — settle directly in your own UPI app',
  },
  {
    icon: Download,
    text: 'Export your ledger anytime as CSV, JSON, or PDF',
  },
  {
    icon: Trash2,
    text: 'Delete your account anytime from Settings',
  },
] as const;

export function AuthSplitShell({
  badgeText,
  children,
  footerNote = 'Secured by Supabase Auth · Encrypted over HTTPS',
}: AuthSplitShellProps) {
  return (
    <div
      className="relative min-h-[100dvh] w-full bg-[#12100E] text-[#F5F1EB] flex flex-col lg:flex-row overflow-x-clip"
      style={{
        backgroundImage:
          'radial-gradient(760px 460px at 14% 0%, rgba(168,134,98,0.10), transparent 68%), radial-gradient(640px 420px at 88% 10%, rgba(245,238,228,0.03), transparent 70%)',
      }}
    >
      {/* Left Column: Liquid-glass Auth Surface */}
      <div className="relative z-10 flex-1 lg:flex-[0_0_50%] xl:flex-[0_0_46%] flex flex-col justify-center items-center px-4 sm:px-6 lg:px-10 py-6 sm:py-10 min-h-[100dvh]">
        <div className="w-full max-w-[432px]">
          <div
            className="rounded-2xl bg-[#1A1613]/78 backdrop-blur-xl border border-[rgba(245,238,228,0.14)] p-5 sm:p-7"
            style={{
              boxShadow:
                'inset 0 1px 0 rgba(245,238,228,0.12), 0 28px 64px -20px rgba(6,5,4,0.82)',
            }}
          >
            {/* Brand Header */}
            <div className="flex items-center justify-between gap-2.5 mb-5">
              <BrandLogo size="sm" asLink href="/" textColor="text-[#F5F1EB]" />
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#1F1B17] border border-[rgba(245,238,228,0.12)] px-2.5 py-1 text-[11px] font-medium text-[#C8BEB3]">
                {badgeText}
              </span>
            </div>

            {children}

            {/* Legal, Support & Security Links */}
            <div className="mt-6 pt-4 border-t border-[rgba(245,238,228,0.1)] space-y-2.5 text-center">
              <div className="flex items-center justify-center gap-1.5 text-[12px] text-[#C8BEB3]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#3AE0A5] shrink-0" aria-hidden="true" />
                <span>{footerNote}</span>
              </div>
              <nav
                aria-label="Legal and support"
                className="flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5 text-[12px] text-[#9A8E82]"
              >
                <Link
                  href="/privacy"
                  className="inline-flex min-h-[44px] items-center hover:text-[#3AE0A5] transition-colors"
                >
                  Privacy
                </Link>
                <Link
                  href="/terms"
                  className="inline-flex min-h-[44px] items-center hover:text-[#3AE0A5] transition-colors"
                >
                  Terms
                </Link>
                <a
                  href="mailto:vatsalvadgama06@gmail.com"
                  className="inline-flex min-h-[44px] items-center hover:text-[#3AE0A5] transition-colors"
                >
                  Support
                </a>
              </nav>
              <p className="text-[11px] text-[#9A8E82]">
                Contact:{' '}
                <a href="mailto:vatsalvadgama06@gmail.com" className="hover:text-[#3AE0A5] underline underline-offset-2">
                  vatsalvadgama06@gmail.com
                </a>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Column: Calm Real-App Goa Preview + 3 Honest Trust Statements (Desktop) */}
      <aside className="relative z-10 hidden lg:flex lg:flex-[0_0_50%] xl:flex-[0_0_54%] flex-col justify-center items-center p-8 xl:p-12 border-l border-[rgba(245,238,228,0.09)] bg-[#14110F]/65">
        <div className="w-full max-w-[440px] space-y-5">
          {/* Calm real-app Goa preview card */}
          <div
            className="rounded-[22px] border border-[rgba(245,238,228,0.14)] bg-[#12100E] p-4 space-y-3"
            style={{
              boxShadow:
                'inset 0 1px 0 rgba(245,238,228,0.1), 0 24px 56px -18px rgba(6,5,4,0.8)',
            }}
          >
            <div className="flex items-center justify-between gap-2 px-0.5 text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#F5F1EB]">
                <Wallet className="h-3.5 w-3.5 text-[#3AE0A5]" strokeWidth={2} aria-hidden="true" />
                <span>Goa trip · Aarav</span>
              </span>
              <span className="rounded-md bg-[#1A1613] border border-[rgba(245,238,228,0.12)] px-2 py-0.5 text-[11px] font-medium text-[#C8BEB3]">
                Example
              </span>
            </div>

            <div
              className="rounded-[14px] border border-[rgba(245,238,228,0.12)] p-4"
              style={{
                background:
                  'radial-gradient(280px 140px at 0% 0%, rgba(58,224,165,0.16), transparent 72%), #1F1B17',
              }}
            >
              <p className="text-[32px] font-bold leading-none tracking-[-0.025em] text-[#3AE0A5] tabular-nums">
                <span className="text-[19px] align-top mr-0.5 text-[#C8BEB3]">₹</span>
                +7,500
              </p>
              <p className="mt-1 text-[12px] text-[#C8BEB3]">Owed to you across 4 friends</p>

              <div className="mt-3 pt-3 border-t border-[rgba(245,238,228,0.09)] grid grid-cols-2 gap-3 text-[12px]">
                <div>
                  <span className="block text-[#9A8E82]">You paid</span>
                  <span className="font-semibold text-[#F5F1EB] tabular-nums">₹12,000</span>
                </div>
                <div>
                  <span className="block text-[#9A8E82]">Your real spend</span>
                  <span className="font-semibold text-[#F5F1EB] tabular-nums">₹4,500</span>
                </div>
              </div>
            </div>

            <div className="divide-y divide-[rgba(245,238,228,0.08)] rounded-[12px] border border-[rgba(245,238,228,0.09)] bg-[#1F1B17] px-3">
              {GOA_BILLS.map((bill) => {
                const payer = GOA_MEMBERS.find((m) => m.id === bill.payerId) ?? GOA_MEMBERS[0];
                return (
                  <div key={bill.id} className="flex items-center justify-between gap-2.5 py-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#26211D] border border-[rgba(245,238,228,0.08)]">
                        {getCategoryIcon(bill.category)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-[#F5F1EB]">{bill.title}</p>
                        <p className="flex items-center gap-1 text-[11px] text-[#9A8E82]">
                          <span
                            className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border text-[8px] font-semibold ${payer.chipClass}`}
                          >
                            {payer.initial}
                          </span>
                          <span className="truncate">Paid by {bill.payerName}</span>
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[13px] font-semibold text-[#F5F1EB] tabular-nums">
                        {formatINR(bill.amount)}
                      </p>
                      <p className="text-[11px] text-[#9A8E82] tabular-nums">
                        Share {formatINR(bill.yourShare)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 3 Honest Trust Statements */}
          <ul className="space-y-3 px-1">
            {TRUST_POINTS.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.text} className="flex items-start gap-3 text-[13.5px] leading-snug text-[#C8BEB3]">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#1A1613] border border-[rgba(58,224,165,0.28)] text-[#3AE0A5]">
                    <Icon className="h-3.5 w-3.5" strokeWidth={1.9} aria-hidden="true" />
                  </span>
                  <span>{item.text}</span>
                </li>
              );
            })}
          </ul>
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
    <div
      className="relative min-h-[100dvh] w-full bg-[#12100E] text-[#F5F1EB] flex items-center justify-center px-4 py-8 overflow-x-clip"
      style={{
        backgroundImage:
          'radial-gradient(640px 380px at 50% 0%, rgba(168,134,98,0.10), transparent 72%)',
      }}
    >
      <div className="relative z-10 w-full max-w-[432px]">
        <div
          className="rounded-2xl bg-[#1A1613]/78 backdrop-blur-xl border border-[rgba(245,238,228,0.14)] p-5 sm:p-7"
          style={{
            boxShadow:
              'inset 0 1px 0 rgba(245,238,228,0.12), 0 28px 64px -20px rgba(6,5,4,0.82)',
          }}
        >
          <div className="flex items-center justify-between gap-3 mb-5">
            <BrandLogo size="sm" asLink href="/" textColor="text-[#F5F1EB]" />
            <span className="inline-flex items-center rounded-md bg-[#1F1B17] border border-[rgba(245,238,228,0.12)] px-2.5 py-1 text-[11px] font-medium text-[#C8BEB3]">
              {badgeText}
            </span>
          </div>

          {children}

          <nav
            aria-label="Legal and support"
            className="mt-5 pt-3.5 border-t border-[rgba(245,238,228,0.1)] flex flex-wrap items-center justify-center gap-x-4 gap-y-0.5 text-[12px] text-[#9A8E82]"
          >
            <Link href="/privacy" className="inline-flex min-h-[44px] items-center hover:text-[#3AE0A5] transition-colors">
              Privacy
            </Link>
            <Link href="/terms" className="inline-flex min-h-[44px] items-center hover:text-[#3AE0A5] transition-colors">
              Terms
            </Link>
            <a
              href="mailto:vatsalvadgama06@gmail.com"
              className="inline-flex min-h-[44px] items-center hover:text-[#3AE0A5] transition-colors"
            >
              vatsalvadgama06@gmail.com
            </a>
          </nav>
        </div>
      </div>
    </div>
  );
}
