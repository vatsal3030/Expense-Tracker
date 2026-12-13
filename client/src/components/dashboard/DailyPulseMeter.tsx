'use client';

import React, { useCallback, useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Sparkles,
  Moon,
  ChevronRight,
  ArrowUpRight,
  HeartPulse,
} from 'lucide-react';
import NightlyVerdictModal from './NightlyVerdictModal';
import { dashboardApi } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import { useDataRefresh } from '@/lib/events';
import { haptic } from '@/components/feedback/haptic';
import { formatINR } from '@/lib/utils';
import { routes } from '@/lib/routes';
import { buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/Skeletons';

interface DailyPulseMeterProps {
  initialData?: any;
  parentLoading?: boolean;
}

const PACE_BADGE_MAP: Record<string, { label: string; className: string }> = {
  AHEAD: {
    label: 'Ahead of Pace',
    className: 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30',
  },
  ON_TRACK: {
    label: 'On Track',
    className: 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30',
  },
  BEHIND: {
    label: 'Pacing Fast',
    className: 'bg-[#FBBF24]/14 text-[#FBBF24] border-[#FBBF24]/30',
  },
  OVER_BUDGET: {
    label: 'Budget Paused',
    className: 'bg-[#FB7185]/14 text-[#FB7185] border-[#FB7185]/30',
  },
};

export default function DailyPulseMeter({
  initialData,
  parentLoading = false,
}: DailyPulseMeterProps = {}) {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const userKey = profile?.id ?? user?.id ?? null;
  const [verdictModalOpen, setVerdictModalOpen] = useState(false);

  const queryKey = ['dashboard', 'daily-pulse', userKey] as const;

  const {
    data: fetchedPulse,
    isLoading,
    refetch,
  } = useQuery({
    queryKey,
    enabled: Boolean(userKey) && !parentLoading && !initialData,
    staleTime: 30_000,
    queryFn: async () => {
      const res = await dashboardApi.getDailyPulseToday();
      return res.data?.data ?? null;
    },
  });

  useDataRefresh(
    useCallback(
      (detail?: { data?: { id?: string } }) => {
        if (detail?.data?.id && String(detail.data.id).startsWith('temp_')) return;
        void queryClient.invalidateQueries({ queryKey: ['dashboard', 'daily-pulse', userKey] });
      },
      [queryClient, userKey],
    ),
  );

  const pulseData = fetchedPulse ?? initialData ?? null;
  const loading = parentLoading || (!pulseData && isLoading);

  if (loading) {
    return (
      <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-3.5 sm:p-4 flex flex-col gap-3 min-h-[156px]">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-36 rounded" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <Skeleton className="h-8 w-44 rounded-lg" />
        <Skeleton className="h-2.5 w-full rounded-full mt-1" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    );
  }

  if (!pulseData?.safeToSpend?.hasProfile) {
    return (
      <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-[0_8px_28px_-8px_rgba(0,0,0,0.65)]">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#10B981]/12 border border-[#10B981]/30 flex items-center justify-center text-[#34D399] shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#F5F5F7] tracking-tight">
              Activate Safe-to-Spend Daily Allowance
            </h3>
            <p className="text-xs text-[#A1A1AA] mt-0.5 leading-relaxed">
              Add your monthly income and fixed commitments (Rent/EMI) to unlock your daily spend limit.
            </p>
          </div>
        </div>

        <Link
          href={routes.pulseSetup}
          className={buttonVariants({
            variant: 'primary',
            size: 'sm',
            className: 'rounded-lg self-start sm:self-auto shrink-0',
          })}
        >
          <span>Set Up Allowance</span>
          <ArrowUpRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const { safeToSpend, verdict } = pulseData;
  const allowance = parseFloat(safeToSpend.dailyAllowance) || 0;
  const spent = parseFloat(safeToSpend.spentToday) || 0;
  const remaining = parseFloat(safeToSpend.remainingToday) || 0;
  const isOver = spent > allowance || safeToSpend.paceStatus === 'OVER_BUDGET';
  const percentSpent = allowance > 0 ? Math.min(100, Math.round((spent / allowance) * 100)) : 100;

  const badge = PACE_BADGE_MAP[safeToSpend.paceStatus] ?? {
    label: 'Active',
    className: 'bg-[#141418] text-[#A1A1AA] border-white/[0.10]',
  };

  return (
    <>
      <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-3.5 sm:p-4 flex flex-col gap-3.5 shadow-[0_8px_28px_-8px_rgba(0,0,0,0.65)]">
        {/* Header Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-[#10B981] shrink-0" />
            <span className="text-[11px] font-semibold text-[#A1A1AA] uppercase tracking-[0.06em] truncate">
              Daily Pulse Allowance
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${badge.className}`}
            >
              {badge.label}
            </span>

            <Link
              href={routes.pulse}
              className="w-8 h-8 rounded-lg bg-[#141418] hover:bg-[#1B1B21] text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors border border-white/[0.09] flex items-center justify-center"
              title="Open Daily Pulse Hub"
              aria-label="Open Daily Pulse Hub"
            >
              <HeartPulse className="w-4 h-4 text-[#34D399]" />
            </Link>
          </div>
        </div>

        {/* Main Numerals */}
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium text-[#71717A]">Safe to spend today</p>
            <div className="flex items-baseline gap-1.5 mt-0.5 flex-wrap">
              <span className="text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#F5F5F7] tabular-nums">
                {formatINR(remaining)}
              </span>
              <span className="text-xs text-[#71717A] tabular-nums">
                / {formatINR(allowance)}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <p className="text-[11px] font-medium text-[#71717A]">Spent Today</p>
            <p
              className={`text-sm sm:text-base font-semibold tabular-nums mt-0.5 ${
                isOver ? 'text-[#FB7185]' : 'text-[#F5F5F7]'
              }`}
            >
              {formatINR(spent)}
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="flex flex-col gap-1.5">
          <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                isOver ? 'bg-[#FB7185]' : 'bg-[#10B981]'
              }`}
              style={{ width: `${percentSpent}%` }}
            />
          </div>

          <div className="flex justify-between text-[11px] text-[#71717A] tabular-nums">
            <span>{percentSpent}% consumed</span>
            <span>{safeToSpend.daysRemainingInCycle}d left in cycle</span>
          </div>
        </div>

        {/* Nightly Verdict Strip */}
        <button
          type="button"
          onClick={() => {
            haptic('tick');
            setVerdictModalOpen(true);
          }}
          className="w-full text-left p-3 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] flex items-center justify-between gap-2 cursor-pointer transition-colors"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-lg bg-[#0D0D10] border border-white/[0.09] text-[#FBBF24] flex items-center justify-center shrink-0">
              <Moon className="w-3.5 h-3.5" />
            </span>
            <p className="text-xs font-medium text-[#F5F5F7] truncate">
              {verdict.headline}:{' '}
              <span className="font-normal text-[#A1A1AA]">&ldquo;{verdict.verdictCopy}&rdquo;</span>
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#0D0D10] border border-white/[0.09] text-[#F5F5F7] tabular-nums">
              {verdict.grade}
            </span>
            <ChevronRight className="w-4 h-4 text-[#71717A]" />
          </div>
        </button>
      </div>

      <NightlyVerdictModal
        open={verdictModalOpen}
        onClose={() => setVerdictModalOpen(false)}
        data={pulseData}
        onSnapshotSaved={() => {
          void refetch();
          void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
        }}
      />
    </>
  );
}
