'use client';

import React, { useCallback } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Coffee,
  Repeat,
  ShieldCheck,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import { importApi } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import { useDataRefresh } from '@/lib/events';
import { formatINR } from '@/lib/utils';
import { routes } from '@/lib/routes';
import { Skeleton } from '@/components/ui/Skeletons';
import { ErrorState } from '@/components/ui/ErrorState';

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

const safeNumber = (val: string | number | undefined): number => {
  const num = typeof val === 'number' ? val : parseFloat(val || '0');
  return Number.isFinite(num) ? num : 0;
};

export default function LeakFinderCard() {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const userKey = profile?.id ?? user?.id ?? null;

  const queryKey = ['dashboard', 'leaks', userKey] as const;

  const {
    data,
    isLoading,
    isError,
    refetch,
  } = useQuery<LeakData | null>({
    queryKey,
    enabled: Boolean(userKey),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await importApi.getLeaks();
      return (res.data?.data as LeakData | undefined) ?? null;
    },
  });

  useDataRefresh(
    useCallback(
      (detail?: { data?: { id?: string } }) => {
        if (detail?.data?.id && String(detail.data.id).startsWith('temp_')) return;
        void queryClient.invalidateQueries({ queryKey: ['dashboard', 'leaks', userKey] });
      },
      [queryClient, userKey],
    ),
  );

  if (isLoading) {
    return (
      <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-3.5 sm:p-4 flex flex-col gap-3 min-h-[124px]">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-36 rounded" />
          <Skeleton className="h-4 w-16 rounded" />
        </div>
        <Skeleton className="h-12 w-full rounded-xl" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        compact
        title="Leak scan unavailable"
        message="Could not check recurring drains right now."
        onRetry={() => void refetch()}
      />
    );
  }

  const microLeaks = data?.microLeaks ?? [];
  const potentialSubscriptions = data?.potentialSubscriptions ?? [];
  const hasLeaks = microLeaks.length > 0 || potentialSubscriptions.length > 0;

  if (!hasLeaks) {
    return (
      <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-3.5 sm:p-4 flex items-center justify-between gap-3 shadow-[0_8px_28px_-8px_rgba(0,0,0,0.65)]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 flex items-center justify-center text-[#34D399] shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-[#F5F5F7] tracking-tight">
              Zero Spending Leaks Detected
            </h4>
            <p className="text-[11px] text-[#A1A1AA] leading-relaxed">
              No repetitive micro-transactions or unreviewed recurring drains found.
            </p>
          </div>
        </div>

        <Link
          href={routes.leaks}
          className="text-xs font-semibold text-[#34D399] hover:text-[#10B981] inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          <span>Audit</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    );
  }

  const microTotal = microLeaks.reduce((sum, item) => sum + safeNumber(item.totalAmount), 0);
  const subsTotal = potentialSubscriptions.reduce((sum, item) => sum + safeNumber(item.amount), 0);
  const reportedDrain = safeNumber(data?.totalLeakDrain);
  const totalMonthlyDrain = reportedDrain > 0 ? reportedDrain : microTotal + subsTotal;

  return (
    <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-3.5 sm:p-4 flex flex-col gap-3.5 shadow-[0_8px_28px_-8px_rgba(0,0,0,0.65)]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-[#FBBF24]/12 border border-[#FBBF24]/25 text-[#FBBF24] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h4 className="text-xs font-semibold text-[#F5F5F7] uppercase tracking-[0.06em]">
              Leak Finder
            </h4>
            <p className="text-[11px] text-[#A1A1AA] tabular-nums truncate">
              {formatINR(Math.round(totalMonthlyDrain))}/mo in micro-taps &amp; subscriptions
            </p>
          </div>
        </div>

        <Link
          href={routes.leaks}
          className="text-xs font-semibold text-[#34D399] hover:text-[#10B981] inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          <span>Review</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Leaks list */}
      <div className="flex flex-col gap-2">
        {microLeaks.slice(0, 2).map((leak) => (
          <div
            key={leak.merchant}
            className="p-3 rounded-xl bg-[#141418] border border-white/[0.08] flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#0D0D10] border border-white/[0.08] text-[#FBBF24] flex items-center justify-center shrink-0">
                <Coffee className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F5F5F7] truncate">{leak.merchant}</p>
                <p className="text-[10.5px] text-[#71717A] tabular-nums">
                  {leak.count}x this month (~{formatINR(Math.round(safeNumber(leak.averageAmount)))}/ea)
                </p>
              </div>
            </div>

            <span className="text-xs font-semibold text-[#FB7185] tabular-nums whitespace-nowrap">
              -{formatINR(Math.round(safeNumber(leak.totalAmount)))}
            </span>
          </div>
        ))}

        {potentialSubscriptions.slice(0, 2).map((sub) => (
          <div
            key={sub.merchant}
            className="p-3 rounded-xl bg-[#141418] border border-white/[0.08] flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#0D0D10] border border-white/[0.08] text-[#818CF8] flex items-center justify-center shrink-0">
                <Repeat className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#F5F5F7] truncate">{sub.merchant}</p>
                <p className="text-[10.5px] text-[#71717A] tabular-nums">
                  Recurring · {sub.occurrences}x detected
                </p>
              </div>
            </div>

            <span className="text-xs font-semibold text-[#FB7185] tabular-nums whitespace-nowrap">
              {formatINR(Math.round(safeNumber(sub.amount)))}/mo
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
