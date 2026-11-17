'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Flame,
  Coffee,
  Repeat,
  ArrowRight,
  TrendingUp,
  ShieldCheck,
  ChevronRight,
} from 'lucide-react';
import { importApi } from '@/lib/api';
import { formatINR } from '@/lib/utils';
import { haptic } from '@/components/feedback/haptic';

interface LeakData {
  microLeaks: Array<{
    merchant: string;
    totalAmount: string;
    count: number;
    category: string;
    averageAmount: string;
  }>;
  potentialSubscriptions: Array<{
    merchant: string;
    amount: string;
    category: string;
    occurrences: number;
  }>;
  totalLeakDrain: string;
}

export default function LeakFinderCard() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<LeakData | null>(null);

  useEffect(() => {
    async function loadLeaks() {
      try {
        const res = await importApi.getLeaks();
        if (res.data?.data) {
          setData(res.data.data);
        }
      } catch (err) {
        // Soft fallback
      } finally {
        setLoading(false);
      }
    }
    loadLeaks();
  }, []);

  if (loading) {
    return (
      <div className="glass-t2 p-5 rounded-3xl animate-pulse min-h-[120px] flex flex-col gap-2">
        <div className="h-4 w-36 bg-white/10 rounded-md" />
        <div className="h-6 w-28 bg-white/10 rounded-md" />
      </div>
    );
  }

  const hasLeaks =
    data &&
    (data.microLeaks.length > 0 || data.potentialSubscriptions.length > 0);

  if (!hasLeaks) {
    return (
      <div className="glass-t2 p-5 rounded-3xl border border-white/[0.06] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white tracking-tight">Zero Spending Leaks Detected</h4>
            <p className="text-[11px] text-[#7A859C]">
              No repetitive micro-transactions or hidden subscriptions draining your account.
            </p>
          </div>
        </div>

        <Link
          href="/settings/import"
          className="text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1 shrink-0"
        >
          Import Statement <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <div className="glass-t2 p-5 rounded-3xl border border-amber-500/20 shadow-[0_0_24px_rgba(245,158,11,0.06)] flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4" />
          </span>
          <div>
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Leak Finder • Micro-drains
            </h3>
            <p className="text-[11px] text-[#A3ADC2]">
              ₹{Math.round(parseFloat(data.totalLeakDrain)).toLocaleString('en-IN')} quietly drained this month
            </p>
          </div>
        </div>

        <Link
          href="/settings/import"
          onClick={() => haptic('light')}
          className="px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-slate-200 flex items-center gap-1 transition-all"
        >
          <span>Statement Audit</span>
          <ChevronRight className="w-3.5 h-3.5 text-[#7A859C]" />
        </Link>
      </div>

      {/* Micro Leaks Pill Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {data.microLeaks.slice(0, 4).map((leak) => (
          <div
            key={leak.merchant}
            className="p-3 rounded-2xl bg-[#0D1321] border border-white/[0.06] flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-white/[0.04] text-slate-300 flex items-center justify-center shrink-0">
                <Coffee className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{leak.merchant}</p>
                <p className="text-[10px] text-[#7A859C]">{leak.count}x this month (~₹{Math.round(parseFloat(leak.averageAmount))}/ea)</p>
              </div>
            </div>

            <span className="text-xs font-mono font-bold text-rose-400 whitespace-nowrap ml-2">
              -₹{Math.round(parseFloat(leak.totalAmount)).toLocaleString('en-IN')}
            </span>
          </div>
        ))}

        {data.potentialSubscriptions.slice(0, 2).map((sub) => (
          <div
            key={sub.merchant}
            className="p-3 rounded-2xl bg-[#0D1321] border border-white/[0.06] flex items-center justify-between"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center shrink-0">
                <Repeat className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold text-white truncate">{sub.merchant}</p>
                <p className="text-[10px] text-[#7A859C]">Recurring subscription</p>
              </div>
            </div>

            <span className="text-xs font-mono font-bold text-amber-400 whitespace-nowrap ml-2">
              ₹{Math.round(parseFloat(sub.amount)).toLocaleString('en-IN')}/mo
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
