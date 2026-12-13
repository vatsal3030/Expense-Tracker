'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  LayoutDashboard,
  Menu,
  Play,
  QrCode,
  ShieldCheck,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';

const OwinoWebGLShowcase = dynamic(() => import('./OwinoWebGLShowcase'), {
  ssr: false,
  loading: () => (
    <div className="rounded-xl bg-[#0B0B0E] border border-white/[0.11] h-[360px] sm:h-[420px] flex flex-col items-center justify-center p-6 text-center">
      <div className="h-10 w-10 rounded-lg border border-[#10B981]/40 bg-[#10B981]/10 flex items-center justify-center mb-3 animate-pulse">
        <span className="font-mono text-sm font-bold text-[#34D399]">∑0</span>
      </div>
      <p className="text-xs font-semibold text-[#D4D4D8]">Initializing 3D Debt-Graph Topology...</p>
    </div>
  ),
});

const TOP_LINKS = [
  { label: 'True Spend', href: '#true-spend', isAnchor: true },
  { label: 'Split Simulator', href: '#simulator', isAnchor: true },
  { label: 'Compare', href: '/compare/splitwise', isAnchor: false },
  { label: 'Pricing', href: '/pricing', isAnchor: false },
  { label: 'FAQ', href: '/faq', isAnchor: false },
];

export default function HeroSection({ isAuthenticated }: { isAuthenticated: boolean }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      {/* Sticky Precision Header */}
      <div className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#060608]/90 backdrop-blur-xl">
        <header className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-15 flex items-center justify-between gap-3">
          <div className="flex items-center gap-6">
            <BrandLogo size="sm" textColor="text-[#F5F5F7]" />
            <nav aria-label="Marketing navigation" className="hidden lg:flex items-center gap-1 text-xs font-medium">
              {TOP_LINKS.map((item) =>
                item.isAnchor ? (
                  <a
                    key={item.href}
                    href={item.href}
                    className="px-2.5 py-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.05] transition-colors"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="px-2.5 py-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.05] transition-colors"
                  >
                    {item.label}
                  </Link>
                )
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-3.5 text-xs font-bold transition-colors"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>Open Dashboard</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="hidden sm:inline-flex h-9 items-center rounded-lg px-3.5 text-xs font-semibold bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.11] text-[#F5F5F7] transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/signup"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-3.5 text-xs font-bold transition-colors"
                >
                  <span>Start Free</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#141418] border border-white/[0.10] text-[#B4B4BC] hover:text-[#F5F5F7] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-white/[0.08] bg-[#0B0B0E] px-4 py-3 space-y-2">
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              {TOP_LINKS.map((item) =>
                item.isAnchor ? (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[40px] items-center rounded-lg bg-[#141418] border border-white/[0.07] px-3 text-[#B4B4BC] hover:text-[#F5F5F7]"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[40px] items-center rounded-lg bg-[#141418] border border-white/[0.07] px-3 text-[#B4B4BC] hover:text-[#F5F5F7]"
                  >
                    {item.label}
                  </Link>
                )
              )}
            </div>

            {!isAuthenticated && (
              <div className="pt-2 border-t border-white/[0.08] grid grid-cols-2 gap-2">
                <Link
                  href="/auth/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[42px] items-center justify-center rounded-lg bg-[#141418] border border-white/[0.12] text-xs font-semibold text-[#F5F5F7]"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[42px] items-center justify-center rounded-lg bg-[#10B981] text-xs font-bold text-[#04110B]"
                >
                  Sign Up Free
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Product Split Hero: Left Value Proposition + Right Live 3D Topology */}
      <section className="relative pt-6 sm:pt-10 pb-8 sm:pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
          {/* Left Hero Copy */}
          <div className="lg:col-span-5 space-y-4 sm:space-y-5 text-left">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-2.5 py-1 text-[11px] font-bold text-[#34D399]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Non-Custodial Ledger · Zero Daily Caps · Free Core</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold tracking-[-0.028em] leading-[1.08] text-[#F5F5F7]">
              Know your real spend.
              <br />
              <span className="text-[#34D399]">Simplify every debt.</span>
            </h1>

            <p className="text-sm sm:text-[15px] leading-relaxed text-[#B4B4BC] max-w-xl">
              Separate what you truly spent from fronted group bills, collapse circular IOUs by up to 70% with greedy zero-sum DAG simplification, and settle peer-to-peer via dynamic NPCI UPI 2.0 QR codes.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              {isAuthenticated ? (
                <Link
                  href="/dashboard"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-5 text-sm font-bold shadow-[0_0_24px_-6px_rgba(16,185,129,0.5)] transition-colors"
                >
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Go to Dashboard</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  href="/auth/signup"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-5 text-sm font-bold shadow-[0_0_24px_-6px_rgba(16,185,129,0.5)] transition-colors"
                >
                  <span>Start Splitting Free</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}

              <a
                href="#simulator"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.12] text-[#F5F5F7] px-4 text-xs sm:text-sm font-semibold transition-colors"
              >
                <Play className="h-3.5 w-3.5 text-[#34D399]" />
                <span>Try Live Split Simulator</span>
              </a>
            </div>

            {/* Crisp Proof Metrics Bar */}
            <div className="grid grid-cols-3 gap-2 pt-2">
              <div className="rounded-lg bg-[#0D0D10] border border-white/[0.08] p-2.5">
                <p className="font-mono font-extrabold text-sm sm:text-base text-[#34D399] tabular-nums">
                  ∑ = ₹0
                </p>
                <p className="text-[11px] text-[#8A8A94] leading-tight mt-0.5">
                  Strict zero-sum conservation
                </p>
              </div>
              <div className="rounded-lg bg-[#0D0D10] border border-white/[0.08] p-2.5">
                <p className="font-mono font-extrabold text-sm sm:text-base text-[#F5F5F7] tabular-nums">
                  Up to 70%
                </p>
                <p className="text-[11px] text-[#8A8A94] leading-tight mt-0.5">
                  Fewer UPI transfers via DAG
                </p>
              </div>
              <div className="rounded-lg bg-[#0D0D10] border border-white/[0.08] p-2.5">
                <p className="font-mono font-extrabold text-sm sm:text-base text-[#818CF8] tabular-nums flex items-center gap-1">
                  <QrCode className="h-3.5 w-3.5" />
                  <span>₹0 Fee</span>
                </p>
                <p className="text-[11px] text-[#8A8A94] leading-tight mt-0.5">
                  Direct peer-to-peer UPI QR
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#8A8A94]">
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                <span>1-Click Splitwise CSV Import</span>
              </span>
              <span className="inline-flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                <span>DPDP Act 2023 Compliant</span>
              </span>
            </div>
          </div>

          {/* Right Column: Interactive 3D Three.js Debt Graph Canvas */}
          <div className="lg:col-span-7">
            <OwinoWebGLShowcase />
          </div>
        </div>
      </section>
    </>
  );
}
