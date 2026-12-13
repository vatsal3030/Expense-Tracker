'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, CloudUpload } from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

export default function SplitwiseMigrationFeaturePage() {
  return (
    <MarketingLayout>
      <div className="space-y-8 sm:space-y-10 max-w-4xl mx-auto">
        <div className="text-center space-y-3 pt-1">
          <div className="inline-flex items-center gap-2 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-semibold text-[#34D399]">
            <CloudUpload className="h-3.5 w-3.5" />
            <span>Zero Data Loss CSV Migration</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F5F5F7]">
            Migrate from Splitwise.
            <br />
            <span className="text-[#A1A1AA]">Bring Your Expenses &amp; Balances.</span>
          </h1>
          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed max-w-2xl mx-auto">
            Export your group CSV from Splitwise, upload it to Owino, and map group participants in seconds.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {[
            {
              step: '1',
              title: 'Export from Splitwise',
              desc: 'Open your Splitwise group settings and export the ledger as a CSV file.',
            },
            {
              step: '2',
              title: 'Upload to Owino',
              desc: 'Open Settings > Import Splitwise in Owino and select your exported CSV file.',
            },
            {
              step: '3',
              title: 'Map & Import',
              desc: 'Confirm which participant is you. Owino maps members and imports historical bills cleanly.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-5 space-y-2.5"
            >
              <div className="w-8 h-8 rounded-lg bg-[#10B981]/15 text-[#34D399] font-extrabold flex items-center justify-center text-sm border border-[#10B981]/30">
                {item.step}
              </div>
              <h3 className="text-base font-bold text-[#F5F5F7]">{item.title}</h3>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-6 space-y-3.5">
          <h2 className="text-lg font-bold text-[#F5F5F7]">Reliable Bulk CSV Import</h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-[#D4D4D8]">
            {[
              'Handles multi-year expense CSV histories',
              'Chunked batch inserts prevent request timeouts',
              'Idempotent checks prevent duplicate entries',
              'Original transaction dates and categories preserved',
            ].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#10B981] shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="text-center pt-1">
          <Link
            href="/auth/signup"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-6 text-sm font-bold shadow-[0_0_24px_-4px_rgba(16,185,129,0.45)] transition-colors"
          >
            <span>Start Free Import Now</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </MarketingLayout>
  );
}
