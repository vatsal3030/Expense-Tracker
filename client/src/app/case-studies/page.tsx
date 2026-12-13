'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Home,
  Plane,
  Users,
} from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

const REFERENCE_SCENARIOS = [
  {
    title: 'Multi-Day Group Trip: Condensing Circular IOUs',
    category: 'Travel & Trips Scenario',
    icon: Plane,
    stat: 'Up to 70%',
    statLabel: 'Transfer Reduction',
    overview:
      'When 6–12 friends split villa stays, cabs, meals, and tickets across multiple payers, pairwise debts multiply quadratically across the trip.',
    friction:
      'Settling every expense pair by pair forces participants to execute dozens of small bank transfers and manually track who paid whom.',
    solution:
      'Owino computes each member’s net balance across all receipts and runs greedy bipartite matching to produce a minimal set of direct transfers.',
    highlights: [
      'Net balance across every group strictly conserves zero sum',
      'Bounded to at most N − 1 transfers for N participants',
      'Dynamic UPI 2.0 QR codes pre-fill exact settlement amounts',
      'Supports equal, exact, percentage, and weighted share splits',
    ],
  },
  {
    title: 'Shared Apartment Ledger: Daily Bills Without Caps',
    category: 'Roommates & Coliving Scenario',
    icon: Home,
    stat: 'Unlimited',
    statLabel: 'Daily Entries',
    overview:
      'Flatmates managing monthly rent, utilities, internet, and recurring grocery deliveries need continuous logging without daily limits.',
    friction:
      'Apps that restrict free users to 3 expenses a day or lock debt simplification behind paywalls disrupt monthly shared accounting.',
    solution:
      'Roommates import historical Splitwise CSV data once, log daily bills freely, and review a single consolidated net settlement at month end.',
    highlights: [
      'No daily expense entry caps or countdown wait timers',
      '1-Click Splitwise CSV migration for existing group ledgers',
      'Two-party settlement confirmation tracks pending vs confirmed payments',
      'True Spend view separates personal outflow from fronted costs',
    ],
  },
  {
    title: 'Events & Team Offsites: Auditable Reimbursements',
    category: 'Events & Teams Scenario',
    icon: Users,
    stat: '∑ = 0',
    statLabel: 'Zero-Sum Invariant',
    overview:
      'Organizing teams incurring vendor, catering, and travel costs across multiple organizers need clear reconciliation and transparent edits.',
    friction:
      'Spreadsheets quickly drift when multiple contributors edit amounts, and unlogged modifications create reimbursement confusion.',
    solution:
      'Role-based group permissions, activity logs, and structured CSV/PDF exports keep shared expense records verifiable from start to finish.',
    highlights: [
      'Role-based group permissions (Admin & Member)',
      'Timestamped activity stream across group creations and edits',
      'Consistent Decimal(12,2) precision stored in PostgreSQL',
      'Zero ads or third-party behavioral tracking',
    ],
  },
];

export default function CaseStudiesPage() {
  return (
    <MarketingLayout>
      <div className="space-y-8 sm:space-y-10 max-w-4xl mx-auto">
        <div className="text-center space-y-3 pt-1">
          <div className="inline-flex items-center gap-2 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-semibold text-[#34D399]">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Reference Workflows &amp; Models</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F5F5F7]">
            Reference Scenarios.
            <br />
            <span className="text-[#34D399]">Built for Real Group Dynamics.</span>
          </h1>
          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed max-w-2xl mx-auto">
            Explore how Owino’s greedy debt simplification, zero-sum ledger, and direct UPI QR workflows simplify common shared-expense scenarios.
          </p>
        </div>

        <div className="space-y-4 sm:space-y-5">
          {REFERENCE_SCENARIOS.map((scenario) => {
            const Icon = scenario.icon;
            return (
              <div
                key={scenario.title}
                className="rounded-xl p-4 sm:p-6 bg-[#0D0D10] border border-white/[0.09] hover:border-white/[0.16] space-y-4 sm:space-y-5 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
                        {scenario.category}
                      </span>
                      <h2 className="text-lg sm:text-xl font-bold text-[#F5F5F7] mt-0.5">
                        {scenario.title}
                      </h2>
                    </div>
                  </div>
                  <div className="sm:text-right sm:border-l sm:border-white/[0.08] sm:pl-6 shrink-0">
                    <div className="text-2xl sm:text-3xl font-extrabold text-[#34D399] font-mono tabular-nums">
                      {scenario.stat}
                    </div>
                    <div className="text-[10px] text-[#8A8A94] uppercase tracking-wider font-semibold">
                      {scenario.statLabel}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs leading-relaxed">
                  <div className="space-y-3">
                    <div>
                      <h3 className="font-bold text-[#F5F5F7] text-xs uppercase tracking-wider mb-1">
                        The Topology
                      </h3>
                      <p className="text-[#A1A1AA]">{scenario.overview}</p>
                    </div>
                    <div>
                      <h3 className="font-bold text-[#FB7185] text-xs uppercase tracking-wider mb-1">
                        Typical Friction
                      </h3>
                      <p className="text-[#A1A1AA]">{scenario.friction}</p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <h3 className="font-bold text-[#34D399] text-xs uppercase tracking-wider mb-1">
                        How Owino Handles It
                      </h3>
                      <p className="text-[#D4D4D8]">{scenario.solution}</p>
                    </div>
                    <div>
                      <h3 className="font-bold text-[#F5F5F7] text-xs uppercase tracking-wider mb-1.5">
                        System Guarantees
                      </h3>
                      <ul className="space-y-1.5 text-[#D4D4D8]">
                        {scenario.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#10B981] shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="text-center pt-1">
          <Link
            href="/auth/signup"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-6 text-sm font-bold shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] transition-colors"
          >
            <span>Start Your Group Ledger</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </MarketingLayout>
  );
}
