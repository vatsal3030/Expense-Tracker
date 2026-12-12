'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowLeftRight,
  ArrowRight,
  CheckCircle2,
  CloudUpload,
  QrCode,
  ShieldCheck,
  X,
  Zap,
} from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

const COMPARISON_ITEMS = [
  {
    feature: 'Price & Core Access',
    owino: 'Free Core (₹0)',
    splitwise: 'Paid Pro for core features',
    tricount: 'Free with In-App Ads',
    settleup: 'Paid Premium tier',
  },
  {
    feature: 'Daily Expense Limits',
    owino: 'Unlimited (Zero Caps)',
    splitwise: 'Capped at 3 expenses/day on free',
    tricount: 'Unlimited',
    settleup: 'Unlimited',
  },
  {
    feature: 'Greedy Debt Simplification (DAG)',
    owino: 'Included Free (Up to 70% fewer transfers)',
    splitwise: 'Requires Paid Pro Subscription',
    tricount: 'Basic pairwise simplification',
    settleup: 'Paid Feature Only',
  },
  {
    feature: 'Dynamic UPI 2.0 QR Settlements',
    owino: 'Yes (GPay, PhonePe, Paytm, BHIM)',
    splitwise: 'No native UPI QR',
    tricount: 'No UPI Support',
    settleup: 'No Direct UPI QR',
  },
  {
    feature: 'Ad-Free Interface',
    owino: '100% Ad-Free Obsidian UI',
    splitwise: 'Ads & wait timers on free tier',
    tricount: 'Banner and popup ads',
    settleup: 'Ads on free tier',
  },
  {
    feature: 'Splitwise CSV Migration',
    owino: '1-Click Bulk CSV Importer',
    splitwise: 'CSV Export only',
    tricount: 'No Splitwise CSV Import',
    settleup: 'No Direct Splitwise Import',
  },
  {
    feature: 'Itemized Restaurant Bill Splitter',
    owino: 'Included (With tax & tip allocation)',
    splitwise: 'Basic Split Only',
    tricount: 'Separate calculation needed',
    settleup: 'Basic Equal Split',
  },
  {
    feature: 'Activity & Audit Trail',
    owino: 'Yes (Activity log across edits)',
    splitwise: 'Basic activity log',
    tricount: 'Limited log',
    settleup: 'Basic activity feed',
  },
];

export default function CompareSplitwisePage() {
  return (
    <MarketingLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: [
              {
                '@type': 'Question',
                name: 'Is Owino FairShare a free alternative to Splitwise?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Yes. Owino FairShare provides unlimited groups, unlimited expenses, greedy debt simplification, and dynamic UPI QR settlements with zero ads and zero daily caps.',
                },
              },
              {
                '@type': 'Question',
                name: 'How do I migrate my existing groups and expenses from Splitwise?',
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: 'Export your group history from Splitwise as a CSV file and upload it in Owino. Owino maps members, imports historical expenses, and preserves your ledger balances.',
                },
              },
            ],
          }),
        }}
      />

      <div className="space-y-12 max-w-6xl mx-auto">
        <div className="text-center space-y-4 max-w-3xl mx-auto pt-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#10B981]/12 border border-[#10B981]/30 px-3.5 py-1 text-xs font-semibold text-[#34D399]">
            <ArrowLeftRight className="h-3.5 w-3.5" />
            <span>Feature &amp; Architecture Comparison</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F5F5F7]">
            Owino vs. Splitwise.
            <br />
            <span className="text-[#A1A1AA]">Built Without Daily Caps.</span>
          </h1>
          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed">
            Compare core bill splitting, greedy debt minimization, UPI settlements, and migration support side by side.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <Link
              href="/auth/signup"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-6 text-xs font-bold shadow-[0_0_20px_-4px_rgba(16,185,129,0.45)] transition-colors"
            >
              <span>Switch to Owino Free</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/features/splitwise-migration"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.12] px-5 text-xs font-bold text-[#F5F5F7] transition-colors"
            >
              <CloudUpload className="h-4 w-4 text-[#34D399]" />
              <span>1-Click CSV Importer</span>
            </Link>
          </div>
        </div>

        {/* Comparison Table */}
        <div className="overflow-x-auto rounded-2xl border border-white/[0.09] bg-[#0D0D10] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)]">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-white/[0.09] bg-[#141418] text-[#A1A1AA] font-bold uppercase tracking-wider">
                <th className="p-4 sm:p-5 w-1/3">Feature</th>
                <th className="p-4 sm:p-5 text-[#34D399] font-extrabold bg-[#10B981]/[0.07] border-x border-white/[0.08] w-1/4">
                  Owino
                </th>
                <th className="p-4 sm:p-5 w-1/5">Splitwise</th>
                <th className="p-4 sm:p-5 w-1/6 hidden md:table-cell">Tricount</th>
                <th className="p-4 sm:p-5 w-1/6 hidden lg:table-cell">Settle Up</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {COMPARISON_ITEMS.map((item) => (
                <tr key={item.feature} className="hover:bg-white/[0.02] transition-colors">
                  <td className="p-4 sm:p-5 font-semibold text-[#F5F5F7]">{item.feature}</td>
                  <td className="p-4 sm:p-5 font-bold text-[#34D399] bg-[#10B981]/[0.04] border-x border-white/[0.08]">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>{item.owino}</span>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-[#A1A1AA]">
                    {item.splitwise.includes('Requires') || item.splitwise.includes('Capped') ? (
                      <span className="text-[#FB7185] font-medium inline-flex items-center gap-1">
                        <X className="h-3.5 w-3.5 shrink-0" />
                        <span>{item.splitwise}</span>
                      </span>
                    ) : (
                      item.splitwise
                    )}
                  </td>
                  <td className="p-4 sm:p-5 text-[#8A8A94] hidden md:table-cell">
                    {item.tricount}
                  </td>
                  <td className="p-4 sm:p-5 text-[#8A8A94] hidden lg:table-cell">
                    {item.settleup}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: Zap,
              title: 'Zero Daily Expense Caps',
              desc: 'Log every shared meal, cab, and grocery order during busy trips without hitting daily entry gates.',
            },
            {
              icon: QrCode,
              title: 'Direct UPI 2.0 Settlement',
              desc: 'Generate dynamic UPI QR codes pre-filled with the payee VPA and exact net balance.',
            },
            {
              icon: ShieldCheck,
              title: 'Transparent Activity Trail',
              desc: 'Every expense creation, edit, and settlement is logged in the group activity timeline.',
            },
          ].map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.title}
                className="rounded-2xl p-6 bg-[#0D0D10] border border-white/[0.09] space-y-2.5"
              >
                <Icon className="h-6 w-6 text-[#34D399]" />
                <h3 className="text-base font-bold text-[#F5F5F7]">{pillar.title}</h3>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">{pillar.desc}</p>
              </div>
            );
          })}
        </div>
      </div>
    </MarketingLayout>
  );
}
