'use client';

import * as React from 'react';
import { GlassPanel } from './GlassPanel';
import { cn } from '@/lib/utils';

export interface StatCardProps {
  label: string;
  value: string | number;
  delta?: string | React.ReactNode;
  deltaType?: 'positive' | 'negative' | 'neutral';
  icon?: React.ReactNode;
  sentiment?: 'positive' | 'negative' | 'neutral';
  className?: string;
  onClick?: () => void;
}

export function StatCard({
  label,
  value,
  delta,
  deltaType = 'neutral',
  icon,
  sentiment = 'neutral',
  className,
  onClick,
}: StatCardProps) {
  const valueColor =
    sentiment === 'positive'
      ? 'text-[var(--pos)]'
      : sentiment === 'negative'
      ? 'text-[var(--neg)]'
      : 'text-[var(--ink-0)]';

  const deltaColor =
    deltaType === 'positive'
      ? 'text-[var(--pos)]'
      : deltaType === 'negative'
      ? 'text-[var(--neg)]'
      : 'text-[var(--ink-2)]';

  return (
    <GlassPanel
      level={1}
      onClick={onClick}
      className={cn(
        'p-5 sm:p-6 rounded-[var(--r-lg)] flex flex-col justify-between transition-transform duration-200',
        onClick && 'cursor-pointer hover:-translate-y-0.5',
        className
      )}
    >
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--ink-2)]">
          {label}
        </span>
        {icon && (
          <div className="w-8 h-8 rounded-[var(--r-sm)] glass flex items-center justify-center text-[var(--ink-1)] shrink-0">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-1">
        <div className={cn('text-[28px] sm:text-[32px] font-semibold font-mono tabular-nums leading-tight tracking-tight', valueColor)}>
          {value}
        </div>

        {delta && (
          <div className={cn('text-[13px] font-medium mt-1.5 flex items-center gap-1', deltaColor)}>
            {delta}
          </div>
        )}
      </div>
    </GlassPanel>
  );
}

