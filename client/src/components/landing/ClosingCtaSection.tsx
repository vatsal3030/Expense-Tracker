'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import FadeInView from '@/components/animation/FadeInView';

export default function ClosingCtaSection({
  isAuthenticated,
}: {
  isAuthenticated: boolean;
}) {
  return (
    <>
      {/* Closing CTA Banner */}
      <section className="py-14 sm:py-18 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto text-center border-t border-white/[0.08]">
        <FadeInView duration={0.6}>
          <div className="relative rounded-2xl bg-gradient-to-br from-[#0E1B16] via-[#0D0D10] to-[#0D0D10] border border-[#10B981]/30 p-7 sm:p-10 shadow-[0_24px_64px_-14px_rgba(16,185,129,0.16)] overflow-hidden">
            <div className="pointer-events-none absolute -top-12 right-0 h-48 w-48 rounded-full bg-[#10B981]/15 blur-[90px]" />

            <BrandLogo size="md" className="justify-center mb-4" asLink={false} textColor="text-[#F5F5F7]" />

            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mb-2.5 text-[#F5F5F7]">
              Start splitting bills stress-free today.
            </h2>
            <p className="text-xs sm:text-sm max-w-xl mx-auto mb-6 text-[#B4B4BC] leading-relaxed">
              Keep roommate expenses, travel groups, and personal True Spend organized with zero-sum accounting and direct UPI settlements.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href={isAuthenticated ? '/dashboard' : '/auth/signup'}
                className="w-full sm:w-auto inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-7 text-sm font-bold shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] transition-colors"
              >
                <span>{isAuthenticated ? 'Open Dashboard' : 'Create Free Account'}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              {!isAuthenticated && (
                <Link
                  href="/auth/login"
                  className="w-full sm:w-auto inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.12] px-6 text-xs sm:text-sm font-semibold text-[#F5F5F7] transition-colors"
                >
                  Sign In to Existing Account
                </Link>
              )}
            </div>
          </div>
        </FadeInView>
      </section>

      {/* Obsidian Footer */}
      <footer className="relative z-10 border-t border-white/[0.08] py-12 px-4 sm:px-6 text-xs bg-[#060608] text-[#8A8A94]">
        <div className="max-w-7xl mx-auto space-y-10">
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8">
            <div className="col-span-2 space-y-3">
              <BrandLogo size="sm" textColor="text-[#F5F5F7]" />
              <p className="text-xs leading-relaxed max-w-sm text-[#B4B4BC]">
                Your spending, clearly. Split group costs fairly and settle directly bank-to-bank.
              </p>
              <div className="p-3 rounded-xl bg-[#0D0D10] border border-white/[0.08] text-[11px] text-[#8A8A94] leading-relaxed max-w-sm">
                <strong className="text-[#D4D4D8]">Statutory Notice:</strong> Owino is an expense-tracking tool. It does not hold or move money. Payments happen directly between you and the other person in your UPI app.
              </div>
              <div className="text-[11px] space-y-1 font-mono text-[#8A8A94]">
                <p>
                  <strong className="text-[#B4B4BC]">Support:</strong>{' '}
                  <a href="mailto:support@owino.app" className="text-[#F5F5F7] hover:underline">
                    support@owino.app
                  </a>
                </p>
                <p>
                  <strong className="text-[#B4B4BC]">Promise:</strong> No ads. Splitting is free forever.
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#F5F5F7]">Features</h4>
              <ul className="space-y-2">
                <li><Link href="/spending" className="hover:text-[#F5F5F7] transition-colors">True Spend</Link></li>
                <li><Link href="/pulse" className="hover:text-[#F5F5F7] transition-colors">Daily Pulse</Link></li>
                <li><Link href="/spending/leaks" className="hover:text-[#F5F5F7] transition-colors">Leak Finder</Link></li>
                <li><Link href="/settlements" className="hover:text-[#F5F5F7] transition-colors">Direct UPI Settlements</Link></li>
                <li><Link href="/features/splitwise-migration" className="hover:text-[#F5F5F7] transition-colors">Splitwise Migration</Link></li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#F5F5F7]">Resources</h4>
              <ul className="space-y-2">
                <li><Link href="/features/debt-simplification" className="hover:text-[#F5F5F7] transition-colors">Debt Minimization (DAG)</Link></li>
                <li><Link href="/compare/splitwise" className="hover:text-[#F5F5F7] transition-colors">Owino vs Splitwise</Link></li>
                <li><Link href="/research" className="hover:text-[#F5F5F7] transition-colors">Algorithmic Notes</Link></li>
                <li><Link href="/faq" className="hover:text-[#F5F5F7] transition-colors">Frequently Asked Questions</Link></li>
                <li><a href="/llms.txt" className="hover:text-[#F5F5F7] transition-colors font-mono text-[11px]">llms.txt</a></li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-bold text-xs uppercase tracking-wider text-[#F5F5F7]">Privacy &amp; Legal</h4>
              <ul className="space-y-2">
                <li><Link href="/privacy" className="hover:text-[#F5F5F7] transition-colors">Privacy Policy (DPDP)</Link></li>
                <li><Link href="/terms" className="hover:text-[#F5F5F7] transition-colors">Terms of Service</Link></li>
                <li><Link href="/settings/delete" className="hover:text-[#F5F5F7] transition-colors">Delete Account &amp; Data</Link></li>
                <li><a href="https://github.com/vatsal3030/Expense-Tracker" target="_blank" rel="noopener noreferrer" className="hover:text-[#F5F5F7] transition-colors">GitHub Repository</a></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-white/[0.08] flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left text-[11px] text-[#8A8A94]">
            <p>© 2026 Owino. All rights reserved. Zero-sum ledger invariance strictly conserved.</p>
            <p className="flex flex-wrap items-center justify-center gap-3 font-mono text-[10px]">
              <span>Direct Bank-to-Bank UPI</span>
              <span>Zero Ad Tracking</span>
              <span>Delete Any Time</span>
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
