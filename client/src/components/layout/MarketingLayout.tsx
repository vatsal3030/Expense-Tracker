'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowRight,
  CheckCircle2,
  Menu,
  QrCode,
  Shield,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import LiquidBackgroundMesh from '@/components/animation/LiquidBackgroundMesh';

interface MarketingLayoutProps {
  children: React.ReactNode;
}

const NAV_LINKS = [
  { label: 'Features', href: '/features/debt-simplification' },
  { label: 'Split Bill', href: '/expenses/split-bill' },
  { label: 'Vs Splitwise', href: '/compare/splitwise' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Scenarios', href: '/case-studies' },
  { label: 'Research', href: '/research' },
  { label: 'Feedback', href: '/reviews' },
  { label: 'FAQ', href: '/faq' },
];

export default function MarketingLayout({ children }: MarketingLayoutProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col font-sans relative overflow-x-clip bg-[#060608] text-[#F5F5F7]">
      <LiquidBackgroundMesh />

      {/* Sticky Obsidian Header */}
      <div className="sticky top-2.5 sm:top-3 z-50 px-3 sm:px-6 w-full max-w-7xl mx-auto">
        <header className="rounded-xl px-3.5 sm:px-5 py-2 sm:py-2.5 flex items-center justify-between gap-3 bg-[#0D0D10]/90 backdrop-blur-2xl border border-white/[0.09] shadow-[0_16px_40px_-10px_rgba(0,0,0,0.85)]">
          <div className="shrink-0 flex items-center">
            <BrandLogo size="sm" textColor="text-[#F5F5F7]" />
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-5 xl:gap-6 text-xs font-semibold tracking-wide">
            {NAV_LINKS.map((link) => {
              const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`py-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'text-[#34D399] font-bold border-b-2 border-[#10B981]'
                      : 'text-[#B4B4BC] hover:text-[#F5F5F7]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Actions */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <Link
              href="/auth/login"
              className="hidden sm:inline-flex min-h-[38px] items-center px-3.5 rounded-lg text-xs font-semibold text-[#B4B4BC] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors"
            >
              Sign In
            </Link>

            <Link
              href="/auth/signup"
              className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 sm:px-4 rounded-lg text-xs font-bold bg-[#10B981] hover:bg-[#34D399] text-[#04110B] shadow-[0_0_20px_-4px_rgba(16,185,129,0.45)] transition-colors"
            >
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#141418] border border-white/[0.10] text-[#B4B4BC] hover:text-[#F5F5F7] transition-colors cursor-pointer"
              aria-label="Toggle Navigation Menu"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden mt-2 p-3.5 rounded-xl bg-[#0D0D10] border border-white/[0.09] shadow-[0_20px_50px_-10px_rgba(0,0,0,0.85)]">
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold pb-3 border-b border-white/[0.08]">
              {NAV_LINKS.map((link) => {
                const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex min-h-[42px] items-center px-3 rounded-lg transition-colors ${
                      active
                        ? 'bg-[#10B981]/14 text-[#34D399] border border-[#10B981]/30'
                        : 'bg-[#141418] text-[#B4B4BC] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>
            <div className="pt-3 grid grid-cols-2 gap-2">
              <Link
                href="/auth/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[42px] items-center justify-center rounded-lg text-xs font-semibold bg-[#141418] border border-white/[0.12] text-[#F5F5F7]"
              >
                Sign In
              </Link>
              <Link
                href="/auth/signup"
                onClick={() => setMobileMenuOpen(false)}
                className="flex min-h-[42px] items-center justify-center rounded-lg text-xs font-bold bg-[#10B981] text-[#04110B]"
              >
                Sign Up Free
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3.5 sm:px-6 py-6 sm:py-10">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t border-white/[0.08] mt-16 py-12 px-4 sm:px-6 text-xs bg-[#060608] text-[#8A8A94]">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8">
            <div className="col-span-2 space-y-3">
              <BrandLogo size="sm" textColor="text-[#F5F5F7]" />
              <p className="text-xs leading-relaxed max-w-sm text-[#B4B4BC]">
                Owino (FairShare) is a cloud-native, privacy-first group expense ledger and debt minimization platform built with greedy DAG algorithms and dynamic UPI 2.0 settlements.
              </p>
              <div className="text-[11px] space-y-1 text-[#8A8A94]">
                <p>
                  <strong className="text-[#D4D4D8]">Entity:</strong> Owino Technologies
                </p>
                <p>
                  <strong className="text-[#D4D4D8]">Contact:</strong>{' '}
                  <a href="mailto:support@owino.app" className="text-[#F5F5F7] hover:underline">
                    support@owino.app
                  </a>
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#F5F5F7]">Solutions</h4>
              <ul className="space-y-2">
                <li><Link href="/features/debt-simplification" className="hover:text-[#F5F5F7] transition-colors">Debt Minimization (DAG)</Link></li>
                <li><Link href="/features/upi-settlements" className="hover:text-[#F5F5F7] transition-colors">Dynamic UPI QR Codes</Link></li>
                <li><Link href="/features/splitwise-migration" className="hover:text-[#F5F5F7] transition-colors">1-Click Splitwise Importer</Link></li>
                <li><Link href="/expenses/split-bill" className="hover:text-[#F5F5F7] transition-colors">Itemized Bill Splitter</Link></li>
                <li><Link href="/pricing" className="hover:text-[#F5F5F7] transition-colors">Pricing &amp; Plans</Link></li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#F5F5F7]">Resources</h4>
              <ul className="space-y-2">
                <li><Link href="/research" className="hover:text-[#F5F5F7] transition-colors">Algorithmic Whitepaper</Link></li>
                <li><Link href="/case-studies" className="hover:text-[#F5F5F7] transition-colors">Reference Scenarios</Link></li>
                <li><Link href="/reviews" className="hover:text-[#F5F5F7] transition-colors">Capabilities &amp; Feedback</Link></li>
                <li><Link href="/faq" className="hover:text-[#F5F5F7] transition-colors">Knowledge Base &amp; FAQ</Link></li>
                <li><Link href="/directories" className="hover:text-[#F5F5F7] transition-colors">Ecosystem &amp; Citations</Link></li>
                <li><a href="/llms.txt" className="hover:text-[#F5F5F7] transition-colors font-mono text-[11px]">llms.txt</a></li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#F5F5F7]">Compare &amp; Legal</h4>
              <ul className="space-y-2">
                <li><Link href="/compare/splitwise" className="hover:text-[#F5F5F7] transition-colors font-semibold text-[#34D399]">Owino vs Splitwise</Link></li>
                <li><Link href="/privacy" className="hover:text-[#F5F5F7] transition-colors">Privacy Policy (DPDP)</Link></li>
                <li><Link href="/terms" className="hover:text-[#F5F5F7] transition-colors">Terms of Service</Link></li>
                <li><Link href="/privacy#security-controls" className="hover:text-[#F5F5F7] transition-colors">256-Bit TLS Security</Link></li>
                <li><a href="https://github.com/vatsal3030/Expense-Tracker" target="_blank" rel="noopener noreferrer" className="hover:text-[#F5F5F7] transition-colors">GitHub Open Source</a></li>
              </ul>
            </div>
          </div>

          <div className="pt-4 pb-2 text-[11px] text-[#8A8A94] border-t border-white/[0.08] leading-relaxed">
            <p>
              <strong className="text-[#D4D4D8]">Payment Disclaimer:</strong> Owino is an expense management and accounting tool. Owino does not hold funds, process banking transactions, or operate as a payment system or custodian. All payments occur directly peer-to-peer within your authorized UPI banking application via NPCI standards.
            </p>
          </div>

          <div className="pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11px] text-[#8A8A94]">
            <p>© 2026 Owino. All rights reserved. No ads. Splitting is free forever.</p>
            <div className="flex flex-wrap items-center gap-4 text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[#B4B4BC]">
                <Shield className="h-3.5 w-3.5 text-[#10B981]" />
                <span>256-Bit TLS</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#B4B4BC]">
                <QrCode className="h-3.5 w-3.5 text-[#10B981]" />
                <span>Dynamic NPCI UPI</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#B4B4BC]">
                <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981]" />
                <span>DPDP Act 2023 Compliant</span>
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
