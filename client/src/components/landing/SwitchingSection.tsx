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
    body: 'Pick yourself, link existing Owino friends, or keep anyone as a placeholder until they join.',
  },
  {
    num: '3',
    icon: CheckCircle2,
    title: 'Verify totals and import',
    body: 'Confirm total spend and net balances before saving the history into a group.',
  },
] as const;

export default function SwitchingSection() {
  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-[72px] lg:py-24 border-t border-[#F3F7F2]/10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
        <div className="space-y-2 max-w-[46ch]">
          <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F3F7F2]">
            Switching from Splitwise?
          </h2>
          <p className="text-[16px] sm:text-[18px] text-[#CDE0D8]">
            Bring an existing group over in three clear steps using your CSV file.
          </p>
        </div>

        <Link
          href="/settings/migration/splitwise"
          prefetch={false}
          className="inline-flex owino-tap-target items-center gap-2 px-4 rounded-[10px] border border-[#F3F7F2]/25 text-[15px] font-medium text-[#F3F7F2] hover:border-[#2FD39A] hover:text-[#2FD39A] transition-colors self-start sm:self-auto"
        >
          <span>Open CSV importer</span>
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>

      <ol className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
        {MIGRATION_STEPS.map((step) => {
          const Icon = step.icon;
          return (
            <li
              key={step.num}
              className="pt-4 border-t border-[#F3F7F2]/20 space-y-2.5"
            >
              <div className="flex items-center gap-2.5 text-[#2FD39A]">
                <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-[14px] font-semibold">Step {step.num}</span>
              </div>
              <h3 className="text-[19px] font-semibold text-[#F3F7F2]">
                {step.title}
              </h3>
              <p className="text-[16px] leading-[1.5] text-[#CDE0D8]">
                {step.body}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
