import React from 'react';
import { ArrowDownLeft, ArrowUpRight, CheckCircle2, Receipt, Wallet } from 'lucide-react';

/**
 * Honestly labeled phone-frame preview of the real Ink & Ledger app screen
 * using the same Goa trip example numbers used across the landing page.
 */
export default function AppPreviewSection() {
  const recentRows = [
    { title: 'Villa booking', meta: 'Paid by Aarav · 4 people', amount: '₹12,000', share: 'Your share ₹3,000' },
    { title: 'Scooters', meta: 'Paid by Diya · 4 people', amount: '₹2,400', share: 'Your share ₹600' },
    { title: 'Dinner', meta: 'Paid by Kabir · 4 people', amount: '₹3,600', share: 'Your share ₹900' },
  ];

  const payouts = [
    { from: 'Neha', amount: '₹4,500' },
    { from: 'Diya', amount: '₹2,100' },
    { from: 'Kabir', amount: '₹900' },
  ];

  return (
    <section
      id="inside-app"
      aria-labelledby="app-preview-heading"
      className="py-12 md:py-[72px] lg:py-24 px-4"
    >
      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
        <div className="lg:col-span-6 space-y-4">
          <h2
            id="app-preview-heading"
            className="text-[30px] sm:text-[36px] lg:text-[42px] font-bold leading-[1.08] tracking-[-0.02em] text-[#F3F7F2]"
          >
            What it looks like inside the app
          </h2>
          <p className="text-base sm:text-[17px] text-[#CDE0D8] leading-relaxed max-w-md">
            Same ink-green workspace on desktop and phone. One headline balance, your real personal share, and clear UPI settlement rows without clutter.
          </p>
          <p className="text-[13px] text-[#8A978F]">
            Example preview for Aarav using the Goa trip numbers on this page (₹18,000 total, ₹4,500 each).
          </p>
          <ul className="space-y-2.5 pt-2 text-[15px] text-[#F3F7F2]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#2FD39A] shrink-0 mt-0.5" strokeWidth={2} />
              <span>Your real spend stays neutral so money spent never looks like money earned.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#2FD39A] shrink-0 mt-0.5" strokeWidth={2} />
              <span>Mint marks money coming back to you; coral marks what you owe.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-[#2FD39A] shrink-0 mt-0.5" strokeWidth={2} />
              <span>Confirmed settlements land on paper receipts with a clear Settled mark.</span>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-6 flex justify-center lg:justify-end">
          <div
            role="img"
            aria-label="Example mobile app screen preview showing Aarav's Goa trip balance of plus ₹7,500 owed to him, real spend of ₹4,500, and three incoming payments"
            className="w-full max-w-[340px] rounded-[28px] border border-[rgba(232,245,238,0.16)] bg-[#060A08] p-3 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)]"
          >
            {/* Status notch bar */}
            <div className="flex items-center justify-between px-3 pb-3 pt-1 text-[12px] text-[#8A978F]">
              <span className="font-semibold text-[#F2F7F4]">Owino</span>
              <span className="rounded-md bg-[#111915] border border-[rgba(232,245,238,0.10)] px-2 py-0.5 text-[11px] text-[#B6C2BB]">
                Example
              </span>
            </div>

            <div className="space-y-3">
              {/* Hero balance card */}
              <div
                className="rounded-[14px] border border-[rgba(232,245,238,0.12)] p-4"
                style={{
                  background:
                    'radial-gradient(280px 140px at 0% 0%, rgba(47,211,154,0.16), transparent 72%), #0B110E',
                }}
              >
                <div className="flex items-center gap-1.5 text-[12px] text-[#B6C2BB]">
                  <Wallet className="w-3.5 h-3.5 text-[#2FD39A]" strokeWidth={2} />
                  <span>Goa trip · In this group</span>
                </div>
                <p className="mt-1.5 text-[32px] font-bold leading-none tracking-[-0.02em] text-[#2FD39A] owino-money">
                  <span className="text-[20px] align-top mr-0.5 text-[#B6C2BB]">₹</span>
                  +7,500
                </p>
                <p className="mt-1 text-[12px] text-[#B6C2BB]">Owed to you</p>

                <div className="mt-3 pt-3 border-t border-[rgba(232,245,238,0.08)] grid grid-cols-2 gap-2 text-[12px]">
                  <div>
                    <span className="block text-[#8A978F]">You paid</span>
                    <span className="font-semibold text-[#F2F7F4] owino-money">₹12,000</span>
                  </div>
                  <div>
                    <span className="block text-[#8A978F]">Your real spend</span>
                    <span className="font-semibold text-[#F2F7F4] owino-money">₹4,500</span>
                  </div>
                </div>
              </div>

              {/* 3 simplified payments */}
              <div className="rounded-[12px] border border-[rgba(232,245,238,0.10)] bg-[#0B110E] p-3.5">
                <div className="flex items-center justify-between text-[12px] text-[#B6C2BB] mb-2">
                  <span className="font-medium text-[#F2F7F4]">3 payments to Aarav</span>
                  <span className="inline-flex items-center gap-0.5 text-[#2FD39A]">
                    <ArrowDownLeft className="w-3.5 h-3.5" strokeWidth={2} />
                    Incoming
                  </span>
                </div>
                <div className="space-y-1.5">
                  {payouts.map((p) => (
                    <div
                      key={p.from}
                      className="flex items-center justify-between rounded-lg bg-[#111915] px-2.5 py-2 text-[13px]"
                    >
                      <span className="text-[#F2F7F4] font-medium">{p.from} pays you</span>
                      <span className="font-semibold text-[#2FD39A] owino-money">{p.amount}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recent expenses */}
              <div className="rounded-[12px] border border-[rgba(232,245,238,0.10)] bg-[#0B110E] p-3.5">
                <div className="flex items-center gap-1.5 text-[12px] font-medium text-[#F2F7F4] mb-2">
                  <Receipt className="w-3.5 h-3.5 text-[#8A978F]" strokeWidth={2} />
                  <span>Trip bills</span>
                </div>
                <div className="divide-y divide-[rgba(232,245,238,0.07)]">
                  {recentRows.map((row) => (
                    <div key={row.title} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-[#F2F7F4] truncate">{row.title}</p>
                        <p className="text-[11px] text-[#8A978F] truncate">{row.meta}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-[13px] font-semibold text-[#F2F7F4] owino-money">{row.amount}</p>
                        <p className="inline-flex items-center gap-0.5 text-[11px] text-[#8A978F] owino-money">
                          <ArrowUpRight className="w-3 h-3 text-[#FF7A6B]" strokeWidth={2} />
                          {row.share}
                        </p>
                      </div>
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
