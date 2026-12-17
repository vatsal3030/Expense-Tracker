'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Share2, X } from 'lucide-react';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { Button } from '@/components/ui/button';

interface VerdictShareCardProps {
  open: boolean;
  onClose: () => void;
  grade: 'A+' | 'A' | 'B' | 'C' | 'D';
  headline: string;
  verdictCopy: string;
  topCategory: string;
  paceStatus: string;
}

const GRADE_STYLES: Record<VerdictShareCardProps['grade'], string> = {
  'A+': 'bg-[#10B981]/18 text-[#34D399] border-[#10B981]/45',
  A: 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/35',
  B: 'bg-[#818CF8]/14 text-[#818CF8] border-[#818CF8]/35',
  C: 'bg-[#FBBF24]/14 text-[#FBBF24] border-[#FBBF24]/35',
  D: 'bg-[#FB7185]/14 text-[#FB7185] border-[#FB7185]/35',
};

export default function VerdictShareCard({
  open,
  onClose,
  grade,
  headline,
  verdictCopy,
  topCategory,
  paceStatus,
}: VerdictShareCardProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!open || !mounted) return null;

  const handleShare = async () => {
    haptic('tick');
    const shareText = `I earned a ${grade} on my spending discipline today with Owino. "${headline}" • https://owino.app`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'My Daily Financial Discipline — Owino',
          text: shareText,
          url: 'https://owino.app',
        });
        showToast({ message: 'Card shared successfully.', severity: 'success' });
        return;
      } catch {
        // Fallback to clipboard copy if native share was dismissed or unavailable
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      showToast({ message: 'Verdict summary copied to clipboard.', severity: 'success' });
    } catch {
      showToast({ message: 'Could not copy to clipboard.', severity: 'error' });
    }
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share daily verdict"
      className="fixed inset-0 z-[calc(var(--z-modal)+10)] flex items-center justify-center p-4 bg-[#040406]/82 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute -top-11 right-0 h-9 w-9 rounded-full bg-[#2D3437] border border-[#394145] hover:bg-[#2D3437] text-[#F3F4F6] flex items-center justify-center transition-colors cursor-pointer"
          aria-label="Close share card"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Pure Obsidian 9:15 Story Card */}
        <div className="w-full aspect-[9/15] rounded-2xl p-6 bg-[#252B2E] border border-[#394145] shadow-[0_24px_60px_-15px_rgba(0,0,0,0.9)] flex flex-col justify-between relative overflow-hidden select-none">
          <div className="absolute -top-24 -right-24 w-56 h-56 rounded-full bg-[#10B981]/[0.07] blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-56 h-56 rounded-full bg-[#818CF8]/[0.06] blur-3xl pointer-events-none" />

          {/* Card Top: Brand & Badge */}
          <div className="flex items-center justify-between relative z-10">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-xl bg-[#087F5B] text-[#F3F4F6] font-extrabold text-sm flex items-center justify-center">
                O
              </span>
              <span className="font-bold text-sm tracking-tight text-[#F3F4F6]">Owino</span>
            </div>
            <span className="text-[12px] font-medium text-[#34D399] px-2.5 py-1 rounded-full bg-[#10B981]/12 border border-[#10B981]/30">
              Daily Pulse
            </span>
          </div>

          {/* Card Center: Grade & Verdict */}
          <div className="flex flex-col items-center text-center my-auto py-4 relative z-10">
            <div
              className={`w-24 h-24 rounded-full border-2 flex items-center justify-center shadow-[0_12px_30px_rgba(0,0,0,0.55)] mb-4 ${GRADE_STYLES[grade]}`}
            >
              <span className="text-4xl font-extrabold tracking-tight tabular-nums">{grade}</span>
            </div>

            <span className="text-[12px] font-medium text-[#A1A9AD] mb-1.5">
              Discipline Grade
            </span>

            <h3 className="text-xl font-bold text-[#F3F4F6] tracking-tight mb-3">
              {headline}
            </h3>

            <p className="text-xs text-[#B4B4BC] leading-relaxed max-w-[260px] px-2 italic">
              &ldquo;{verdictCopy}&rdquo;
            </p>
          </div>

          {/* Card Bottom: Safe Stats & Watermark */}
          <div className="relative z-10 pt-4 border-t border-[#394145]/80 flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-2 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-[#2D3437] border border-[#394145]/80">
                <p className="text-[10px] text-[#778187]">Discipline Status</p>
                <p className="font-semibold text-[#F3F4F6] capitalize mt-0.5">
                  {paceStatus.replace(/_/g, ' ').toLowerCase()}
                </p>
              </div>
              <div className="p-2.5 rounded-xl bg-[#2D3437] border border-[#394145]/80">
                <p className="text-[10px] text-[#778187]">Focus Category</p>
                <p className="font-semibold text-[#F3F4F6] capitalize mt-0.5">
                  {(topCategory || 'General').toLowerCase()}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-[#778187] pt-1">
              <span>Zero-Debt Life</span>
              <span className="font-semibold text-[#A1A9AD]">owino.app</span>
            </div>
          </div>
        </div>

        {/* Emerald Primary Action Button */}
        <Button
          type="button"
          variant="primary"
          size="md"
          onClick={handleShare}
          className="mt-4 w-full rounded-full"
        >
          <Share2 className="w-4 h-4" />
          <span>Share Verdict Story</span>
        </Button>
      </div>
    </div>,
    document.getElementById('overlay-root') || document.body,
  );
}
