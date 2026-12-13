'use client';

import React, { useState } from 'react';
import { CheckCircle2, ChevronDown } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import FadeInView from '@/components/animation/FadeInView';

const COMPARISON_ROWS = [
  { feat: 'Daily Expense Entries', owino: 'Unlimited Always', other: 'Capped at 3/day' },
  { feat: 'Debt Simplification Graph', owino: 'Free & Built-in (DAG)', other: 'Locked behind paid tier' },
  { feat: 'UPI 2.0 Settlement QR', owino: 'Integrated (Zero fees)', other: 'Not available' },
  { feat: 'Natural Language & Voice Add', owino: 'Included', other: 'Multi-step forms' },
  { feat: 'Real-Time Sync (Socket.io)', owino: 'Live Updates', other: 'Manual refresh / delays' },
  { feat: 'Splitwise CSV Migration', owino: '1-Click Bulk Import', other: 'Lock-in / manual export' },
  { feat: 'Zero-Sum Ledger Guarantee', owino: 'Exact Penny Match', other: 'Rounding discrepancies' },
  { feat: 'Ad-Free Interface', owino: '100% Ad-Free', other: 'Intrusive banner/video ads' },
];

const LANDING_FAQS = [
  {
    q: 'Is Owino genuinely free with no daily expense caps?',
    a: 'Yes. Core expense logging, unlimited groups, greedy debt simplification, Splitwise CSV migration, and UPI QR generation have zero daily caps and zero ads.',
  },
  {
    q: 'How does the greedy debt minimization algorithm work?',
    a: 'Owino computes each member’s net financial position (credits minus debits) and pairs the largest debtor with the largest creditor, cutting redundant transfers by up to 70% while guaranteeing net balances sum to zero.',
  },
  {
    q: 'Does Owino hold money or charge UPI transaction fees?',
    a: 'No. Owino is an expense-tracking ledger, not a payment custodian. Dynamic UPI QR codes open directly in your preferred UPI app (Google Pay, PhonePe, Paytm, BHIM) with zero platform fees.',
  },
  {
    q: 'Can I split bills unequally, by percentage, or by weighted shares?',
    a: 'Yes. Owino supports Equal, Exact Amounts, Percentages, and Weighted Shares with deterministic penny balancing so every share sums precisely to the bill total.',
  },
  {
    q: 'Can I migrate my existing groups from Splitwise?',
    a: 'Yes. Export your group history as a CSV from Splitwise and upload it using Owino’s Splitwise CSV Importer to map members and import historical expenses.',
  },
];

export default function ComparisonSection() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      {/* Comparison Table */}
      <section
        id="comparison"
        className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto border-t border-white/[0.08]"
      >
        <FadeInView duration={0.6}>
          <div className="text-center max-w-2xl mx-auto mb-7">
            <span className="inline-flex rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
              Transparent Value
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2.5 text-[#F5F5F7]">
              Why groups switch to Owino.
            </h2>
            <p className="mt-1.5 text-xs sm:text-sm text-[#A1A1AA]">
              Built to remove artificial daily paywalls and bring mathematical clarity to shared expenses.
            </p>
          </div>

          <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] overflow-hidden shadow-[0_20px_50px_-14px_rgba(0,0,0,0.85)]">
            <div className="grid grid-cols-3 p-3.5 sm:p-4 font-bold text-[11px] sm:text-xs uppercase tracking-wider bg-[#141418] border-b border-white/[0.08] text-[#A1A1AA]">
              <div>Capability</div>
              <div className="text-center text-[#34D399]">Owino FairShare</div>
              <div className="text-center text-[#8A8A94]">Typical Split Apps</div>
            </div>

            <div className="divide-y divide-white/[0.06] text-xs sm:text-sm">
              {COMPARISON_ROWS.map((row) => (
                <div
                  key={row.feat}
                  className="grid grid-cols-3 p-3.5 sm:p-4 items-center hover:bg-white/[0.02] transition-colors gap-2"
                >
                  <span className="font-semibold text-[#F5F5F7] text-xs sm:text-sm">{row.feat}</span>
                  <span className="text-center font-bold text-[#34D399] flex items-center justify-center gap-1.5 text-xs sm:text-sm">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{row.owino}</span>
                  </span>
                  <span className="text-center text-xs sm:text-sm text-[#8A8A94]">{row.other}</span>
                </div>
              ))}
            </div>
          </div>
        </FadeInView>
      </section>

      {/* FAQ Accordion */}
      <section
        id="faqs"
        className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto border-t border-white/[0.08]"
      >
        <FadeInView duration={0.6}>
          <div className="text-center max-w-2xl mx-auto mb-7">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F5F7]">
              Frequently Asked Questions
            </h2>
            <p className="mt-2 text-xs sm:text-sm text-[#A1A1AA]">
              Straight answers on debt minimization, UPI settlements, and privacy.
            </p>
          </div>

          <div className="space-y-2.5">
            {LANDING_FAQS.map((faq, index) => {
              const isOpen = openFaq === index;
              return (
                <div
                  key={faq.q}
                  className="rounded-xl bg-[#0D0D10] border border-white/[0.09] overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : index)}
                    className="w-full min-h-[52px] p-4 text-left flex items-center justify-between gap-4 font-semibold text-xs sm:text-sm text-[#F5F5F7] hover:bg-white/[0.02] transition-colors cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <motion.div
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="shrink-0 text-[#8A8A94]"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </motion.div>
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 pt-3 text-xs sm:text-sm leading-relaxed border-t border-white/[0.07] text-[#B4B4BC]">
                          {faq.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </FadeInView>
      </section>
    </>
  );
}
