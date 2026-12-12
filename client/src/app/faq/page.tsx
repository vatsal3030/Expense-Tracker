'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, HelpCircle } from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

interface FaqItem {
  q: string;
  a: string;
  category: string;
}

const FAQS: FaqItem[] = [
  {
    q: 'Is Owino FairShare really free with no daily expense caps?',
    a: 'Yes. Creating groups, logging unlimited expenses, running greedy debt minimization, generating dynamic UPI QR codes, and importing Splitwise CSV exports are free with zero advertisements.',
    category: 'Pricing & Limits',
  },
  {
    q: 'How does Greedy Debt Simplification work?',
    a: 'Owino models group obligations as a Directed Acyclic Graph (DAG) and computes each participant’s net financial position (Credits minus Debits). It iteratively matches the largest debtor with the largest creditor until balances reach zero, cutting transfer counts by up to 70% while conserving the zero-sum invariant.',
    category: 'Algorithm & Math',
  },
  {
    q: 'How does Owino FairShare compare to Splitwise?',
    a: 'Unlike apps that cap free daily entries or lock debt simplification behind paid subscriptions, Owino includes unlimited expenses, greedy debt simplification, dynamic UPI QR codes, and CSV migration out of the box.',
    category: 'Comparison',
  },
  {
    q: 'How do I migrate my existing groups and history from Splitwise?',
    a: 'Export your group as a CSV file from Splitwise, open Owino, and use the Splitwise CSV importer. It maps members, creates guest placeholders where needed, and preserves your historical expense records.',
    category: 'Migration',
  },
  {
    q: 'How do Dynamic UPI 2.0 Settlement QR codes work?',
    a: 'When settling a debt, Owino encodes the payee’s Virtual Payment Address (VPA) and exact minimized INR amount into a standard Bharat UPI QR code. Scanning it in Google Pay, PhonePe, Paytm, or BHIM pre-fills the recipient and amount.',
    category: 'Payments & UPI',
  },
  {
    q: 'Can members edit or delete expenses without others knowing?',
    a: 'No. Owino records an activity audit trail across group ledgers whenever expenses are created, updated, or settled so participants have full visibility.',
    category: 'Security & Trust',
  },
  {
    q: 'Is FairShare aligned with data privacy laws?',
    a: 'Yes. Owino is built around India’s Digital Personal Data Protection (DPDP) Act, 2023 principles with TLS encryption in transit, row-level authorization checks, and zero third-party ad tracking.',
    category: 'Security & Trust',
  },
  {
    q: 'Does Owino work on mobile devices?',
    a: 'Yes. Owino is mobile-first with responsive layouts, 44px+ touch targets, and PWA support across iOS and Android browsers.',
    category: 'Mobile & Access',
  },
];

const CATEGORIES = [
  'ALL',
  'Pricing & Limits',
  'Algorithm & Math',
  'Comparison',
  'Migration',
  'Payments & UPI',
  'Security & Trust',
];

export default function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [filterCat, setFilterCat] = useState<string>('ALL');

  const filteredFaqs =
    filterCat === 'ALL' ? FAQS : FAQS.filter((f) => f.category === filterCat);

  return (
    <MarketingLayout>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: FAQS.map((f) => ({
              '@type': 'Question',
              name: f.q,
              acceptedAnswer: {
                '@type': 'Answer',
                text: f.a,
              },
            })),
          }),
        }}
      />

      <div className="space-y-12 max-w-4xl mx-auto">
        <div className="text-center space-y-4 pt-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#10B981]/12 border border-[#10B981]/30 px-3.5 py-1 text-xs font-semibold text-[#34D399]">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Knowledge Base &amp; Direct Answers</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F5F5F7]">
            Frequently Asked Questions.
            <br />
            <span className="text-[#A1A1AA]">Everything You Need to Know.</span>
          </h1>

          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed max-w-2xl mx-auto">
            Straight answers on debt minimization, direct UPI settlements, Splitwise migration, and privacy controls.
          </p>
        </div>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-semibold">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setFilterCat(cat);
                setOpenIdx(0);
              }}
              className={`min-h-[36px] px-4 rounded-full border transition-colors cursor-pointer ${
                filterCat === cat
                  ? 'bg-[#10B981] text-[#04110B] border-[#10B981] font-bold'
                  : 'bg-[#0D0D10] border-white/[0.09] text-[#A1A1AA] hover:text-[#F5F5F7]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Accordion */}
        <div className="space-y-3">
          {filteredFaqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={faq.q}
                className={`rounded-2xl border bg-[#0D0D10] transition-colors overflow-hidden ${
                  isOpen ? 'border-[#10B981]/35' : 'border-white/[0.09] hover:border-white/[0.16]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full min-h-[56px] p-5 text-left flex items-center justify-between gap-4 font-bold text-sm sm:text-base text-[#F5F5F7] cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#34D399]' : 'text-[#8A8A94]'
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 text-xs sm:text-sm text-[#B4B4BC] leading-relaxed border-t border-white/[0.08] pt-4">
                    <p>{faq.a}</p>
                    <div className="mt-3">
                      <span className="inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-semibold bg-[#141418] text-[#B4B4BC] border border-white/[0.09]">
                        {faq.category}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* CTA */}
        <div className="rounded-2xl p-6 sm:p-8 bg-[#0D0D10] border border-white/[0.09] text-center space-y-3">
          <h3 className="text-lg font-bold text-[#F5F5F7]">Still have questions?</h3>
          <p className="text-xs text-[#A1A1AA] max-w-xl mx-auto">
            Reach out for migration assistance or privacy inquiries anytime.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <a
              href="mailto:support@owino.app"
              className="inline-flex min-h-[42px] items-center px-5 rounded-xl text-xs font-semibold bg-[#141418] border border-white/[0.12] text-[#F5F5F7] hover:bg-[#1B1B21] transition-colors"
            >
              Email support@owino.app
            </a>
            <Link
              href="/auth/signup"
              className="inline-flex min-h-[42px] items-center px-6 rounded-xl text-xs font-bold bg-[#10B981] hover:bg-[#34D399] text-[#04110B] transition-colors"
            >
              Get Started Free →
            </Link>
          </div>
        </div>
      </div>
    </MarketingLayout>
  );
}
