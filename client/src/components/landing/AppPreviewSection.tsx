import React from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Car,
  CheckCircle2,
  Home,
  Receipt,
  Utensils,
  Wallet,
} from 'lucide-react';
import { GOA_BILLS, GOA_MEMBERS, GOA_PAYOUTS, formatINR } from './goaDemo';

function getBillIcon(category: 'Stay' | 'Ride' | 'Food') {
  if (category === 'Stay') return <Home className="h-3.5 w-3.5 text-[#C8BEB3]" strokeWidth={1.8} aria-hidden="true" />;
  if (category === 'Ride') return <Car className="h-3.5 w-3.5 text-[#C8BEB3]" strokeWidth={1.8} aria-hidden="true" />;
  return <Utensils className="h-3.5 w-3.5 text-[#C8BEB3]" strokeWidth={1.8} aria-hidden="true" />;
}

/**
 * Chapter 02 — Shared Ledger: expanded inside-the-app Goa trip phone frame.
 */
export default function AppPreviewSection() {
  return (
    <section
      id="story-group"
      aria-labelledby="app-preview-heading"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 border-t border-[rgba(245,238,228,0.08)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-6 space-y-4">
          <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#3AE0A5] owino-money">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#146348] text-[#F5F1EB] border border-[#3AE0A5]/35 text-[11px]">
              02
            </span>
            <span>Group</span>
          </div>

          <h2
            id="app-preview-heading"
            className="text-[30px] sm:text-[36px] lg:text-[42px] font-bold leading-[1.08] tracking-[-0.02em] text-[#F5F1EB]"
          >
            What it looks like inside the app
          </h2>

          <p className="text-[16px] sm:text-[17px] text-[#C8BEB3] leading-[1.55] max-w-[46ch]">
            Every bill stays in one calm group screen. See the headline balance, what you paid, your real share, and the exact payments needed to square up.
          </p>

          <p className="text-[13px] text-[#9A8E82]">
            Example preview for Aarav using the Goa trip bills (₹18,000 total, ₹4,500 each).
          </p>

          <ul className="space-y-2.5 pt-1 text-[15px] text-[#F5F1EB]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#3AE0A5] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Your real spend stays neutral so money spent never looks like money earned.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#3AE0A5] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Mint marks money coming back to you; coral marks what you still owe.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#3AE0A5] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Every bill records who paid and your exact share underneath.</span>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-6 flex justify-center lg:justify-end">
          <div
            role="img"
            aria-label="Example mobile app screen preview showing Aarav's Goa trip balance of plus ₹7,500 owed to him, ₹12,000 paid, ₹4,500 real spend, three incoming payments, and all three trip bills"
            className="owino-phone-frame w-full max-w-[360px] p-3"
          >
            {/* Status bar */}
            <div className="flex items-center justify-between px-2.5 pb-2.5 pt-1 text-[12px]">
              <span className="font-semibold text-[#F5F1EB]">Owino</span>
              <span className="rounded-md bg-[#1A1613] border border-[rgba(245,238,228,0.12)] px-2 py-0.5 text-[11px] font-medium text-[#C8BEB3]">
                Example
              </span>
            </div>

            <div className="space-y-3">
              {/* Group header with avatars */}
              <div className="flex items-center justify-between gap-2 px-1">
                <div>
                  <p className="text-[14px] font-semibold text-[#F5F1EB]">Goa trip</p>
                  <p className="text-[11px] text-[#9A8E82]">4 members · Equal split</p>
                </div>
                <div className="flex -space-x-1.5" aria-hidden="true">
                  {GOA_MEMBERS.map((member) => (
                    <span
                      key={member.id}
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-[#08120F] text-[10px] font-semibold ${member.chipClass}`}
                    >
                      {member.initial}
                    </span>
                  ))}
                </div>
              </div>

              {/* Hero balance card */}
              <div
                className="rounded-[14px] border border-[rgba(245,238,228,0.12)] p-4"
                style={{
                  background:
                    'radial-gradient(280px 140px at 0% 0%, rgba(58,224,165,0.18), transparent 72%), #1F1B17',
                }}
              >
                <div className="flex items-center gap-1.5 text-[12px] text-[#C8BEB3]">
                  <Wallet className="h-3.5 w-3.5 text-[#3AE0A5]" strokeWidth={2} aria-hidden="true" />
                  <span>In this group</span>
                </div>
                <p className="mt-1.5 text-[34px] font-bold leading-none tracking-[-0.025em] text-[#3AE0A5] owino-money">
                  <span className="text-[20px] align-top mr-0.5 text-[#C8BEB3]">₹</span>
                  +7,500
                </p>
                <p className="mt-1 text-[12px] text-[#C8BEB3]">Owed to you</p>

                <div className="mt-3 pt-3 border-t border-[rgba(245,238,228,0.09)] grid grid-cols-2 gap-3 text-[12px]">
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

              {/* Who owes whom */}
              <div className="rounded-[12px] border border-[rgba(245,238,228,0.1)] bg-[#1F1B17] p-3.5">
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
                      className="flex items-center justify-between rounded-lg bg-[#26211D] px-2.5 py-2 text-[13px]"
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

              {/* Trip bills with icons + payer avatar chip */}
              <div className="rounded-[12px] border border-[rgba(245,238,228,0.1)] bg-[#1F1B17] p-3.5">
                <div className="flex items-center justify-between text-[12px] font-medium text-[#F5F1EB] mb-2.5">
                  <span className="inline-flex items-center gap-1.5">
                    <Receipt className="h-3.5 w-3.5 text-[#9A8E82]" strokeWidth={2} aria-hidden="true" />
                    <span>Trip bills</span>
                  </span>
                  <span className="text-[11px] font-normal text-[#9A8E82] owino-money">₹18,000 total</span>
                </div>
                <div className="divide-y divide-[rgba(245,238,228,0.08)]">
                  {GOA_BILLS.map((bill) => {
                    const payer = GOA_MEMBERS.find((m) => m.id === bill.payerId) ?? GOA_MEMBERS[0];
                    return (
                      <div key={bill.id} className="flex items-center justify-between gap-2.5 py-2 first:pt-0 last:pb-0">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#26211D] border border-[rgba(245,238,228,0.08)]">
                            {getBillIcon(bill.category)}
                          </span>
                          <div className="min-w-0">
                            <p className="text-[13px] font-medium text-[#F5F1EB] truncate">{bill.title}</p>
                            <p className="flex items-center gap-1 text-[11px] text-[#9A8E82] min-w-0">
                              <span
                                className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border text-[8px] font-semibold ${payer.chipClass}`}
                              >
                                {payer.initial}
                              </span>
                              <span className="truncate">Paid by {bill.payerName} · 4 people</span>
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-[13px] font-semibold text-[#F5F1EB] owino-money">
                            {formatINR(bill.amount)}
                          </p>
                          <p className="inline-flex items-center gap-0.5 text-[11px] text-[#9A8E82] owino-money">
                            <ArrowUpRight className="h-3 w-3 text-[#FF7A6B]" strokeWidth={2} aria-hidden="true" />
                            Your share {formatINR(bill.yourShare)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
