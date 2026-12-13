'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Home,
  Palmtree,
  QrCode,
  ShoppingCart,
  Sliders,
  Users,
  Utensils,
} from 'lucide-react';
import FadeInView from '@/components/animation/FadeInView';

export interface SimulatedHeroUser {
  id: string;
  name: string;
  tag: string;
  avatar: string;
  upiId: string;
}

const SIMULATED_HERO_USERS: SimulatedHeroUser[] = [
  {
    id: 'u1',
    name: 'Aarav Mehta',
    tag: '@aarav',
    avatar: 'emerald',
    upiId: 'aarav@okhdfcbank',
  },
  {
    id: 'u2',
    name: 'Diya Patel',
    tag: '@diya',
    avatar: 'indigo',
    upiId: 'diya@okaxis',
  },
  {
    id: 'u3',
    name: 'Kabir Rao',
    tag: '@kabir',
    avatar: 'amber',
    upiId: 'kabir@paytm',
  },
  {
    id: 'u4',
    name: 'Neha Sharma',
    tag: '@neha',
    avatar: 'rose',
    upiId: 'neha@ybl',
  },
  {
    id: 'u5',
    name: 'Rohan Iyer',
    tag: '@rohan',
    avatar: 'emerald',
    upiId: 'rohan@okicici',
  },
  {
    id: 'u6',
    name: 'Ananya Verma',
    tag: '@ananya',
    avatar: 'indigo',
    upiId: 'ananya@okhdfcbank',
  },
];

const AVATAR_TONE_CLASSES: Record<string, string> = {
  emerald: 'bg-[#10B981]/15 border-[#10B981]/35 text-[#34D399]',
  indigo: 'bg-[#818CF8]/15 border-[#818CF8]/35 text-[#818CF8]',
  amber: 'bg-[#FBBF24]/15 border-[#FBBF24]/35 text-[#FBBF24]',
  rose: 'bg-[#FB7185]/15 border-[#FB7185]/35 text-[#FB7185]',
};

const PRESET_BILLS = [
  { label: 'Dinner & Drinks', amount: 3600, icon: Utensils },
  { label: 'Weekend Villa Trip', amount: 16800, icon: Palmtree },
  { label: 'Flat Rent & WiFi', amount: 24000, icon: Home },
  { label: 'Supermarket Groceries', amount: 4800, icon: ShoppingCart },
];

export interface InteractiveSplitPreviewProps {
  onOpenUpiQr: (user: SimulatedHeroUser, amount: number) => void;
}

