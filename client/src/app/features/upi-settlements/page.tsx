'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, QrCode, ShieldCheck, Smartphone, Zap } from 'lucide-react';
import MarketingLayout from '@/components/layout/MarketingLayout';

export default function UpiSettlementsFeaturePage() {
  return (
    <MarketingLayout>
      <div className="space-y-8 sm:space-y-10 max-w-4xl mx-auto">
        <div className="text-center space-y-3 pt-1">
          <div className="inline-flex items-center gap-2 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-3 py-1 text-xs font-semibold text-[#34D399]">
            <QrCode className="h-3.5 w-3.5" />
            <span>Direct Peer-to-Peer UPI</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#F5F5F7]">
            Dynamic UPI 2.0 Settlement.
            <br />
            <span className="text-[#A1A1AA]">Scan. Tap. Debt Settled.</span>
          </h1>
          <p className="text-sm sm:text-base text-[#A1A1AA] leading-relaxed max-w-2xl mx-auto">
            Skip copying UPI IDs or typing amounts manually. Owino generates dynamic Bharat UPI QR codes pre-filled with the exact simplified settlement amount.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {[
            {
              icon: Smartphone,
              title: 'All Indian UPI Apps',
              desc: 'Works natively with Google Pay, PhonePe, Paytm, BHIM, CRED, Amazon Pay, and bank UPI apps.',
            },
            {
              icon: Zap,
              title: 'Exact Amount Pre-Filled',
              desc: 'Encodes the payee’s VPA, reference note, and exact rupee balance so there are zero typos.',
            },
            {
              icon: ShieldCheck,
              title: 'Mutual Confirmation',
              desc: 'Record the settlement and confirm payment status on both sides to update balances immediately.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-5 space-y-2.5"
              >
                <Icon className="h-6 w-6 text-[#34D399]" />
                <h2 className="text-base font-bold text-[#F5F5F7]">{card.title}</h2>
                <p className="text-xs text-[#A1A1AA] leading-relaxed">{card.desc}</p>
              </div>
            );
          })}
        </div>

        <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="text-base sm:text-lg font-bold text-[#F5F5F7]">Try Dynamic UPI QR Settlements</h3>
            <p className="text-xs text-[#A1A1AA]">
              Test the interactive QR modal on the home simulator or create a free group ledger.
            </p>
          </div>
          <Link
            href="/auth/signup"
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-5 text-sm font-bold shrink-0 transition-colors"
          >
            <span>Start Splitting with UPI</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </MarketingLayout>
  );
}
