'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  X,
  Share2,
  CheckCircle,
  Flame,
  ShieldAlert,
  ArrowRight,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import VerdictShareCard from './VerdictShareCard';
import { dashboardApi } from '@/lib/api';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';

interface NightlyVerdictModalProps {
  open: boolean;
  onClose: () => void;
  data: {
    safeToSpend: {
      dailyAllowance: string;
      spentToday: string;
      remainingToday: string;
      overBudgetBy: string;
      paceStatus: string;
    };
    verdict: {
      headline: string;
      verdictCopy: string;
      grade: 'A+' | 'A' | 'B' | 'C' | 'D';
      effectiveTone: string;
      isProtectedCategory: boolean;
      topCategory: string;
    };
    snapshotTaken: boolean;
  };
  onSnapshotSaved?: () => void;
}

export default function NightlyVerdictModal({
  open,
  onClose,
  data,
  onSnapshotSaved,
}: NightlyVerdictModalProps) {
  const [shareOpen, setShareOpen] = useState(false);
  const [savingSnapshot, setSavingSnapshot] = useState(false);
  const [snapshotDone, setSnapshotDone] = useState(data.snapshotTaken);

  if (!open) return null;

  const { safeToSpend, verdict } = data;
  const spentNum = parseFloat(safeToSpend.spentToday) || 0;
  const allowanceNum = parseFloat(safeToSpend.dailyAllowance) || 0;
  const remainingNum = parseFloat(safeToSpend.remainingToday) || 0;

  const handleSaveSnapshot = async () => {
    haptic('tick');
    setSavingSnapshot(true);
    try {
      await dashboardApi.saveDailyPulseSnapshot();
      setSnapshotDone(true);
      showToast({ message: 'Nightly verdict snapshot recorded in log.', severity: 'success' });
      onSnapshotSaved?.();
    } catch (e) {
      showToast({ message: 'Could not save snapshot.', severity: 'error' });
    } finally {
      setSavingSnapshot(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fade-in">
        <div className="w-full max-w-md rounded-3xl p-6 bg-[#0D1321] border border-white/[0.12] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.85),inset_0_1.5px_1px_0_rgba(255,255,255,0.20)] flex flex-col gap-5 relative select-none">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-bold text-white tracking-tight">Nightly Pulse Check-in</h3>
                <p className="text-[11px] text-[#A3ADC2]">
                  Tone: <span className="font-semibold text-white capitalize">{verdict.effectiveTone.toLowerCase()}</span>
                </p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-1.5 rounded-full text-[#7A859C] hover:text-white hover:bg-white/[0.08] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Verdict Box (Tier 2 Glass Look) */}
          <div className="p-4 rounded-2xl bg-[#141C2E] border border-white/[0.08] flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider">
                {verdict.headline}
              </span>
              <span className="text-xs font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                Grade {verdict.grade}
              </span>
            </div>

            <p className="text-xs text-[#E6EAF2] leading-relaxed italic">
              "{verdict.verdictCopy}"
            </p>
          </div>

          {/* Money Breakdown Numbers */}
          <div className="grid grid-cols-3 gap-2.5 p-3 rounded-2xl bg-white/[0.03] border border-white/[0.05] text-xs">
            <div>
              <p className="text-[10px] text-[#7A859C]">Target Allowance</p>
              <p className="font-mono font-bold text-white">₹{allowanceNum.toLocaleString('en-IN')}</p>
            </div>
            <div>
              <p className="text-[10px] text-[#7A859C]">Spent Today</p>
              <p className={`font-mono font-bold ${spentNum > allowanceNum ? 'text-rose-400' : 'text-emerald-400'}`}>
                ₹{spentNum.toLocaleString('en-IN')}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#7A859C]">Rolled / Delta</p>
              <p className={`font-mono font-bold ${remainingNum > 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {remainingNum > 0 ? `+₹${remainingNum.toLocaleString('en-IN')}` : '₹0'}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-1">
            <button
              onClick={() => setShareOpen(true)}
              className="flex-1 py-2.5 px-4 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-xs font-bold text-white flex items-center justify-center gap-1.5 transition-colors active:scale-95 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" /> Share Card
            </button>

            <button
              onClick={handleSaveSnapshot}
              disabled={snapshotDone || savingSnapshot}
              className="flex-1 py-2.5 px-4 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#070A12] text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-[0_2px_12px_rgba(16,185,129,0.35)] active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              {snapshotDone ? 'Logged' : savingSnapshot ? 'Saving…' : 'Log Verdict'}
            </button>
          </div>
        </div>
      </div>

      {/* Share Card Modal */}
      <VerdictShareCard
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        grade={verdict.grade}
        headline={verdict.headline}
        verdictCopy={verdict.verdictCopy}
        topCategory={verdict.topCategory}
        paceStatus={safeToSpend.paceStatus}
      />
    </>
  );
}
