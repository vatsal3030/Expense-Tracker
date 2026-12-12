'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, LayoutDashboard, Menu, Sparkles, X } from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import FadeInView from '@/components/animation/FadeInView';

export interface HeroSectionProps {
  isAuthenticated: boolean;
}

const NAV_LINKS = [
  { label: 'Features', href: '/features/debt-simplification', externalAnchor: false },
  { label: 'How it works', href: '#simulator', externalAnchor: true },
  { label: 'True Spend', href: '/spending', externalAnchor: false },
  { label: 'Daily Pulse', href: '/pulse', externalAnchor: false },
  { label: 'FAQ', href: '/faq', externalAnchor: false },
];

const HERO_PILLARS = [
  'True Spend clarity',
  'Safe-to-Spend daily pulse',
  'Direct UPI QR settlements',
  'Zero-sum ledger guarantee',
];

export default function HeroSection({ isAuthenticated }: HeroSectionProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <>
      {/* Sticky Obsidian Pill Navigation */}
      <div className="sticky top-3 z-50 px-3 sm:px-6 w-full max-w-7xl mx-auto">
        <header className="rounded-2xl bg-[#0D0D10]/90 backdrop-blur-2xl border border-white/[0.09] px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-3 shadow-[0_16px_40px_-10px_rgba(0,0,0,0.85)]">
          <div className="shrink-0 flex items-center">
            <div className="hidden sm:block">
              <BrandLogo size="md" textColor="text-[#F5F5F7]" />
            </div>
            <div className="block sm:hidden">
              <BrandLogo size="sm" textColor="text-[#F5F5F7]" />
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold tracking-wide text-[#B4B4BC]">
            {NAV_LINKS.map((item) =>
              item.externalAnchor ? (
                <a
                  key={item.href}
                  href={item.href}
                  className="hover:text-[#F5F5F7] transition-colors whitespace-nowrap py-1"
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.href}
                  href={item.href}
                  className="hover:text-[#F5F5F7] transition-colors whitespace-nowrap py-1"
                >
                  {item.label}
                </Link>
              )
            )}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-4 text-xs font-bold shadow-[0_0_20px_-4px_rgba(16,185,129,0.45)] transition-colors whitespace-nowrap"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                <span>Dashboard</span>
                <ArrowRight className="h-3.5 w-3.5 hidden sm:inline-block" />
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="hidden sm:inline-flex min-h-[44px] items-center rounded-xl px-3.5 text-xs font-semibold text-[#B4B4BC] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/signup"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-4 text-xs font-bold shadow-[0_0_20px_-4px_rgba(16,185,129,0.45)] transition-colors whitespace-nowrap"
                >
                  <span className="hidden sm:inline">Get Started — Free</span>
                  <span className="sm:hidden">Get Started</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              className="lg:hidden inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#141418] border border-white/[0.10] text-[#B4B4BC] hover:text-[#F5F5F7] transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {mobileMenuOpen && (
          <div className="lg:hidden mt-2 rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-4 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.85)] space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              {NAV_LINKS.map((item) =>
                item.externalAnchor ? (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center rounded-xl bg-[#141418] border border-white/[0.07] px-3 text-[#B4B4BC] hover:text-[#F5F5F7]"
                  >
                    {item.label}
                  </a>
                ) : (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-[44px] items-center rounded-xl bg-[#141418] border border-white/[0.07] px-3 text-[#B4B4BC] hover:text-[#F5F5F7]"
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
                  className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#141418] border border-white/[0.12] text-xs font-semibold text-[#F5F5F7]"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#10B981] text-xs font-bold text-[#04110B]"
                >
                  Sign Up Free
                </Link>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Hero Copy & Primary Actions */}
      <section className="relative pt-12 sm:pt-16 pb-10 sm:pb-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto text-center">
        {!isAuthenticated && (
          <FadeInView direction="down" duration={0.45}>
            <div className="inline-flex items-center gap-2 rounded-full bg-[#0D0D10] border border-white/[0.10] px-3.5 py-1.5 text-xs font-medium text-[#B4B4BC] mb-6 shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[#10B981]" />
              <span>No ads. Splitting is free forever.</span>
            </div>
          </FadeInView>
        )}

        <FadeInView delay={0.08} duration={0.55}>
          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.1] mb-4 text-[#F5F5F7]">
            Know where your money went.
            <br />
            <span className="text-[#34D399]">Split it. Settle it.</span>
          </h1>
        </FadeInView>

        <FadeInView delay={0.16} duration={0.55}>
          <p className="max-w-xl mx-auto text-sm sm:text-base leading-relaxed mb-8 text-[#A1A1AA]">
            Track personal True Spend, split shared group expenses with zero-sum precision, and cut settlement transfers by up to 70% with direct UPI QR codes.
          </p>
        </FadeInView>

        <FadeInView delay={0.22} duration={0.55}>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-8">
            {isAuthenticated ? (
              <Link
                href="/dashboard"
                className="w-full sm:w-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-6 text-sm font-bold shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] transition-colors"
              >
                <LayoutDashboard className="h-4 w-4" />
                <span>Go to Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <Link
                href="/auth/signup"
                className="w-full sm:w-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-6 text-sm font-bold shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] transition-colors"
              >
                <span>Get Started — Free Forever</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}

            <a
              href="#simulator"
              className="w-full sm:w-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#0D0D10] hover:bg-[#141418] border border-white/[0.12] hover:border-white/[0.20] text-[#F5F5F7] px-5 text-sm font-semibold transition-colors"
            >
              <Sparkles className="h-4 w-4 text-[#34D399]" />
              <span>Explore Interactive Demo</span>
            </a>
          </div>
        </FadeInView>

        <FadeInView delay={0.28} duration={0.55}>
          <div className="flex flex-wrap items-center justify-center gap-2 max-w-2xl mx-auto">
            {HERO_PILLARS.map((chip) => (
              <div
                key={chip}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#0D0D10] border border-white/[0.09] px-3 py-1 text-xs font-medium text-[#B4B4BC]"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0" />
                <span>{chip}</span>
              </div>
            ))}
          </div>
        </FadeInView>
      </section>
    </>
  );
}
