'use client';

import React from 'react';
import { CheckCircle2, Wallet } from 'lucide-react';
import CategoryIcon from '@/components/common/CategoryIcon';

export default function AuthPreviewCard() {
  const sampleExpenses = [
    { title: 'Dinner with Friends', category: 'FOOD', amount: '₹1,200', role: 'You lent', positive: true },
    { title: 'Apartment Utilities', category: 'UTILITIES', amount: '₹450', role: 'You owe', positive: false },
    { title: 'Weekend Roadtrip', category: 'TRAVEL', amount: '₹600', role: 'You lent', positive: true },
  ];

  return (
    <div className="w-full max-w-[440px] relative z-10">
      <div className="flex justify-end mb-2">
        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.10] text-[10px] font-bold uppercase tracking-wider text-[#A1A1AA]">
          Sample Ledger
        </span>
      </div>

      <div className="rounded-xl bg-[#0D0D10] border border-white/[0.10] p-4 sm:p-5 shadow-[0_20px_48px_-12px_rgba(0,0,0,0.75)]">
        <div className="flex items-start justify-between mb-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8A8A94]">
              Net Balance
            </p>
            <p className="text-2xl sm:text-3xl font-extrabold tabular-nums tracking-tight text-[#34D399] mt-0.5">
              +₹4,250
            </p>
          </div>
          <div className="h-9 w-9 rounded-lg bg-[#141418] border border-white/[0.10] flex items-center justify-center text-[#F5F5F7]">
            <Wallet className="h-4 w-4 text-[#34D399]" />
          </div>
        </div>

        <div className="flex items-center gap-2 mb-4">
          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 text-[11px] font-semibold text-[#34D399]">
            You are owed
          </span>
          <span className="text-xs text-[#8A8A94]">Across 3 active groups</span>
        </div>

        <p className="text-[10px] font-bold uppercase tracking-wider text-[#8A8A94] mb-2">
          Recent Activity
        </p>

        <div className="space-y-1.5">
          {sampleExpenses.map((exp, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between gap-3 rounded-lg bg-[#141418] border border-white/[0.07] px-3 py-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="h-8 w-8 rounded-lg bg-[#0D0D10] border border-white/[0.08] flex items-center justify-center shrink-0">
                  <CategoryIcon category={exp.category} size={15} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#F5F5F7] truncate">{exp.title}</p>
                  <p className="text-[11px] text-[#8A8A94]">{exp.role}</p>
                </div>
              </div>
              <span
                className={`text-xs font-bold tabular-nums shrink-0 ${
                  exp.positive ? 'text-[#34D399]' : 'text-[#FB7185]'
                }`}
              >
                {exp.positive ? `+${exp.amount}` : `−${exp.amount}`}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 pt-3 border-t border-white/[0.08] flex items-center justify-between text-[11px] text-[#8A8A94]">
          <span>Instant UPI QR Settlements</span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#F5F5F7]">
            <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" />
            <span>∑ = ₹0 Verified</span>
          </span>
        </div>
      </div>
    </div>
  );
}
