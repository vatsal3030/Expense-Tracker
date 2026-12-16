'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Share2, CheckCircle, Flame } from 'lucide-react';
import VerdictShareCard from './VerdictShareCard';
import { dashboardApi } from '@/lib/api';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { formatINR } from '@/lib/utils';
import { Button } from '@/components/ui/button';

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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  useEffect(() => {
    setSnapshotDone(data.snapshotTaken);
  }, [data.snapshotTaken]);

  useEffect(() => {
    if (!open || shareOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, shareOpen, onClose]);

  if (!open || !mounted) return null;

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
    } catch {
      showToast({ message: 'Could not save snapshot.', severity: 'error' });
    } finally {
      setSavingSnapshot(false);
    }
  };

  return createPortal(
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Nightly pulse check-in"
        className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4 bg-[#040406]/82 backdrop-blur-md animate-fade-in"
        onClick={onClose}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-xl p-5 sm:p-6 bg-[#0D0D10] border border-white/[0.12] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.88)] flex flex-col gap-4 relative select-none"
        >
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-[#FBBF24]/12 border border-[#FBBF24]/25 text-[#FBBF24] flex items-center justify-center">
                <Flame className="w-4 h-4" />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-[#F5F5F7] tracking-tight">
                  Nightly Pulse Check-in
                </h3>
                <p className="text-[11px] text-[#A1A1AA]">
                  Tone:{' '}
                  <span className="font-semibold text-[#F5F5F7] capitalize">
                    {verdict.effectiveTone.toLowerCase()}
                  </span>
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close verdict dialog"
              className="w-8 h-8 rounded-full text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Verdict Box */}
          <div className="p-4 rounded-xl bg-[#141418] border border-white/[0.08] flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#F5F5F7] uppercase tracking-wider">
                {verdict.headline}
              </span>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#10B981]/14 text-[#34D399] border border-[#10B981]/30 tabular-nums">
                Grade {verdict.grade}
              </span>
            </div>

            <p className="text-xs text-[#B4B4BC] leading-relaxed italic">
              &ldquo;{verdict.verdictCopy}&rdquo;
            </p>
          </div>

          {/* Money Breakdown Numbers */}
          <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-[#141418] border border-white/[0.07] text-xs">
            <div>
              <p className="text-[10px] text-[#71717A]">Target Allowance</p>
              <p className="font-semibold text-[#F5F5F7] tabular-nums mt-0.5">
                {formatINR(allowanceNum)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#71717A]">Spent Today</p>
              <p
                className={`font-semibold tabular-nums mt-0.5 ${
                  spentNum > allowanceNum ? 'text-[#FB7185]' : 'text-[#34D399]'
                }`}
              >
                {formatINR(spentNum)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[#71717A]">Rolled / Delta</p>
              <p
                className={`font-semibold tabular-nums mt-0.5 ${
                  remainingNum > 0 ? 'text-[#34D399]' : 'text-[#FBBF24]'
                }`}
              >
                {remainingNum > 0 ? `+${formatINR(remainingNum)}` : formatINR(0)}
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2.5 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={() => setShareOpen(true)}
              className="flex-1 rounded-full"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span>Share Card</span>
            </Button>

            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleSaveSnapshot}
              disabled={snapshotDone || savingSnapshot}
              loading={savingSnapshot}
              className="flex-1 rounded-full"
            >
              {!savingSnapshot ? <CheckCircle className="w-3.5 h-3.5" /> : null}
              <span>{snapshotDone ? 'Logged' : savingSnapshot ? 'Saving…' : 'Log Verdict'}</span>
            </Button>
          </div>
        </div>
      </div>

      <VerdictShareCard
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        grade={verdict.grade}
        headline={verdict.headline}
        verdictCopy={verdict.verdictCopy}
        topCategory={verdict.topCategory}
        paceStatus={safeToSpend.paceStatus}
      />
    </>,
    document.getElementById('overlay-root') || document.body,
  );
}
