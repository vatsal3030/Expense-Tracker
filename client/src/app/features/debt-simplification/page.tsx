'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Check, GitFork, Sigma, X } from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

export default function DebtSimplificationFeaturePage() {
  return (
    <MarketingLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'TechArticle',
            headline: 'Greedy Directed Acyclic Graph (DAG) Debt Minimization Algorithm',
            description:
              'How Owino FairShare reduces group payment transfers by up to 70% using greedy net balance matching while conserving zero sum.',
            publisher: {
              '@type': 'Organization',
              name: 'Owino FairShare',
            },
          }),
        }}
      />

      <div className="space-y-8 sm:space-y-10 max-w-4xl mx-auto">
        <div className="text-center space-y-3 pt-1">
          <div className="inline-flex items-center gap-2 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-semibold text-[#34D399]">
            <GitFork className="h-3.5 w-3.5" />
            <span>Algorithmic Core Engine</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F5F5F7]">
            Greedy Debt Minimization.
            <br />
            <span className="text-[#A1A1AA]">Cut Transfers by Up to 70%.</span>
          </h1>
          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed max-w-2xl mx-auto">
            When roommates or travel groups spend together, bilateral IOUs multiply into circular transfers. Owino matches largest debtors with largest creditors while guaranteeing exact zero-sum balance conservation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <div className="rounded-xl bg-[#0D0D10] border border-[#FB7185]/35 p-4 sm:p-5 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#FB7185]">
              Without Simplification (Pairwise)
            </span>
            <div className="p-3.5 rounded-lg bg-[#141418] text-xs space-y-2 border border-white/[0.08]">
              <p className="text-[#FDA4AF] flex items-center gap-2"><X className="h-3.5 w-3.5" /> Alex pays Bob ₹500</p>
              <p className="text-[#FDA4AF] flex items-center gap-2"><X className="h-3.5 w-3.5" /> Bob pays Charlie ₹500</p>
              <p className="text-[#FDA4AF] flex items-center gap-2"><X className="h-3.5 w-3.5" /> Charlie pays Dave ₹500</p>
              <p className="text-[#FDA4AF] flex items-center gap-2"><X className="h-3.5 w-3.5" /> Dave pays Alex ₹200</p>
              <p className="text-[#A1A1AA] border-t border-white/[0.08] pt-2 font-bold">
                Total: 4 Bilateral Transfers
              </p>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Overlapping transfers force members to send redundant payments and reconcile multiple banking receipts.
            </p>
          </div>

          <div className="rounded-xl bg-[#0D0D10] border border-[#10B981]/40 p-4 sm:p-5 space-y-3 shadow-[0_20px_50px_-14px_rgba(16,185,129,0.16)]">
            <span className="text-xs font-bold uppercase tracking-wider text-[#34D399]">
              With Owino Greedy DAG
            </span>
            <div className="p-3.5 rounded-lg bg-[#141418] text-xs space-y-2 border border-[#10B981]/25">
              <p className="text-[#34D399] font-bold flex items-center gap-2"><Check className="h-3.5 w-3.5" /> Alex pays Charlie ₹300</p>
              <p className="text-[#D4D4D8] flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#10B981]" /> Bob is already settled (₹0)</p>
              <p className="text-[#D4D4D8] flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#10B981]" /> Dave is already settled (₹0)</p>
              <p className="text-[#D4D4D8] flex items-center gap-2"><Check className="h-3.5 w-3.5 text-[#10B981]" /> Net balance strictly conserved</p>
              <p className="text-[#F5F5F7] border-t border-white/[0.08] pt-2 font-bold">
                Total: 1 Direct Payment (75% Reduction)
              </p>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Owino computes each member&apos;s net balance (Credits − Debits) and pairs the largest debtor with the largest creditor.
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-6 space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-[#F5F5F7] flex items-center gap-2">
            <Sigma className="h-5 w-5 text-[#34D399]" />
            <span>The Zero-Sum Conservation Invariant</span>
          </h2>
          <div className="space-y-3 text-xs sm:text-sm text-[#B4B4BC] leading-relaxed">
            <p>
              Across any group of participants, the sum of all net balances strictly equals zero:
            </p>
            <div className="p-3.5 rounded-lg bg-[#141418] text-center text-sm text-[#34D399] border border-white/[0.08] font-mono font-bold">
              ∑ (Paid_i − Share_i) ≡ 0
            </div>
            <p>
              Instead of settling bills one by one, Owino aggregates all active expenses into net balances and outputs the minimized settlement plan ready for 1-tap UPI QR execution.
            </p>
          </div>
        </div>

        <div className="text-center pt-2">
          <Link
            href="/auth/signup"
            className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-7 text-sm font-bold shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] transition-colors"
          >
            <span>Try Debt Minimization Free</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </MarketingLayout>
  );
}
