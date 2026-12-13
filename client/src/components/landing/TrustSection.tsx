import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const DATA_FACTS = [
  {
    label: 'What we collect',
    detail:
      'Your name, email, and username for your account; a phone number if you add or invite friends; an optional UPI ID if you share settlement QRs; and your expenses and payments. Never bank logins, cards, or UPI PINs.',
  },
  {
    label: 'Why we collect it',
    detail:
      'Strictly to record who paid, calculate who owes whom, and show ledger activity across your groups. Zero ads and zero third-party ad trackers.',
  },
  {
    label: 'How to export it',
    detail:
      'Download your ledger anytime in CSV or structured JSON format from Reports, Expenses, or Settings before or after settling a trip.',
  },
  {
    label: 'How to delete it',
    detail:
      'Delete your account and personal records permanently in Settings once any owed balances are settled to ₹0.',
  },
] as const;

export default function TrustSection() {
  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-[72px] lg:py-24 border-t border-[#F3F7F2]/10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-5 space-y-3.5">
          <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F3F7F2]">
            Your data, plain and simple.
          </h2>
          <p className="text-[16px] sm:text-[18px] leading-[1.5] text-[#CDE0D8]">
            You stay in charge of every group ledger you create. Export a copy or clear your account whenever you want.
          </p>
          <div className="pt-1 flex flex-wrap items-center gap-4 text-[15px]">
            <Link
              href="/privacy"
              prefetch={false}
              className="owino-tap-target inline-flex items-center gap-1.5 font-medium text-[#2FD39A] hover:underline underline-offset-4"
            >
              <span>Read privacy policy</span>
              <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </Link>
            <Link
              href="/settings/delete"
              prefetch={false}
              className="owino-tap-target inline-flex items-center gap-1.5 font-medium text-[#FF7A6B] hover:underline underline-offset-4"
            >
              <span>Delete account page</span>
              <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <dl className="lg:col-span-7 divide-y divide-[#F3F7F2]/12 border-y border-[#F3F7F2]/12">
          {DATA_FACTS.map((item) => (
            <div key={item.label} className="py-4 sm:py-5 grid grid-cols-1 sm:grid-cols-12 gap-1.5 sm:gap-4">
              <dt className="sm:col-span-4 text-[16px] font-semibold text-[#F3F7F2]">
                {item.label}
              </dt>
              <dd className="sm:col-span-8 text-[16px] leading-[1.5] text-[#CDE0D8]">
                {item.detail}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
