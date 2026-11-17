'use client';

import React, { useRef } from 'react';
import {
  Sparkles,
  Share2,
  Download,
  X,
  Flame,
  ShieldCheck,
  Check,
} from 'lucide-react';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';

interface VerdictShareCardProps {
  open: boolean;
  onClose: () => void;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
  headline: string;
  verdictCopy: string;
  topCategory: string;
  paceStatus: string;
}

export default function VerdictShareCard({
  open,
  onClose,
  grade,
  headline,
  verdictCopy,
  topCategory,
  paceStatus,
}: VerdictShareCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  if (!open) return null;

  const handleShare = async () => {
    haptic('tick');
    const shareText = `I got an ${grade} on my spending discipline today with Owino! "${headline}" • https://owino.app`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'My Daily Financial Discipline — Owino',
          text: shareText,
          url: 'https://owino.app',
        });
        showToast({ message: 'Card shared successfully!', severity: 'success' });
        return;
      } catch (e) {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      showToast({ message: 'Verdict text copied to clipboard!', severity: 'success' });
    } catch {
      showToast({ message: 'Could not copy to clipboard', severity: 'error' });
    }
  };

  const gradeColors = {
    'A+': 'from-emerald-400 to-teal-500 text-[#070A12] border-emerald-300',
    'A': 'from-emerald-500 to-teal-600 text-white border-emerald-400',
    'B': 'from-indigo-400 to-indigo-600 text-white border-indigo-300',
    'C': 'from-amber-400 to-amber-600 text-[#070A12] border-amber-300',
    'D': 'from-rose-500 to-rose-700 text-white border-rose-400',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-sm flex flex-col items-center">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute -top-11 right-0 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* The Card (9:16 Aspect Ratio Look) */}
        <div
          ref={cardRef}
          className="w-full aspect-[9/15] rounded-[32px] p-6 bg-gradient-to-b from-[#141C2E] via-[#0D1321] to-[#070A12] border border-white/[0.14] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),inset_0_1.5px_1px_0_rgba(255,255,255,0.25)] flex flex-col justify-between relative overflow-hidden select-none"
        >
          {/* Background Ambient Glow */}
          <div className="absolute -top-24 -right-24 w-60 h-60 rounded-full bg-emerald-500/15 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-60 h-60 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />

          {/* Card Top: Brand & Badge */}
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-emerald-500 text-[#070A12] font-black text-sm flex items-center justify-center shadow-lg">
                O
              </span>
              <span className="font-extrabold text-sm tracking-tight text-white">Owino</span>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25">
              Daily Pulse
            </span>
          </div>

          {/* Card Center: Grade & Verdict */}
          <div className="flex flex-col items-center text-center my-auto py-4 relative z-10">
            {/* Grade Badge */}
            <div
              className={`w-24 h-24 rounded-full bg-gradient-to-tr ${gradeColors[grade]} border-2 flex items-center justify-center shadow-[0_10px_30px_rgba(0,0,0,0.5)] mb-4`}
            >
              <span className="text-4xl font-black tracking-tight">{grade}</span>
            </div>

            <span className="text-xs font-semibold text-[#A3ADC2] uppercase tracking-widest mb-1.5">
              Discipline Grade
            </span>

            <h3 className="text-xl font-extrabold text-white tracking-tight mb-3">
              {headline}
            </h3>

            <p className="text-xs text-[#E6EAF2]/90 leading-relaxed max-w-[260px] px-2 italic">
              "{verdictCopy}"
            </p>
          </div>

          {/* Card Bottom: Safe Stats & Privacy Watermark */}
          <div className="relative z-10 pt-4 border-t border-white/[0.08] flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <p className="text-[10px] text-[#7A859C]">Discipline Status</p>
                <p className="font-bold text-white capitalize">{paceStatus.replace('_', ' ').toLowerCase()}</p>
              </div>
              <div className="p-2 rounded-xl bg-white/[0.04] border border-white/[0.06]">
                <p className="text-[10px] text-[#7A859C]">Focus Category</p>
                <p className="font-bold text-white capitalize">{topCategory.toLowerCase()}</p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#7A859C] pt-1">
              <span>Zero-Debt Life</span>
              <span className="font-semibold text-white/80">owino.app</span>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={handleShare}
          className="mt-4 w-full py-3 px-5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-[#070A12] text-xs font-bold transition-all shadow-[0_4px_16px_rgba(16,185,129,0.4)] flex items-center justify-center gap-2 cursor-pointer active:scale-95"
        >
          <Share2 className="w-4 h-4" /> Share Verdict Story
        </button>
      </div>
    </div>
  );
}
