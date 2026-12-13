import React from 'react';
import {
  CardGridSkeleton,
  ListRowsSkeleton,
  PageHeaderSkeleton,
  StatStripSkeleton,
} from './Skeletons';

/**
 * Shared instant App Shell Loading fallback used by Next.js App Router `loading.tsx`
 * route transitions so switching routes streams immediately without layout jumps.
 */
export function RouteLoadingShell() {
  return (
    <div className="min-h-screen bg-[#060608] text-[#F5F5F7] md:pl-[228px] px-3.5 sm:px-6 lg:px-8 pt-16 sm:pt-20 pb-24">
      <div className="max-w-[1220px] mx-auto space-y-5">
        <PageHeaderSkeleton hasActions={true} />
        <StatStripSkeleton columns={3} />
        <CardGridSkeleton cards={2} />
        <ListRowsSkeleton rows={5} />
      </div>
    </div>
  );
}
