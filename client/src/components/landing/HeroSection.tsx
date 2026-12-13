import React from 'react';
import { ArrowDown, Check } from 'lucide-react';
import TornReceipt from './TornReceipt';
import LandingAuthCta from './LandingAuthCta';
import HeroReplayButton from './HeroReplayButton';

interface TripReceiptItem {
  id: string;
  item: string;
  payer: string;
  amount: string;
}

const GOA_RECEIPTS: readonly TripReceiptItem[] = [
  {
    id: 'villa',
    item: 'Villa stay',
    payer: 'Aarav paid',
    amount: '₹12,000',
  },
  {
    id: 'scooters',
    item: 'Scooters',
    payer: 'Diya paid',
    amount: '₹2,400',
  },
  {
    id: 'dinner',
    item: 'Dinner',
    payer: 'Kabir paid',
    amount: '₹3,600',
  },
];

const SETTLEMENT_PAYMENTS = [
  { from: 'Neha', to: 'Aarav', amount: '₹4,500' },
  { from: 'Diya', to: 'Aarav', amount: '₹2,100' },
  { from: 'Kabir', to: 'Aarav', amount: '₹900' },
] as const;

export default function HeroSection() {
  return (
    <section
      id="hero-section"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-8 lg:pt-14 pb-12 sm:pb-[72px] lg:pb-24"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-12 items-start lg:items-center">
        {/* Copy column — renders immediately in SSR HTML */}
        <div className="lg:col-span-6 space-y-2.5 sm:space-y-4">
          <h1 className="text-[32px] sm:text-[46px] lg:text-[56px] font-bold leading-[1.06] tracking-[-0.025em] text-[#F3F7F2]">
            Trip over. Who owes whom?
          </h1>

          <p className="text-[16px] sm:text-[18px] leading-[1.45] text-[#CDE0D8] max-w-[44ch]">
            Add shared expenses. Owino works out the fewest payments and you settle by UPI.
          </p>

          <div className="pt-1 sm:pt-2 flex flex-wrap items-center gap-2 sm:gap-3">
            <LandingAuthCta variant="hero" />

            <a
              href="#how-it-works"
              className="inline-flex owino-tap-target items-center justify-center gap-1 px-3 sm:px-4 rounded-[10px] border border-[#F3F7F2]/25 text-[#F3F7F2] text-[14px] sm:text-[16px] font-medium hover:border-[#F3F7F2]/45 active:translate-y-[1px] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FD39A]"
            >
              <span>See how it works</span>
              <ArrowDown className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Receipt collapse visual column */}
        <div className="lg:col-span-6 w-full">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-[13px] sm:text-[14px] font-medium text-[#CDE0D8] truncate">
              Example: Goa trip · ₹18,000 (4 friends)
            </p>
            <HeroReplayButton />
          </div>

          <div className="space-y-2">
            {/* Three torn paper receipts */}
            <div className="grid grid-cols-3 gap-2">
              {GOA_RECEIPTS.map((receipt) => (
                <div key={receipt.id} data-hero-receipt={receipt.id}>
                  <TornReceipt compact>
                    <p className="text-[13px] sm:text-[14px] font-semibold text-[#0B1F1A]">
                      {receipt.item}
                    </p>
                    <p className="text-[11px] sm:text-[12px] text-[#3B554D] mt-0.5">
                      {receipt.payer}
                    </p>
                    <p className="pt-1 text-[15px] sm:text-[17px] font-bold owino-money text-[#0B1F1A]">
                      {receipt.amount}
                    </p>
                  </TornReceipt>
                </div>
              ))}
            </div>

            {/* Collapse transition indicator */}
            <div
              data-hero-arrow
              className="flex items-center justify-center gap-2 text-[12px] font-medium text-[#2FD39A]"
              aria-hidden="true"
            >
              <span className="h-px flex-1 bg-[#F3F7F2]/15" />
              <span>9 IOUs collapse into 3 UPI transfers</span>
              <span className="h-px flex-1 bg-[#F3F7F2]/15" />
            </div>

            {/* Collapsed settled paper receipt */}
            <div data-hero-summary>
              <TornReceipt compact>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] sm:text-[13px] font-semibold text-[#3B554D]">
                      Sorted payments
                    </span>
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0B1F1A] bg-[#2FD39A]/25 px-2 py-0.5 rounded-[6px]">
                      <Check className="h-3.5 w-3.5 text-[#0D6B4A]" strokeWidth={2} aria-hidden="true" />
                      All to Aarav
                    </span>
                  </div>

                  <ul className="divide-y divide-[#D6E2DB]">
                    {SETTLEMENT_PAYMENTS.map((p) => (
                      <li
                        key={p.from}
                        className="py-1 flex items-center justify-between text-[14px] sm:text-[15px]"
                      >
                        <span className="text-[#0B1F1A] font-medium">
                          {p.from} pays {p.to}
                        </span>
                        <span className="font-bold owino-money text-[#C43728]">
                          {p.amount}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-1.5 border-t border-dashed border-[#B7C7BE] flex flex-wrap items-center justify-between gap-1 text-[12px] sm:text-[13px] text-[#3B554D]">
                    <span>₹4,500 each · Aarav paid ₹12,000</span>
                    <span className="font-semibold owino-money text-[#0D6B4A]">
                      +₹7,500 coming back
                    </span>
                  </div>
                </div>
              </TornReceipt>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
