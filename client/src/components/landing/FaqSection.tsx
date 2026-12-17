'use client';

import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';

interface QuestionItem {
  q: string;
  a: string;
}

const QUESTIONS: readonly QuestionItem[] = [
  {
    q: 'Is it free?',
    a: 'Yes. Creating groups, adding unlimited expenses, UPI settlement links, exports, and Splitwise CSV imports are free with no daily limits and no ads.',
  },
  {
    q: 'Do you hold my money?',
    a: 'No. Owino only tracks who owes whom. When you settle up, payment happens directly inside Google Pay, PhonePe, Paytm, or any UPI app between you and your friend.',
  },
  {
    q: 'Do friends need an account?',
    a: 'Not to start tracking. You can add friends by email or phone, or import a Splitwise CSV, and log splits right away. They only need to sign up when they want to open live balances or confirm a payment in the app.',
  },
  {
    q: 'Can I import from Splitwise?',
    a: 'Yes. Export any group CSV from Splitwise and run Owino’s three-step CSV importer to map friends and bring over historical balances.',
  },
  {
    q: 'Is my data safe?',
    a: 'All traffic runs over HTTPS with verified login tokens, group and expense APIs check membership on every request, and Owino does not sell or share personal ledgers with ad networks.',
  },
  {
    q: 'Does it work offline?',
    a: 'Partially. Previously loaded screens stay readable from your device cache in an active signed-in session, while saving new expenses, importing CSVs, and confirming UPI payments require an internet connection.',
  },
];

export default function FaqSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section
      id="questions"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 border-t border-[rgba(243,246,241,0.08)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-4 space-y-2">
          <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F3F4F6]">
            Questions
          </h2>
          <p className="text-[16px] text-[#A1A9AD]">
            Straight answers based on how Owino actually works today.
          </p>
        </div>

        <div className="lg:col-span-8 divide-y divide-[rgba(243,246,241,0.1)] border-y border-[rgba(243,246,241,0.1)]">
          {QUESTIONS.map((item, idx) => {
            const isOpen = openIdx === idx;
            const panelId = `faq-panel-${idx}`;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="w-full owino-tap-target py-4 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#10B981]"
                >
                  <span className="text-[17px] sm:text-[18px] font-semibold text-[#F3F4F6]">
                    {item.q}
                  </span>
                  {isOpen ? (
                    <Minus className="h-5 w-5 text-[#34D399] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Plus className="h-5 w-5 text-[#A1A9AD] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </button>
                {isOpen && (
                  <p
                    id={panelId}
                    className="pb-4 pr-8 text-[15px] sm:text-[16px] leading-[1.55] text-[#A1A9AD]"
                  >
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
