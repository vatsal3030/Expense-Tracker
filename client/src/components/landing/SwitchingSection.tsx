import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, FileSpreadsheet, Users } from 'lucide-react';

const MIGRATION_STEPS = [
  {
    num: '1',
    icon: FileSpreadsheet,
    title: 'Export CSV from Splitwise',
    body: 'Download any active or finished group CSV straight from Splitwise.',
  },
  {
    num: '2',
    icon: Users,
    title: 'Match members and preview',
    body: 'Pick yourself, link Owino friends, or keep anyone as a placeholder until they join.',
  },
  {
    num: '3',
    icon: CheckCircle2,
    title: 'Verify totals and import',
    body: 'Check total spend and net balances before saving the history into a group.',
  },
] as const;

export default function SwitchingSection() {
  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20 lg:py-24 border-t border-[rgba(245,238,228,0.08)]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div className="space-y-2 max-w-[46ch]">
          <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F5F1EB]">
            Bring your history.
          </h2>
          <p className="text-[16px] sm:text-[17px] text-[#C8BEB3]">
            Move an existing Splitwise group over in three clear steps with your CSV file.
          </p>
        </div>

        <Link
          href="/settings/migration/splitwise"
          prefetch={false}
          className="inline-flex owino-tap-target items-center gap-2 px-4 rounded-[10px] border border-[rgba(245,238,228,0.2)] text-[15px] font-medium text-[#F5F1EB] hover:border-[#3AE0A5]/50 hover:text-[#3AE0A5] transition-colors self-start sm:self-auto"
        >
          <span>Open CSV importer</span>
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>

      {/* Inside-the-app import preview bar */}
      <div className="rounded-[14px] bg-[#1A1613] border border-[rgba(245,238,228,0.12)] p-4 sm:p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1F1B17] border border-[rgba(58,224,165,0.28)] text-[#3AE0A5]">
            <FileSpreadsheet className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-[14px] font-semibold text-[#F5F1EB] truncate">
              goa-trip-export.csv
            </p>
            <p className="text-[12px] text-[#9A8E82] truncate">
              4 members matched · 3 bills parsed · Totals verified
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-md bg-[#1F1B17] border border-[rgba(58,224,165,0.3)] px-2.5 py-1 text-[12px] font-medium text-[#3AE0A5] self-start sm:self-auto shrink-0">
          <CheckCircle2 className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          <span>Example preview</span>
        </span>
      </div>

      <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
        {MIGRATION_STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <li
              key={step.num}
              className="pt-4 border-t border-[rgba(245,238,228,0.16)] space-y-2"
            >
              <div className="flex items-center gap-2 text-[#3AE0A5]">
                <Icon className="h-4.5 w-4.5 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                <span className="text-[13px] font-semibold owino-money">Step {step.num}</span>
              </div>
              <h3 className="text-[18px] font-semibold text-[#F5F1EB]">
                {step.title}
              </h3>
              <p className="text-[15px] leading-[1.5] text-[#C8BEB3]">
                {step.body}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
