'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn('animate-pulse rounded-xl bg-white/[0.06]', className)}
      aria-hidden="true"
    />
  );
}

export function PageHeaderSkeleton({ hasActions = true }: { hasActions?: boolean }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-2 flex-1">
        <Skeleton className="h-7 w-44 rounded-lg" />
        <Skeleton className="h-3.5 w-64 max-w-full rounded-md" />
      </div>
      {hasActions ? <Skeleton className="h-9 w-9 sm:w-28 rounded-xl shrink-0" /> : null}
    </div>
  );
}

export function StatStripSkeleton({ columns = 3 }: { columns?: 2 | 3 | 4 }) {
  return (
    <div
      className={cn(
        'rounded-2xl bg-[#0D0D10] border border-white/[0.09] grid divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]',
        columns === 2
          ? 'grid-cols-1 sm:grid-cols-2'
          : columns === 3
            ? 'grid-cols-1 sm:grid-cols-3'
            : 'grid-cols-2 lg:grid-cols-4',
      )}
    >
      {Array.from({ length: columns }).map((_, idx) => (
        <div key={idx} className="p-4 sm:p-5 space-y-2.5">
          <Skeleton className="h-3 w-20 rounded" />
          <Skeleton className="h-7 w-28 rounded-lg" />
          <Skeleton className="h-3 w-24 rounded" />
        </div>
      ))}
    </div>
  );
}

export function ListRowsSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] divide-y divide-white/[0.07] overflow-hidden">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex items-center justify-between gap-3 px-4 py-3.5">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <Skeleton className="h-10 w-10 rounded-full shrink-0" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-3.5 w-40 max-w-[70%] rounded" />
              <Skeleton className="h-3 w-28 max-w-[50%] rounded" />
            </div>
          </div>
          <div className="space-y-1.5 text-right shrink-0">
            <Skeleton className="h-4 w-16 rounded ml-auto" />
            <Skeleton className="h-2.5 w-12 rounded ml-auto" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CardGridSkeleton({ cards = 4 }: { cards?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      {Array.from({ length: cards }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-32 rounded" />
                <Skeleton className="h-3 w-20 rounded" />
              </div>
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function ChartPanelSkeleton({ heightClass = 'h-64' }: { heightClass?: string }) {
  return (
    <div className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-36 rounded" />
          <Skeleton className="h-3 w-48 rounded" />
        </div>
        <Skeleton className="h-8 w-24 rounded-full" />
      </div>
      <Skeleton className={cn('w-full rounded-xl', heightClass)} />
    </div>
  );
}
