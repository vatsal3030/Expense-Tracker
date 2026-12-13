'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export type StatTone = 'default' | 'emerald' | 'rose' | 'amber' | 'indigo' | 'muted';

export interface StatStripItem {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  tone?: StatTone;
  highlight?: boolean;
  icon?: React.ReactNode;
}

export interface StatStripProps {
  items: StatStripItem[];
  className?: string;
  columns?: 2 | 3 | 4;
}

const VALUE_TONES: Record<StatTone, string> = {
  default: 'text-[#F5F5F7]',
  emerald: 'text-[#34D399]',
  rose: 'text-[#FB7185]',
  amber: 'text-[#FBBF24]',
  indigo: 'text-[#818CF8]',
  muted: 'text-[#A1A1AA]',
};

const GRID_COLS: Record<2 | 3 | 4, string> = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
};

export function StatStrip({ items, className, columns }: StatStripProps) {
  const cols: 2 | 3 | 4 =
    columns ?? (items.length <= 2 ? 2 : items.length === 3 ? 3 : 4);

  return (
    <div
      className={cn(
        'rounded-xl bg-[#0D0D10] border border-white/[0.09] overflow-hidden',
        'grid divide-y sm:divide-y-0 sm:divide-x divide-white/[0.08]',
        GRID_COLS[cols],
        className,
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className={cn(
            'px-3.5 py-2.5 sm:px-4 sm:py-3.5 flex flex-col justify-between gap-1',
            item.highlight && 'bg-gradient-to-br from-[#10B981]/[0.10] to-transparent',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-[#71717A]">
              {item.label}
            </span>
            {item.icon ? <span className="text-[#71717A]">{item.icon}</span> : null}
          </div>
          <div
            className={cn(
              'text-xl sm:text-2xl font-bold tracking-[-0.02em] tabular-nums',
              VALUE_TONES[item.tone ?? 'default'],
            )}
          >
            {item.value}
          </div>
          {item.hint ? (
            <div className="text-[11px] text-[#A1A1AA] truncate">{item.hint}</div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
