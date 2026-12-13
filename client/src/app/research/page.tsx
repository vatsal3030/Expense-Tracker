'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Gauge,
  GitFork,
  GraduationCap,
  Sigma,
} from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

export default function ResearchPage() {
  return (
    <MarketingLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'TechArticle',
            headline:
              'Greedy Graph Simplification for Bilateral Debt Minimization in Multi-Party Ledgers',
            description:
              'Algorithmic formulation and invariants of greedy bipartite balance matching in Owino FairShare.',
            author: {
              '@type': 'Person',
              name: 'Vatsal Vadgama',
            },
            publisher: {
              '@type': 'Organization',
              name: 'Owino FairShare Technologies',
            },
            datePublished: '2026-10-28',
          }),
        }}
      />

      <div className="space-y-8 sm:space-y-10 max-w-4xl mx-auto">
        <div className="space-y-3 pt-1 border-b border-white/[0.09] pb-6">
          <div className="inline-flex items-center gap-2 rounded-md bg-[#818CF8]/12 border border-[#818CF8]/30 px-3 py-1 text-xs font-semibold text-[#818CF8]">
            <GraduationCap className="h-3.5 w-3.5" />
            <span>Owino Technical Architecture Note</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#F5F5F7] leading-tight">
            Greedy Graph Simplification for Bilateral Debt Minimization in Multi-Party Ledgers
          </h1>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[#8A8A94] pt-2">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#141418] border border-white/[0.12] text-[#34D399] font-bold flex items-center justify-center">
                VV
              </div>
              <div>
                <p className="font-bold text-[#F5F5F7]">Vatsal Vadgama</p>
                <p className="text-[11px] text-[#8A8A94]">Owino Architecture &amp; Systems</p>
              </div>
            </div>
            <span className="text-white/20 hidden sm:inline">•</span>
            <span>Updated: October 2026</span>
            <span className="text-white/20 hidden sm:inline">•</span>
            <span className="text-[#34D399] font-medium">Engineering Reference</span>
          </div>
        </div>

        {/* Abstract */}
        <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-6 space-y-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[#34D399]">Summary</h2>
          <p className="text-xs sm:text-sm text-[#B4B4BC] leading-relaxed">
            In multi-party shared ledgers, bilateral obligations form a directed graph{' '}
            <code className="text-[#F5F5F7] font-mono">G = (V, E)</code> where dense groups can accumulate up to{' '}
            <code className="text-[#F5F5F7] font-mono">O(|V|²)</code> separate IOUs. Computing the strictly minimal edge partition is NP-complete via reduction from Subset Sum. Owino implements an{' '}
            <code className="text-[#34D399] font-mono">O(|V| log |V|)</code> greedy net-balance matching heuristic that caps transfers at{' '}
            <code className="text-[#34D399] font-mono">≤ N − 1</code>, cutting redundant transactions by up to 70% in typical group spending cycles while strictly conserving the zero-sum financial invariant.
          </p>
        </div>

        {/* Section 1 */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[#F5F5F7] flex items-center gap-2">
            <Sigma className="h-5 w-5 text-[#34D399]" />
            <span>1. Mathematical Formulation &amp; Zero-Sum Invariant</span>
          </h2>
          <div className="text-xs sm:text-sm text-[#B4B4BC] space-y-3 leading-relaxed">
            <p>
              Let <code className="text-[#F5F5F7] font-mono">V = &#123;v₁, v₂, ..., vₙ&#125;</code> be the set of active participants in a group. For every expense <code className="text-[#F5F5F7] font-mono">k</code>, one or more payers fund an amount equal to the sum of allocated member shares.
            </p>
            <p>
              The net balance <code className="text-[#F5F5F7] font-mono">Bᵢ</code> of participant <code className="text-[#F5F5F7] font-mono">i</code> across all active expenses and confirmed settlements is:
            </p>
            <div className="p-3.5 rounded-lg bg-[#0D0D10] text-center text-xs sm:text-sm text-[#F5F5F7] border border-white/[0.09] font-mono font-semibold">
              B_i = ∑(Paid_k − Share_k,i) + ∑(Sent_s − Received_s)
            </div>
            <p>
              Because every credit on an expense is balanced by an equal aggregate debit across participating shares, the ledger strictly enforces:
            </p>
            <div className="p-3.5 rounded-lg bg-[#10B981]/[0.08] text-center text-xs sm:text-sm text-[#34D399] border border-[#10B981]/30 font-mono font-bold">
              ∑ NetBalance_i ≡ 0 (for i = 1 … n)
            </div>
          </div>
        </div>

        {/* Section 2 */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold text-[#F5F5F7] flex items-center gap-2">
            <Gauge className="h-5 w-5 text-[#818CF8]" />
            <span>2. Complexity Comparison</span>
          </h2>
          <div className="overflow-x-auto rounded-xl border border-white/[0.09] bg-[#0D0D10]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/[0.09] bg-[#141418] text-[#A1A1AA] font-bold uppercase">
                  <th className="p-3.5 sm:p-4">Approach</th>
                  <th className="p-3.5 sm:p-4">Time Complexity</th>
                  <th className="p-3.5 sm:p-4">Space Complexity</th>
                  <th className="p-3.5 sm:p-4">Upper Bound on Transfers</th>
                  <th className="p-3.5 sm:p-4">Runtime Suitability</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-[#B4B4BC]">
                <tr>
                  <td className="p-3.5 sm:p-4 font-bold text-[#FB7185]">Exact Subset-Sum Partition</td>
                  <td className="p-3.5 sm:p-4 font-mono">O(2^N)</td>
                  <td className="p-3.5 sm:p-4 font-mono">O(2^N)</td>
                  <td className="p-3.5 sm:p-4">≤ N − k (k zero subsets)</td>
                  <td className="p-3.5 sm:p-4 text-[#FB7185]">Exponential blowup as N grows</td>
                </tr>
                <tr className="bg-[#10B981]/[0.05]">
                  <td className="p-3.5 sm:p-4 font-bold text-[#34D399]">Owino Greedy DAG Matching</td>
                  <td className="p-3.5 sm:p-4 font-mono font-bold text-[#F5F5F7]">O(N log N)</td>
                  <td className="p-3.5 sm:p-4 font-mono text-[#F5F5F7]">O(N)</td>
                  <td className="p-3.5 sm:p-4 font-bold text-[#34D399]">≤ N − 1 guaranteed</td>
                  <td className="p-3.5 sm:p-4 text-[#34D399] font-semibold">Predictable interactive latency</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Section 3 */}
        <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-6 space-y-3">
          <h2 className="text-lg sm:text-xl font-bold text-[#F5F5F7] flex items-center gap-2">
            <GitFork className="h-5 w-5 text-[#34D399]" />
            <span>3. Deterministic Execution in Production</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
            In Owino’s settlement service, all expense shares are stored using exact fixed-point decimals (<code className="text-[#F5F5F7] font-mono">Decimal(12, 2)</code>) in PostgreSQL. Net balances are computed via deterministic aggregation, sorted into creditor and debtor queues, and paired greedily until residual balances converge to zero.
          </p>
        </div>

        <div className="text-center pt-1">
          <Link
            href="/auth/signup"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-6 text-sm font-bold shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] transition-colors"
          >
            <span>Try the Engine Free</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </MarketingLayout>
  );
}
