'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CloudUpload,
  GitFork,
  QrCode,
  Receipt,
  Sparkles,
} from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

const FEATURE_MODULES = [
  {
    title: 'Greedy DAG Debt Simplification',
    desc: 'Reduce multi-party circular IOUs by up to 70% while guaranteeing zero-sum balance conservation.',
    href: '/features/debt-simplification',
    icon: GitFork,
  },
  {
    title: 'Dynamic UPI 2.0 QR Settlements',
    desc: 'Generate instant NPCI-compliant UPI QR codes pre-filled with payee VPA and exact net balance.',
    href: '/features/upi-settlements',
    icon: QrCode,
  },
  {
    title: '1-Click Splitwise CSV Migration',
    desc: 'Import historical group expenses and participant balances from Splitwise CSV exports.',
    href: '/features/splitwise-migration',
    icon: CloudUpload,
  },
  {
    title: 'Itemized Bill Splitter',
    desc: 'Split restaurant bills item by item with shared taxes and tips cleanly allocated.',
    href: '/expenses/split-bill',
    icon: Receipt,
  },
];

export default function FeaturesHubPage() {
  return (
    <MarketingLayout>
      <div className="space-y-12 max-w-5xl mx-auto">
        <div className="text-center space-y-4 pt-2">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#10B981]/12 border border-[#10B981]/30 px-3.5 py-1 text-xs font-semibold text-[#34D399]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Platform Capabilities</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F5F5F7]">
            Built for Shared Financial Clarity.
          </h1>
          <p className="text-sm sm:text-base text-[#A1A1AA] max-w-2xl mx-auto">
            Explore Owino’s core modules for group expense splitting, debt simplification, direct UPI settlements, and personal True Spend tracking.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {FEATURE_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.href}
                href={mod.href}
                className="group rounded-xl bg-[#0D0D10] border border-white/[0.09] hover:border-[#10B981]/40 p-5 flex flex-col justify-between gap-3.5 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-lg font-bold text-[#F5F5F7] group-hover:text-[#34D399] transition-colors">
                    {mod.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">{mod.desc}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#34D399]">
                  <span>Explore module</span>
                  <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </MarketingLayout>
  );
}
