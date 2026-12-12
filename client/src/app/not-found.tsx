'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Compass,
  HandCoins,
  Home,
  LayoutDashboard,
  Receipt,
  TrendingDown,
  Users,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';

const QUICK_ROUTES = [
  { label: 'Spending', href: '/spending', desc: 'True Spend analytics', icon: TrendingDown },
  { label: 'Groups', href: '/groups', desc: 'Shared ledgers', icon: Users },
  { label: 'Settlements', href: '/settlements', desc: 'UPI QR & payouts', icon: HandCoins },
  { label: 'Expenses', href: '/expenses', desc: 'All bills & splits', icon: Receipt },
];

export default function NotFound() {
  const router = useRouter();

  return (
    <div className="relative min-h-[100dvh] w-full bg-[#060608] text-[#F5F5F7] flex flex-col justify-between overflow-x-clip">
      {/* Subtle Obsidian Ambient Glow & Micro Grid */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute top-[22%] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[560px] h-[320px] rounded-full bg-[#10B981]/[0.07] blur-[130px]" />
        <div className="absolute bottom-[18%] left-1/2 -translate-x-1/2 w-[440px] h-[260px] rounded-full bg-[#818CF8]/[0.05] blur-[120px]" />
        <div
          className="absolute inset-0 opacity-[0.025]"
          style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)',
            backgroundSize: '24px 24px',
          }}
        />
      </div>

      {/* Top Navigation */}
      <header className="relative z-10 w-full px-4 sm:px-6 py-3.5 flex items-center justify-between border-b border-white/[0.08] bg-[#060608]/85 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <BrandLogo size="sm" showText asLink href="/" />
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[#141418] border border-white/[0.09] px-2.5 py-0.5 text-[11px] font-mono text-[#A1A1AA]">
            HTTP 404
          </span>
        </div>
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.10] hover:border-white/[0.18] px-3.5 text-xs font-semibold text-[#F5F5F7] transition-colors cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Go Back</span>
        </button>
      </header>

      {/* Main Recovery Card */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-xl">
          <div className="relative rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-6 sm:p-9 shadow-[0_24px_64px_-14px_rgba(0,0,0,0.85)] overflow-hidden text-center">
            <div className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />

            {/* Obsidian Icon Emblem */}
            <div className="mx-auto mb-5 relative flex h-16 w-16 items-center justify-center rounded-2xl bg-[#141418] border border-white/[0.11] shadow-[0_12px_30px_rgba(0,0,0,0.55)]">
              <Compass className="h-8 w-8 text-[#34D399]" />
              <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#0D0D10] border border-[#10B981]/40">
                <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              </span>
            </div>

            {/* Crisp Status Badge */}
            <div className="inline-flex items-center gap-2 rounded-full bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-semibold text-[#34D399] mb-4">
              <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
              <span>404 • Route Not Found</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F5F7] mb-2.5">
              Ledger Entry Not Found
            </h1>
            <p className="text-sm text-[#A1A1AA] max-w-md mx-auto mb-7 leading-relaxed">
              The page or group resource you requested does not exist or has been moved. Your financial balances remain safely conserved.
            </p>

            {/* Primary Recovery CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-7">
              <Link
                href="/dashboard"
                className="w-full sm:w-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-6 text-sm font-bold shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] transition-colors"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Return to Dashboard</span>
              </Link>
              <Link
                href="/"
                className="w-full sm:w-auto inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.12] hover:border-white/[0.20] text-[#F5F5F7] px-6 text-sm font-semibold transition-colors"
              >
                <Home className="h-4 w-4" />
                <span>Go Home</span>
              </Link>
            </div>

            {/* Quick Destination Shortcuts */}
            <div className="pt-6 border-t border-white/[0.08] text-left">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A94] mb-3 text-center">
                Quick Recovery Destinations
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {QUICK_ROUTES.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className="group flex flex-col justify-center rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] hover:border-[#10B981]/35 p-3 min-h-[60px] transition-colors"
                    >
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F5F7]">
                        <Icon className="h-3.5 w-3.5 text-[#8A8A94] group-hover:text-[#34D399] transition-colors shrink-0" />
                        <span>{item.label}</span>
                      </div>
                      <span className="mt-0.5 text-[10px] text-[#71717A] truncate">
                        {item.desc}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full px-4 sm:px-6 py-4 border-t border-white/[0.07] text-xs text-[#8A8A94] flex flex-col sm:flex-row items-center justify-between gap-2">
        <span className="font-mono text-[11px]">Owino Ledger Engine • Zero-Sum Invariant Conserved</span>
        <div className="flex items-center gap-4">
          <Link href="/faq" className="hover:text-[#F5F5F7] transition-colors">
            Help Center
          </Link>
          <span className="text-white/20">•</span>
          <Link href="/terms" className="hover:text-[#F5F5F7] transition-colors">
            Terms
          </Link>
          <span className="text-white/20">•</span>
          <Link href="/privacy" className="hover:text-[#F5F5F7] transition-colors">
            Privacy
          </Link>
        </div>
      </footer>
    </div>
  );
}
