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
    a: 'Yes. Creating groups, logging unlimited expenses, simplifying group transfers, generating direct UPI QR codes, and importing Splitwise CSV exports are free with zero advertisements.',
    category: 'Pricing & Limits',
  },
  {
    q: 'How does simplified settlement work?',
    a: 'Owino calculates each participant’s net balance (what they paid minus their share) and pairs people who owe the most with people owed the most until everyone is squared up. This leads to fewer transfers while keeping group totals balanced.',
    category: 'Algorithm & Math',
  },
  {
    q: 'How does Owino FairShare compare to Splitwise?',
    a: 'Unlike apps that cap free daily entries or lock balance simplification behind paid subscriptions, Owino includes unlimited expenses, fewer-transfer settlement suggestions, direct UPI QR codes, and CSV migration out of the box.',
    category: 'Comparison',
  },
  {
    q: 'How do I migrate my existing groups and history from Splitwise?',
    a: 'Export your group as a CSV file from Splitwise, open Owino, and use the Splitwise CSV importer. It maps members, creates guest placeholders where needed, and preserves your historical expense records.',
    category: 'Migration',
  },
  {
    q: 'How do direct UPI QR codes work?',
    a: 'When settling a balance, Owino encodes the payee’s Virtual Payment Address (VPA) and exact INR amount into a standard UPI QR code. Scanning it in Google Pay, PhonePe, Paytm, or BHIM pre-fills the recipient and amount.',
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

      <div className="space-y-8 sm:space-y-10 max-w-4xl mx-auto">
        <div className="text-center space-y-3 pt-1">
          <div className="inline-flex items-center gap-2 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-semibold text-[#34D399]">
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Knowledge Base &amp; Direct Answers</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F3F4F6]">
            Frequently Asked Questions.
            <br />
            <span className="text-[#A1A9AD]">Everything You Need to Know.</span>
          </h1>

          <p className="text-sm sm:text-base text-[#A1A9AD] leading-relaxed max-w-2xl mx-auto">
            Straight answers on fewer-transfer settlements, direct UPI QR codes, Splitwise migration, and privacy controls.
          </p>
        </div>

        {/* Category Filter Chips */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 text-xs font-semibold">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setFilterCat(cat);
                setOpenIdx(0);
              }}
              className={`min-h-[34px] px-3 rounded-lg border transition-colors cursor-pointer ${
                filterCat === cat
                  ? 'bg-[#087F5B] text-[#F3F4F6] border-[#10B981] font-bold'
                  : 'bg-[#252B2E] border-white/[0.09] text-[#A1A9AD] hover:text-[#F3F4F6]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Accordion */}
        <div className="space-y-2.5">
          {filteredFaqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={faq.q}
                className={`rounded-xl border bg-[#252B2E] transition-colors overflow-hidden ${
                  isOpen ? 'border-[#10B981]/35' : 'border-white/[0.09] hover:border-white/[0.16]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full min-h-[52px] p-4 text-left flex items-center justify-between gap-3 font-bold text-sm text-[#F3F4F6] cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-[#34D399]' : 'text-[#778187]'
                    }`}
                  />
                </button>

                {isOpen && (
                  <div className="px-4 pb-4 text-xs sm:text-sm text-[#A1A9AD] leading-relaxed border-t border-white/[0.08] pt-3">
                    <p>{faq.a}</p>
                    <div className="mt-2.5">
                      <span className="inline-flex rounded-md px-2 py-0.5 text-[10px] font-semibold bg-[#2D3437] text-[#A1A9AD] border border-white/[0.09]">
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
        <div className="rounded-xl p-5 sm:p-6 bg-[#252B2E] border border-white/[0.09] text-center space-y-3">
          <h3 className="text-base sm:text-lg font-bold text-[#F3F4F6]">Still have questions?</h3>
          <p className="text-xs text-[#A1A9AD] max-w-xl mx-auto">
            Reach out for migration assistance or privacy inquiries anytime.
          </p>
          <div className="flex flex-wrap justify-center gap-2.5 pt-1">
            <a
              href="mailto:vatsalvadgama06@gmail.com"
              className="inline-flex min-h-[40px] items-center px-4 rounded-lg text-xs font-semibold bg-[#2D3437] border border-white/[0.12] text-[#F3F4F6] hover:bg-[#2D3437] transition-colors"
            >
              Email vatsalvadgama06@gmail.com
            </a>
            <Link
              href="/auth/signup"
              className="inline-flex min-h-[40px] items-center px-5 rounded-lg text-xs font-bold bg-[#087F5B] hover:bg-[#099268] text-[#F3F4F6] transition-colors"
            >
              Get Started Free →
            </Link>
          </div>
        </div>
      </div>
    </MarketingLayout>
  );
}
