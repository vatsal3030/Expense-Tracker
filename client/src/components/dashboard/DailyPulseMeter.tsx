'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  TrendingUp,
  TrendingDown,
  Moon,
  ChevronRight,
  AlertTriangle,
  ArrowUpRight,
  ShieldCheck,
} from 'lucide-react';
import NightlyVerdictModal from './NightlyVerdictModal';
import { dashboardApi } from '@/lib/api';
import { haptic } from '@/components/feedback/haptic';

export default function DailyPulseMeter() {
  const [loading, setLoading] = useState(true);
  const [pulseData, setPulseData] = useState<any>(null);
  const [verdictModalOpen, setVerdictModalOpen] = useState(false);

  useEffect(() => {
    fetchDailyPulse();
  }, []);

  const fetchDailyPulse = async () => {
    try {
      setLoading(true);
      const res = await dashboardApi.getDailyPulseToday();
      if (res.data?.data) {
        setPulseData(res.data.data);
      }
    } catch (err) {
      console.error('Failed to load daily pulse meter:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="glass-t2 p-5 rounded-3xl animate-pulse flex flex-col gap-3 min-h-[160px]">
        <div className="h-4 w-32 bg-white/10 rounded-md" />
        <div className="h-8 w-48 bg-white/10 rounded-md" />
        <div className="h-2 w-full bg-white/10 rounded-full mt-2" />
      </div>
    );
  }

  if (!pulseData?.safeToSpend?.hasProfile) {
    return (
      <div className="glass-t2 p-5 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-emerald-500/20 shadow-[0_0_24px_rgba(16,185,129,0.12)]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white tracking-tight">Activate Safe-to-Spend Daily Allowance</h3>
            <p className="text-xs text-[#A3ADC2] mt-0.5 leading-relaxed">
              Tell Owino your monthly income and fixed commitments (Rent/EMI) to receive your dynamic daily allowance.
            </p>
          </div>
        </div>

        <Link
          href="/settings/financial-profile"
          className="self-start sm:self-auto px-4 py-2 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#070A12] text-xs font-bold transition-all shadow-[0_2px_12px_rgba(16,185,129,0.35)] flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95"
        >
          Set Up Profile <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const { safeToSpend, verdict, snapshotTaken } = pulseData;
  const allowance = parseFloat(safeToSpend.dailyAllowance) || 0;
  const spent = parseFloat(safeToSpend.spentToday) || 0;
  const remaining = parseFloat(safeToSpend.remainingToday) || 0;
  const overBudget = parseFloat(safeToSpend.overBudgetBy) || 0;

  const percentSpent = allowance > 0 ? Math.min(100, Math.round((spent / allowance) * 100)) : 100;
  const isOver = spent > allowance || safeToSpend.paceStatus === 'OVER_BUDGET';

  const meterColor = isOver
    ? 'bg-rose-500 shadow-[0_0_12px_rgba(244,63,94,0.45)]'
    : percentSpent > 85
    ? 'bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
    : 'bg-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.45)]';

  const badgeConfig = {
    AHEAD: { label: 'Ahead of Pace', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25' },
    ON_TRACK: { label: 'On Track', color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25' },
    BEHIND: { label: 'Pacing Fast', color: 'text-amber-400 bg-amber-500/10 border-amber-500/25' },
    OVER_BUDGET: { label: 'Budget Paused', color: 'text-rose-400 bg-rose-500/10 border-rose-500/25' },
  }[safeToSpend.paceStatus as 'AHEAD' | 'ON_TRACK' | 'BEHIND' | 'OVER_BUDGET'] || {
    label: 'Active',
    color: 'text-slate-300 bg-white/5 border-white/10',
  };

  return (
    <>
      <div className="glass-t2 p-5 rounded-3xl relative overflow-hidden flex flex-col gap-4 select-none">
        {/* Header Row */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)] animate-pulse" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              Live Daily Pulse
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badgeConfig.color}`}>
              {badgeConfig.label}
            </span>

            <button
              onClick={() => {
                haptic('tick');
                setVerdictModalOpen(true);
              }}
              className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="Open Nightly Verdict"
            >
              <Moon className="w-4 h-4 text-amber-300" />
            </button>
          </div>
        </div>

        {/* Main Numerals */}
        <div className="flex items-baseline justify-between">
          <div>
            <p className="text-[11px] font-medium text-[#A3ADC2]">Remaining Today</p>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span className={`text-3xl sm:text-4xl font-extrabold font-mono tracking-tight ${isOver ? 'text-rose-400' : 'text-white'}`}>
                ₹{remaining.toLocaleString('en-IN')}
              </span>
              <span className="text-xs text-[#7A859C]">
                / ₹{allowance.toLocaleString('en-IN')} allowance
              </span>
            </div>
          </div>

          <div className="text-right">
            <p className="text-[11px] font-medium text-[#A3ADC2]">Spent Today</p>
            <p className="text-base sm:text-lg font-bold font-mono text-[#E6EAF2] mt-0.5">
              ₹{spent.toLocaleString('en-IN')}
            </p>
          </div>
        </div>

        {/* Progress Bar (Subtractive Living) */}
        <div className="flex flex-col gap-1.5">
          <div className="w-full h-2 rounded-full bg-white/[0.08] overflow-hidden p-0.5">
            <div
              className={`h-full rounded-full transition-all duration-500 ${meterColor}`}
              style={{ width: `${percentSpent}%` }}
            />
          </div>

          <div className="flex justify-between text-[10px] text-[#7A859C] font-mono">
            <span>{percentSpent}% consumed</span>
            <span>{safeToSpend.daysRemainingInCycle} days left in cycle</span>
          </div>
        </div>

        {/* Nightly Check-in Strip */}
        <div
          onClick={() => {
            haptic('tick');
            setVerdictModalOpen(true);
          }}
          className="p-3 rounded-2xl bg-[#141C2E] hover:bg-[#1B2540] border border-white/[0.08] flex items-center justify-between cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <span className="w-7 h-7 rounded-xl bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
              <Moon className="w-3.5 h-3.5" />
            </span>
            <div className="truncate">
              <p className="text-xs font-semibold text-white truncate">
                {verdict.headline}: <span className="font-normal text-[#A3ADC2]">"{verdict.verdictCopy}"</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 ml-2">
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white/[0.08] text-white">
              Grade {verdict.grade}
            </span>
            <ChevronRight className="w-4 h-4 text-[#7A859C]" />
          </div>
        </div>
      </div>

      {/* Modal */}
      <NightlyVerdictModal
        open={verdictModalOpen}
        onClose={() => setVerdictModalOpen(false)}
        data={pulseData}
        onSnapshotSaved={() => fetchDailyPulse()}
      />
    </>
  );
}
