'use client';

import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, PieChart } from 'lucide-react';
import { GOA_MEMBERS, GOA_PER_PERSON, formatINR, type GoaMember } from './goaDemo';

export default function RealSpendSection() {
  const [selectedId, setSelectedId] = useState<GoaMember['id']>('aarav');
  const [revealed, setRevealed] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);

  const active = GOA_MEMBERS.find((m) => m.id === selectedId) ?? GOA_MEMBERS[0];
  const isCreditor = active.deltaAmount > 0;
  const maxReference = isCreditor ? active.paid : GOA_PER_PERSON;
  const spendScale = maxReference > 0 ? Math.min(1, active.realSpend / maxReference) : 0;
  const deltaScale = maxReference > 0 ? Math.min(1, Math.abs(active.deltaAmount) / maxReference) : 0;

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced || typeof IntersectionObserver === 'undefined') {
      setRevealed(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="story-real-spend"
      ref={sectionRef}
      aria-labelledby="real-spend-heading"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 border-t border-[rgba(243,244,246,0.08)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Copy column first on mobile, right on desktop */}
        <div className="order-1 lg:order-2 lg:col-span-6 space-y-4">
          <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#34D399] owino-money">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#087F5B] text-[#F3F4F6] border border-[#10B981]/35 text-[11px]">
              03
            </span>
            <span>Real Spend</span>
          </div>

          <h2
            id="real-spend-heading"
            className="text-[30px] sm:text-[36px] lg:text-[42px] font-bold leading-[1.08] tracking-[-0.02em] text-[#F3F4F6]"
          >
            You paid ₹12,000. You spent ₹4,500.
          </h2>

          <p className="text-[16px] sm:text-[17px] leading-[1.55] text-[#A1A9AD] max-w-[46ch]">
            Paying upfront for a group makes your bank outflow look much higher than your real budget. Owino separates your personal share from what friends still owe you back.
          </p>

          <ul className="space-y-2.5 pt-1 text-[15px] text-[#F3F4F6]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#34D399] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Tracks each person&apos;s share independently of who swiped their card.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#34D399] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Keeps reimbursements from distorting your monthly spending totals.</span>
            </li>
          </ul>
        </div>

        {/* Inside-the-app Personal Spending phone/card frame */}
        <div className="order-2 lg:order-1 lg:col-span-6 flex justify-center lg:justify-start">
          <div className="owino-phone-frame w-full max-w-[380px] p-3">
            {/* Phone top bar */}
            <div className="flex items-center justify-between px-2.5 pb-2.5 pt-1 text-[12px]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#F3F4F6]">
                <PieChart className="h-3.5 w-3.5 text-[#34D399]" strokeWidth={1.9} aria-hidden="true" />
                <span>Personal spending</span>
              </span>
              <span className="rounded-md bg-[#252B2E] border border-[rgba(243,244,246,0.12)] px-2 py-0.5 text-[11px] font-medium text-[#A1A9AD]">
                Example
              </span>
            </div>

            <div className="space-y-3">
              {/* Switcher for Aarav, Diya, Kabir, Neha */}
              <div
                role="group"
                aria-label="Switch Goa trip member"
                className="grid grid-cols-4 gap-1 rounded-[10px] bg-[#2D3437] p-1 border border-[rgba(243,244,246,0.09)]"
              >
                {GOA_MEMBERS.map((member) => {
                  const isSelected = member.id === active.id;
                  return (
                    <button
                      key={member.id}
                      type="button"
                      onClick={() => setSelectedId(member.id)}
                      className={`owino-tap-target rounded-[8px] px-1 text-[12px] font-medium transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#252B2E] text-[#F3F4F6] border border-[rgba(16,185,129,0.35)]'
                          : 'text-[#778187] hover:text-[#F3F4F6] border border-transparent'
                      }`}
                    >
                      {member.name}
                    </button>
                  );
                })}
              </div>

              {/* Member spending summary card */}
              <div
                aria-live="polite"
                className="rounded-[14px] border border-[rgba(243,244,246,0.12)] bg-[#2D3437] p-4 space-y-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-[12px] font-semibold ${active.chipClass}`}
                    >
                      {active.initial}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[14px] font-semibold text-[#F3F4F6] truncate">
                        {active.name} · Goa trip
                      </p>
                      <p className="text-[11px] text-[#778187]">Equal split across 4 friends</p>
                    </div>
                  </div>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold owino-money shrink-0 ${
                      isCreditor
                        ? 'bg-[#34D399]/14 text-[#34D399] border border-[#10B981]/30'
                        : 'bg-[#F87171]/14 text-[#FCA5A5] border border-[#F87171]/30'
                    }`}
                  >
                    {isCreditor ? '+' : ''}
                    {formatINR(active.deltaAmount)}
                  </span>
                </div>

                {/* 3 metric strip */}
                <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#343C40] p-3 text-[12px]">
                  <div>
                    <span className="block text-[11px] text-[#778187]">Paid</span>
                    <span className="font-semibold text-[#F3F4F6] owino-money">
                      {formatINR(active.paid)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#778187]">Real spend</span>
                    <span className="font-semibold text-[#F3F4F6] owino-money">
                      {formatINR(active.realSpend)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#778187] truncate">
                      {isCreditor ? 'Coming back' : 'To pay'}
                    </span>
                    <span
                      className={`font-semibold owino-money ${
                        isCreditor ? 'text-[#34D399]' : 'text-[#F87171]'
                      }`}
                    >
                      {isCreditor ? '+' : ''}
                      {formatINR(active.deltaAmount)}
                    </span>
                  </div>
                </div>

                {/* Clean horizontal bar using transform scaleX only */}
                <div className="space-y-2.5">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-[#A1A9AD]">Your real spend</span>
                      <span className="font-semibold text-[#F3F4F6] owino-money">
                        {formatINR(active.realSpend)}
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-md bg-[#171A1C] overflow-hidden border border-[rgba(243,244,246,0.08)]">
                      <div
                        className="h-full w-full origin-left rounded-md bg-[#F3F4F6] transition-transform duration-500 ease-out"
                        style={{
                          transform: `scaleX(${revealed ? spendScale : 0.04})`,
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="text-[#A1A9AD]">{active.deltaLabel}</span>
                      <span
                        className={`font-semibold owino-money ${
                          isCreditor ? 'text-[#34D399]' : 'text-[#F87171]'
                        }`}
                      >
                        {isCreditor ? '+' : ''}
                        {formatINR(active.deltaAmount)}
                      </span>
                    </div>
                    <div className="h-3 w-full rounded-md bg-[#171A1C] overflow-hidden border border-[rgba(243,244,246,0.08)]">
                      <div
                        className={`h-full w-full origin-left rounded-md transition-transform duration-500 ease-out ${
                          isCreditor ? 'bg-[#34D399]' : 'bg-[#F87171]'
                        }`}
                        style={{
                          transform: `scaleX(${revealed ? deltaScale : 0.04})`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <p className="pt-2 border-t border-[rgba(243,244,246,0.08)] text-[13px] leading-[1.45] text-[#A1A9AD]">
                  {active.note}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
