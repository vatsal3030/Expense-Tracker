'use client';

import React, { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, CheckCircle2, FileSpreadsheet, Gauge, Sparkles } from 'lucide-react';

interface Scenario {
  id: 'flatmates' | 'goa' | 'team';
  label: string;
  outflow: number;
  fronted: number;
  incurred: number;
  dailyPulseLimit: number;
  dailyPace: number;
  csvRows: number;
  transfersCut: string;
}

const SCENARIOS: Scenario[] = [
  {
    id: 'flatmates',
    label: 'Flatmates Monthly',
    outflow: 38400,
    fronted: 21600,
    incurred: 4200,
    dailyPulseLimit: 1450,
    dailyPace: 910,
    csvRows: 42,
    transfersCut: '8 -> 2 UPI QRs',
  },
  {
    id: 'goa',
    label: 'Goa Group Trip',
    outflow: 29500,
    fronted: 19800,
    incurred: 2100,
    dailyPulseLimit: 1800,
    dailyPace: 1240,
    csvRows: 64,
    transfersCut: '14 -> 3 UPI QRs',
  },
  {
    id: 'team',
    label: 'Offsite & Dining',
    outflow: 18200,
    fronted: 13400,
    incurred: 950,
    dailyPulseLimit: 1100,
    dailyPace: 680,
    csvRows: 19,
    transfersCut: '6 -> 1 UPI QR',
  },
];

export default function TrueSpendFlowDemo() {
  const [selectedId, setSelectedId] = useState<Scenario['id']>('flatmates');
  const scenario = SCENARIOS.find((s) => s.id === selectedId) ?? SCENARIOS[0];

  const trueSpend = scenario.outflow - scenario.fronted + scenario.incurred;
  const frontedPct = Math.round((scenario.fronted / scenario.outflow) * 100);
  const netRatioPct = Math.min(100, Math.round((trueSpend / scenario.outflow) * 100));
  const pacePct = Math.min(100, Math.round((scenario.dailyPace / scenario.dailyPulseLimit) * 100));

  return (
    <section
      id="true-spend"
      className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto border-t border-white/[0.08]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>True Spend vs. Raw Bank Debits</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F5F7] mt-2.5">
            Stop confusing fronted bills with personal spending.
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
            When you pay rent or trip bookings upfront, your bank balance drops—but friends owe most of it back. Owino computes your net True Personal Spend automatically.
          </p>
        </div>

        {/* Scenario Switcher */}
        <div className="inline-flex items-center p-1 rounded-lg bg-[#0D0D10] border border-white/[0.09] text-xs w-fit max-w-full overflow-x-auto">
          {SCENARIOS.map((item) => {
            const active = item.id === scenario.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#10B981] text-[#04110B] font-bold'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Waterfall Card */}
        <div className="lg:col-span-7 rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3 pb-3.5 border-b border-white/[0.08]">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A8A94]">
                Net Personal True Spend
              </p>
              <p className="text-3xl sm:text-4xl font-extrabold font-mono tabular-nums text-[#F5F5F7] mt-0.5">
                ₹{trueSpend.toLocaleString('en-IN')}
              </p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-2.5 py-1 text-xs font-semibold text-[#34D399]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{frontedPct}% fronted is owed back</span>
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div className="rounded-lg bg-[#141418] border border-white/[0.07] p-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[#D4D4D8] font-medium">
                  <ArrowUpRight className="h-3.5 w-3.5 text-[#FBBF24]" />
                  <span>Total money paid out of bank</span>
                </span>
                <span className="font-mono font-bold tabular-nums text-[#F5F5F7]">
                  ₹{scenario.outflow.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                <div className="h-full w-full rounded-full bg-[#FBBF24]/80" />
              </div>
            </div>

            <div className="rounded-lg bg-[#141418] border border-white/[0.07] p-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[#34D399] font-medium">
                  <ArrowDownRight className="h-3.5 w-3.5" />
                  <span>Minus fronted group shares owed to you</span>
                </span>
                <span className="font-mono font-bold tabular-nums text-[#34D399]">
                  −₹{scenario.fronted.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                  style={{ width: `${frontedPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-lg bg-[#141418] border border-[#10B981]/30 p-3">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[#F5F5F7] font-semibold">
                  Plus shares friends covered for you (+₹{scenario.incurred.toLocaleString('en-IN')})
                </span>
                <span className="font-mono font-extrabold tabular-nums text-[#34D399]">
                  ₹{trueSpend.toLocaleString('en-IN')} Net
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-all duration-300"
                  style={{ width: `${netRatioPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Stack: Daily Pulse + Instant Splitwise CSV Proof */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-5 space-y-3 flex-1">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#F5F5F7] flex items-center gap-1.5">
                <Gauge className="h-4 w-4 text-[#34D399]" />
                <span>Safe-to-Spend Daily Pulse</span>
              </span>
              <span className="rounded-md bg-[#10B981]/14 border border-[#10B981]/30 px-2 py-0.5 text-[10px] font-bold text-[#34D399]">
                On Track
              </span>
            </div>

            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-2xl font-extrabold font-mono tabular-nums text-[#34D399]">
                  ₹{scenario.dailyPace.toLocaleString('en-IN')}
                </span>
                <span className="text-xs text-[#8A8A94] ml-1.5">
                  / ₹{scenario.dailyPulseLimit.toLocaleString('en-IN')} daily allowance
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-[#D4D4D8]">{pacePct}%</span>
            </div>

            <div className="h-2 rounded-full bg-white/[0.07] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#10B981] transition-all duration-300"
                style={{ width: `${pacePct}%` }}
              />
            </div>

            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Reserve fixed rent and savings first — Owino computes your real daily runway automatically.
            </p>
          </div>

          <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#F5F5F7] flex items-center gap-1.5">
                <FileSpreadsheet className="h-4 w-4 text-[#818CF8]" />
                <span>Migration &amp; Settlement Speed</span>
              </span>
              <span className="font-mono text-[11px] font-bold text-[#34D399]">
                {scenario.transfersCut}
              </span>
            </div>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Import <strong className="text-[#F5F5F7] font-mono">{scenario.csvRows} rows</strong> from Splitwise CSV cleanly in one step with idempotent duplicate checks and UTF-8 Excel-ready CSV/JSON/Print exports.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
