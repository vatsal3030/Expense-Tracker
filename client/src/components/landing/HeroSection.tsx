import React from 'react';
import { ArrowDownLeft, ArrowRight, Car, Home, Utensils, Wallet } from 'lucide-react';
import LandingAuthCta from './LandingAuthCta';
import { GOA_BILLS, GOA_PAYOUTS, formatINR } from './goaDemo';

function getCategoryIcon(category: 'Stay' | 'Ride' | 'Food') {
  if (category === 'Stay') return <Home className="h-3.5 w-3.5 text-[#C8BEB3]" strokeWidth={1.8} aria-hidden="true" />;
  if (category === 'Ride') return <Car className="h-3.5 w-3.5 text-[#C8BEB3]" strokeWidth={1.8} aria-hidden="true" />;
  return <Utensils className="h-3.5 w-3.5 text-[#C8BEB3]" strokeWidth={1.8} aria-hidden="true" />;
}

export default function HeroSection() {
  return (
    <section
      id="hero-section"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-12 lg:pt-14 pb-12 sm:pb-16 lg:pb-20"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Copy column — renders immediately in SSR HTML */}
        <div className="lg:col-span-6 space-y-4 sm:space-y-5 owino-enter">
          <h1 className="text-[34px] sm:text-[48px] lg:text-[56px] font-bold leading-[1.06] tracking-[-0.025em] text-[#F5F1EB]">
            Trip over. Know who owes whom.
          </h1>

          <p className="text-[16px] sm:text-[18px] leading-[1.55] text-[#C8BEB3] max-w-[44ch]">
            Add shared bills, see what you actually spent, and settle directly by UPI.
          </p>

          <div className="pt-1 flex flex-wrap items-center gap-3">
            <LandingAuthCta variant="hero" />

            <a
              href="#story-capture"
              className="inline-flex owino-tap-target items-center justify-center gap-1.5 px-4 rounded-[10px] border border-[rgba(245,238,228,0.2)] text-[#F5F1EB] text-[15px] font-medium hover:border-[#3AE0A5]/50 hover:text-[#3AE0A5] active:translate-y-[1px] transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3AE0A5]"
            >
              <span>Follow the trip</span>
              <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Inside-the-app Goa phone summary right in the hero */}
        <div className="lg:col-span-6 flex justify-center lg:justify-end owino-enter-delay">
          <div
            role="img"
            aria-label="Example Owino app preview showing Aarav's Goa trip balance of plus ₹7,500 owed to him, ₹12,000 paid upfront, ₹4,500 real spend, and three incoming payments"
            className="owino-phone-frame w-full max-w-[360px] p-3"
          >
            {/* App header bar */}
            <div className="flex items-center justify-between px-2.5 pb-2.5 pt-1 text-[12px]">
              <span className="font-semibold text-[#F5F1EB]">Owino</span>
              <span className="rounded-md bg-[#1A1613] border border-[rgba(245,238,228,0.12)] px-2 py-0.5 text-[11px] font-medium text-[#C8BEB3]">
                Example
              </span>
            </div>

            <div className="space-y-2.5">
              {/* Hero balance summary card */}
              <div
                className="rounded-[14px] border border-[rgba(245,238,228,0.12)] p-4"
                style={{
                  background:
                    'radial-gradient(280px 140px at 0% 0%, rgba(58,224,165,0.18), transparent 72%), #1F1B17',
                }}
              >
                <div className="flex items-center justify-between gap-2 text-[12px] text-[#C8BEB3]">
                  <span className="inline-flex items-center gap-1.5">
                    <Wallet className="h-3.5 w-3.5 text-[#3AE0A5]" strokeWidth={2} aria-hidden="true" />
                    <span>Goa trip · Aarav</span>
                  </span>
                  <span className="text-[11px] text-[#9A8E82]">4 friends</span>
                </div>

                <p className="mt-2 text-[34px] font-bold leading-none tracking-[-0.025em] text-[#3AE0A5] owino-money">
                  <span className="text-[20px] align-top mr-0.5 text-[#C8BEB3]">₹</span>
                  +7,500
                </p>
                <p className="mt-1 text-[12px] text-[#C8BEB3]">Owed to you</p>

                <div className="mt-3 pt-3 border-t border-[rgba(245,238,228,0.1)] grid grid-cols-2 gap-3 text-[12px]">
                  <div>
                    <span className="block text-[#9A8E82]">You paid</span>
                    <span className="font-semibold text-[#F5F1EB] owino-money">₹12,000</span>
                  </div>
                  <div>
                    <span className="block text-[#9A8E82]">Your real spend</span>
                    <span className="font-semibold text-[#F5F1EB] owino-money">₹4,500</span>
                  </div>
                </div>
              </div>

              {/* 3 payments to Aarav */}
              <div className="rounded-[12px] border border-[rgba(245,238,228,0.1)] bg-[#1F1B17] p-3">
                <div className="flex items-center justify-between text-[12px] mb-2">
                  <span className="font-medium text-[#F5F1EB]">3 payments to Aarav</span>
                  <span className="inline-flex items-center gap-0.5 text-[#3AE0A5]">
                    <ArrowDownLeft className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    Incoming
                  </span>
                </div>
                <div className="space-y-1.5">
                  {GOA_PAYOUTS.map((p) => (
                    <div
                      key={p.from}
                      className="flex items-center justify-between rounded-lg bg-[#26211D] px-2.5 py-1.5 text-[13px]"
                    >
                      <span className="inline-flex items-center gap-2 text-[#F5F1EB] font-medium">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full border text-[10px] font-semibold ${p.chipClass}`}
                        >
                          {p.initial}
                        </span>
                        <span>{p.from} pays you</span>
                      </span>
                      <span className="font-semibold text-[#3AE0A5] owino-money">{p.amount}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Compact bills strip */}
              <div className="rounded-[12px] border border-[rgba(245,238,228,0.1)] bg-[#1F1B17] px-3 py-2.5">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[#9A8E82] mb-1.5">
                  <span className="font-medium text-[#F5F1EB]">Trip bills</span>
                  <span className="owino-money">₹18,000 total</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {GOA_BILLS.map((bill) => (
                    <div
                      key={bill.id}
                      className="rounded-lg bg-[#26211D] px-2 py-1.5 text-[11px] min-w-0"
                    >
                      <div className="flex items-center gap-1 text-[#C8BEB3] truncate">
                        {getCategoryIcon(bill.category)}
                        <span className="truncate">{bill.title.split(' ')[0]}</span>
                      </div>
                      <p className="mt-0.5 font-semibold text-[#F5F1EB] owino-money truncate">
                        {formatINR(bill.amount)}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
