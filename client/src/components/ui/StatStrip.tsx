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
  default: 'text-[#F3F4F6]',
  emerald: 'text-[#34D399]',
  rose: 'text-[#F87171]',
  amber: 'text-[#FBBF24]',
  indigo: 'text-[#60A5FA]',
  muted: 'text-[#A1A9AD]',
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
        'rounded-xl bg-[#252B2E] border border-[#394145] overflow-hidden',
        'grid divide-y sm:divide-y-0 sm:divide-x divide-[#394145]',
        GRID_COLS[cols],
        className,
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className={cn(
            'px-3.5 py-2.5 sm:px-4 sm:py-3.5 flex flex-col justify-between gap-1',
            item.highlight && 'bg-[#1D2B27]',
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-[#A1A9AD]">
              {item.label}
            </span>
            {item.icon ? <span className="text-[#778187]">{item.icon}</span> : null}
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
            <div className="text-[11px] text-[#A1A9AD] truncate">{item.hint}</div>
          ) : null}
        </div>
      ))}
    </div>
  );
}
