'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  PieChart,
  Target,
} from 'lucide-react';

export default function BudgetAndReportsSection() {
  const [revealed, setRevealed] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);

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
      { threshold: 0.2 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="story-plan-export"
      ref={sectionRef}
      aria-labelledby="budget-reports-heading"
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 border-t border-[#394145]/70"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left copy */}
        <div className="lg:col-span-5 space-y-4">
          <div className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#34D399] owino-money">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#087F5B] text-[#F3F4F6] border border-[#10B981]/35 text-[11px]">
              05
            </span>
            <span>Plan &amp; Export</span>
          </div>

          <h2
            id="budget-reports-heading"
            className="text-[30px] sm:text-[36px] lg:text-[42px] font-bold leading-[1.08] tracking-[-0.02em] text-[#F3F4F6]"
          >
            Stay on budget, export real statements.
          </h2>

          <p className="text-[16px] sm:text-[17px] leading-[1.55] text-[#A1A9AD]">
            Track category caps against your real personal share — never inflated by upfront group bills — and download print-ready A4 PDF reports, CSV ledgers, or JSON backups anytime.
          </p>

          <ul className="space-y-2.5 pt-1 text-[15px] text-[#F3F4F6]">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#34D399] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>Category pacing alerts warn before a monthly cap runs over.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="h-5 w-5 text-[#34D399] shrink-0 mt-0.5" strokeWidth={1.9} aria-hidden="true" />
              <span>A4 financial statements format clean headers, page numbers, and INR totals.</span>
            </li>
          </ul>

          <div className="pt-1 flex flex-wrap items-center gap-4 text-[14px]">
            <Link
              href="/reports"
              prefetch={false}
              className="owino-tap-target inline-flex items-center gap-1.5 font-semibold text-[#34D399] hover:underline underline-offset-4"
            >
              <span>Explore Reports &amp; Exports</span>
              <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Right Showcase: Budget Pace Card + Print-Ready A4 Statement Preview */}
        <div
          className={`lg:col-span-7 space-y-4 transition-all duration-500 ease-out ${
            revealed ? 'opacity-100 translate-y-0' : 'opacity-95 translate-y-2'
          }`}
        >
          {/* Budget Cap Showcase Card */}
          <div className="rounded-[14px] bg-[#252B2E] border border-[#394145] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[14px] font-semibold text-[#F3F4F6]">
                <Target className="h-4 w-4 text-[#34D399]" strokeWidth={1.9} aria-hidden="true" />
                <span>Monthly category budgets</span>
              </span>
              <span className="rounded-md bg-[#2D3437] border border-[#394145] px-2 py-0.5 text-[11px] font-medium text-[#A1A9AD]">
                Example
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Budget 1: Food & Dining */}
              <div className="rounded-[10px] bg-[#2D3437] border border-[#394145] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-[#F3F4F6]">Food &amp; Dining</span>
                  <span className="text-[#34D399] font-semibold owino-money">75%</span>
                </div>
                <div className="flex items-baseline justify-between gap-2 text-[12px] text-[#A1A9AD] owino-money">
                  <span>
                    <strong className="text-[#F3F4F6]">₹4,500</strong> / ₹6,000
                  </span>
                  <span>₹1,500 left</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#171A1C] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#10B981] transition-all duration-700 ease-out"
                    style={{ width: revealed ? '75%' : '45%' }}
                  />
                </div>
              </div>

              {/* Budget 2: Trips & Travel */}
              <div className="rounded-[10px] bg-[#2D3437] border border-[#394145] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[13px]">
                  <span className="font-semibold text-[#F3F4F6]">Trips &amp; Stay</span>
                  <span className="text-[#FBBF24] font-semibold owino-money">80%</span>
                </div>
                <div className="flex items-baseline justify-between gap-2 text-[12px] text-[#A1A9AD] owino-money">
                  <span>
                    <strong className="text-[#F3F4F6]">₹12,000</strong> / ₹15,000
                  </span>
                  <span>Alert at 80%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-[#171A1C] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#FBBF24] transition-all duration-700 ease-out"
                    style={{ width: revealed ? '80%' : '50%' }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Print-Ready A4 Financial Report Sheet Preview */}
          <div className="rounded-[14px] bg-[#F3F7F2] text-[#171A1C] border border-[#394145] overflow-hidden shadow-[0_14px_32px_-12px_rgba(0,0,0,0.45)]">
            <div className="h-1.5 w-full bg-[#087F5B]" aria-hidden="true" />
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#171A1C]/15">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#087F5B]">
                    Owino Financial Statement · A4 PDF
                  </p>
                  <p className="text-[15px] font-bold text-[#171A1C]">
                    Goa Trip Summary — Example Report
                  </p>
                </div>
                <span className="rounded bg-[#171A1C]/8 px-2 py-0.5 text-[11px] font-semibold text-[#171A1C]/80">
                  Page 1 of 1
                </span>
              </div>

              <div className="text-[12px] sm:text-[13px] divide-y divide-[#171A1C]/12 owino-money">
                <div className="grid grid-cols-12 pb-1.5 text-[11px] font-semibold text-[#3B554D]">
                  <span className="col-span-6">Description</span>
                  <span className="col-span-3">Payer</span>
                  <span className="col-span-3 text-right">Total</span>
                </div>
                <div className="grid grid-cols-12 py-1.5">
                  <span className="col-span-6 font-medium text-[#171A1C] truncate">Villa booking</span>
                  <span className="col-span-3 text-[#3B554D]">Aarav</span>
                  <span className="col-span-3 text-right font-semibold text-[#171A1C]">₹12,000.00</span>
                </div>
                <div className="grid grid-cols-12 py-1.5">
                  <span className="col-span-6 font-medium text-[#171A1C] truncate">Scooters rental</span>
                  <span className="col-span-3 text-[#3B554D]">Diya</span>
                  <span className="col-span-3 text-right font-semibold text-[#171A1C]">₹2,400.00</span>
                </div>
                <div className="grid grid-cols-12 py-1.5">
                  <span className="col-span-6 font-medium text-[#171A1C] truncate">Seafood dinner</span>
                  <span className="col-span-3 text-[#3B554D]">Kabir</span>
                  <span className="col-span-3 text-right font-semibold text-[#171A1C]">₹3,600.00</span>
                </div>
                <div className="grid grid-cols-12 pt-2 font-bold text-[#065F46]">
                  <span className="col-span-6">Group Total (4 equal shares)</span>
                  <span className="col-span-3 text-[11px] font-semibold text-[#3B554D]">₹4,500 ea</span>
                  <span className="col-span-3 text-right">₹18,000.00</span>
                </div>
              </div>

              <div className="pt-2 border-t border-dashed border-[#171A1C]/20 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-[#3B554D]">
                <span className="inline-flex items-center gap-1 rounded bg-[#087F5B]/12 text-[#065F46] px-2 py-0.5">
                  <FileText className="h-3 w-3" aria-hidden="true" />
                  A4 PDF
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-[#171A1C]/8 px-2 py-0.5">
                  <FileSpreadsheet className="h-3 w-3" aria-hidden="true" />
                  Formula-Safe CSV
                </span>
                <span className="inline-flex items-center gap-1 rounded bg-[#171A1C]/8 px-2 py-0.5">
                  <PieChart className="h-3 w-3" aria-hidden="true" />
                  v1 JSON Backup
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