export default function InteractiveSplitPreview({ onOpenUpiQr }: InteractiveSplitPreviewProps) {
  const [billAmount, setBillAmount] = useState<number>(4800);
  const [memberCount, setMemberCount] = useState<number>(4);
  const [splitMode, setSplitMode] = useState<'EQUAL' | 'PERCENTAGE' | 'SHARES'>('EQUAL');

  const [customPercents] = useState<number[]>([40, 20, 20, 20, 0, 0]);
  const [customShares] = useState<number[]>([2, 1, 1, 1, 1, 1]);

  const calculatedMembers = useMemo(() => {
    const active = SIMULATED_HERO_USERS.slice(0, memberCount);

    if (splitMode === 'EQUAL') {
      const baseShare = Math.floor(billAmount / memberCount);
      const remainder = billAmount - baseShare * memberCount;

      return active.map((m, idx) => {
        const share = baseShare + (idx < remainder ? 1 : 0);
        const isPayer = idx === 0;
        const netOwed = isPayer ? billAmount - share : -share;
        return {
          ...m,
          share,
          netOwed,
          isPayer,
          note: isPayer
            ? `Paid ₹${billAmount.toLocaleString('en-IN')}`
            : `Share ₹${share.toLocaleString('en-IN')}`,
        };
      });
    }

    if (splitMode === 'PERCENTAGE') {
      const relevantPercents = customPercents.slice(0, memberCount);
      const totalPct = relevantPercents.reduce((a, b) => a + b, 0) || 100;
      let runningSum = 0;

      return active.map((m, idx) => {
        const pct = relevantPercents[idx] || 0;
        const isLast = idx === active.length - 1;
        const share = isLast
          ? Math.max(0, billAmount - runningSum)
          : Math.round((billAmount * pct) / totalPct);
        runningSum += share;
        const isPayer = idx === 0;
        const netOwed = isPayer ? billAmount - share : -share;
        return {
          ...m,
          share,
          netOwed,
          isPayer,
          note: `${pct}% share (₹${share.toLocaleString('en-IN')})`,
        };
      });
    }

    const relevantShares = customShares.slice(0, memberCount);
    const totalShares = relevantShares.reduce((a, b) => a + b, 0) || 1;
    let runningSum = 0;

    return active.map((m, idx) => {
      const s = relevantShares[idx] || 1;
      const isLast = idx === active.length - 1;
      const share = isLast
        ? Math.max(0, billAmount - runningSum)
        : Math.round((billAmount * s) / totalShares);
      runningSum += share;
      const isPayer = idx === 0;
      const netOwed = isPayer ? billAmount - share : -share;
      return {
        ...m,
        share,
        netOwed,
        isPayer,
        note: `${s} ${s === 1 ? 'share' : 'shares'} (₹${share.toLocaleString('en-IN')})`,
      };
    });
  }, [billAmount, memberCount, splitMode, customPercents, customShares]);

  return (
    <section className="px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto py-8 sm:py-12 border-t border-white/[0.08]">
      <FadeInView delay={0.1} duration={0.6} distance={24}>
        <div id="simulator" className="scroll-mt-24 text-left">
          <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-6 shadow-[0_24px_64px_-14px_rgba(0,0,0,0.85)]">
            {/* Simulator Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-white/[0.08]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#10B981]/15 border border-[#10B981]/30 text-[#34D399]">
                  <Sliders className="h-4.5 w-4.5" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base sm:text-xl font-bold text-[#F5F5F7]">
                      Interactive Split Simulator
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#10B981]/14 border border-[#10B981]/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#34D399]">
                      Live Preview
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5">
                    Adjust amount, group size, and split logic to test zero-sum share allocation.
                  </p>
                </div>
              </div>

              {/* Split Strategy Switcher */}
              <div className="inline-flex items-center gap-1 rounded-lg bg-[#141418] border border-white/[0.09] p-1 text-xs overflow-x-auto max-w-full">
                {(
                  [
                    { id: 'EQUAL', label: 'Equal' },
                    { id: 'PERCENTAGE', label: 'Percentage' },
                    { id: 'SHARES', label: 'Shares' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setSplitMode(mode.id)}
                    className={`min-h-[36px] px-3.5 rounded-lg font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      splitMode === mode.id
                        ? 'bg-[#10B981] text-[#04110B] font-bold'
                        : 'text-[#A1A1AA] hover:text-[#F5F5F7]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bill Controls Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 my-4 rounded-xl bg-[#141418] border border-white/[0.08] p-3.5 sm:p-4">
              {/* Amount & Presets */}
              <div>
                <label
                  htmlFor="sim-bill-amount"
                  className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA] mb-2"
                >
                  Total Bill Amount (INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-base text-[#34D399]">
                    ₹
                  </span>
                  <input
                    id="sim-bill-amount"
                    type="number"
                    min={10}
                    value={billAmount}
                    onChange={(e) => setBillAmount(Math.max(10, Number(e.target.value) || 0))}
                    className="h-10 sm:h-11 w-full rounded-lg bg-[#0D0D10] border border-white/[0.10] pl-8 pr-4 text-base font-bold font-mono tabular-nums text-[#F5F5F7] focus:outline-none focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20 transition-colors"
                  />
                </div>

                <div className="flex flex-wrap gap-2 mt-3">
                  {PRESET_BILLS.map((preset) => {
                    const Icon = preset.icon;
                    const active = billAmount === preset.amount;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setBillAmount(preset.amount)}
                        className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#34D399]'
                            : 'bg-[#0D0D10] border-white/[0.08] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.16]'
                        }`}
                      >
                        <Icon className="h-3.5 w-3.5 shrink-0" />
                        <span>{preset.label}</span>
                        <span className="font-mono font-semibold text-[#F5F5F7]">
                          ₹{preset.amount.toLocaleString('en-IN')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Member Count Slider */}
              <div className="flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-center mb-2">
                    <label
                      htmlFor="sim-member-count"
                      className="text-[11px] font-bold uppercase tracking-wider text-[#A1A1AA]"
                    >
                      Friends Splitting
                    </label>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#10B981]/12 border border-[#10B981]/30 px-2 py-0.5 text-xs font-bold text-[#34D399] font-mono tabular-nums">
                      {memberCount} Members
                    </span>
                  </div>
                  <input
                    id="sim-member-count"
                    type="range"
                    min={2}
                    max={6}
                    value={memberCount}
                    onChange={(e) => setMemberCount(Number(e.target.value))}
                    className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-[#23232A] accent-[#10B981] my-3"
                  />
                  <div className="flex justify-between text-[11px] font-medium text-[#8A8A94]">
                    <span>2 Friends</span>
                    <span>4 Roommates</span>
                    <span>6 Travelers</span>
                  </div>
                </div>

                <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#0D0D10] border border-white/[0.07] px-3 py-2 text-xs text-[#A1A1AA]">
                  <Users className="h-4 w-4 text-[#818CF8] shrink-0" />
                  <span>Interactive sample profiles demonstrating instant rupee-balanced splits.</span>
                </div>
              </div>
            </div>

            {/* Member Share List */}
            <div className="space-y-2.5">
              <div className="hidden sm:grid grid-cols-12 text-[11px] font-bold uppercase tracking-wider text-[#8A8A94] px-3">
                <span className="col-span-5">Participant</span>
                <span className="col-span-4 text-right">Calculated Share</span>
                <span className="col-span-3 text-right">UPI Settlement</span>
              </div>

              {calculatedMembers.map((member) => (
                <div
                  key={member.id}
                  className="rounded-lg bg-[#141418] border border-white/[0.08] hover:border-white/[0.15] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 sm:w-5/12">
                    <div
                      className={`h-9 w-9 rounded-lg border flex items-center justify-center text-xs font-bold shrink-0 ${
                        AVATAR_TONE_CLASSES[member.avatar] ??
                        AVATAR_TONE_CLASSES.emerald
                      }`}
                    >
                      {member.name
                        .split(' ')
                        .map((part) => part[0])
                        .join('')
                        .slice(0, 2)
                        .toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs sm:text-sm font-bold text-[#F5F5F7] truncate">
                          {member.name}
                        </span>
                        {member.isPayer && (
                          <span className="rounded-md bg-[#10B981]/14 border border-[#10B981]/30 px-1.5 py-0.5 text-[10px] font-bold text-[#34D399] shrink-0">
                            Paid Full
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[#8A8A94] block">{member.note}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 sm:w-7/12">
                    <div className="sm:text-right">
                      <span className="text-sm font-extrabold font-mono tabular-nums text-[#F5F5F7] block">
                        ₹{member.share.toLocaleString('en-IN')}
                      </span>
                      <span
                        className={`text-[11px] font-semibold font-mono tabular-nums ${
                          member.isPayer ? 'text-[#34D399]' : 'text-[#FB7185]'
                        }`}
                      >
                        {member.isPayer
                          ? `Gets back ₹${member.netOwed.toLocaleString('en-IN')}`
                          : `Owes ₹${member.share.toLocaleString('en-IN')}`}
                      </span>
                    </div>

                    <div className="shrink-0">
                      {member.isPayer ? (
                        <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#10B981]/30 bg-[#10B981]/12 px-2.5 text-xs font-bold text-[#34D399]">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Received</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenUpiQr(member, member.share)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#10B981] hover:bg-[#34D399] text-[#04110B] px-3 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          <span>Scan UPI QR</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Summary */}
            <div className="mt-6 pt-4 border-t border-white/[0.08] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-[#A1A1AA]">
              <div className="flex items-center gap-2">
                <Check className="h-4 w-4 text-[#10B981] shrink-0" />
                <span>
                  Zero-sum conserved: shares sum to{' '}
                  <strong className="font-mono tabular-nums text-[#F5F5F7]">
                    ₹{billAmount.toLocaleString('en-IN')}
                  </strong>{' '}
                  with zero rounding drift.
                </span>
              </div>
              <Link
                href="/auth/signup"
                className="inline-flex items-center gap-1 font-bold text-[#34D399] hover:text-[#10B981] hover:underline shrink-0"
              >
                <span>Split real expenses in your account</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </FadeInView>
    </section>
  );
}
