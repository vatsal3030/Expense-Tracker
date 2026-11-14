'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';
import { ChevronRight } from 'lucide-react';

export interface ListRowProps {
  icon?: React.ReactNode;
  title: string | React.ReactNode;
  meta?: string | React.ReactNode;
  amount?: string | React.ReactNode;
  caption?: string | React.ReactNode;
  amountSentiment?: 'positive' | 'negative' | 'neutral';
  actions?: React.ReactNode;
  onClick?: () => void;
  className?: string;
  showChevron?: boolean;
}

export function ListRow({
  icon,
  title,
  meta,
  amount,
  caption,
  amountSentiment = 'neutral',
  actions,
  onClick,
  className,
  showChevron = true,
}: ListRowProps) {
  const amountColor =
    amountSentiment === 'positive'
      ? 'text-[var(--pos)]'
      : amountSentiment === 'negative'
      ? 'text-[var(--neg)]'
      : 'text-[var(--ink-0)]';

  return (
    <div
      onClick={onClick}
      className={cn(
        'group flex items-center justify-between gap-3 px-4 py-3 sm:py-3.5 min-h-[64px] border-b border-[var(--hairline)] last:border-b-0 transition-colors duration-150',
        onClick && 'cursor-pointer hover:bg-white/[0.04]',
        className
      )}
    >
      {/* Left icon / avatar */}
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        {icon && (
          <div className="w-10 h-10 rounded-[var(--r-md)] glass flex items-center justify-center text-[var(--ink-1)] shrink-0 overflow-hidden">
            {icon}
          </div>
        )}

        {/* Middle title and meta */}
        <div className="flex flex-col min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-[var(--ink-0)] truncate leading-snug">
            {title}
          </div>
          {meta && (
            <div className="text-[13px] text-[var(--ink-1)] truncate mt-0.5 leading-tight">
              {meta}
            </div>
          )}
        </div>
      </div>

      {/* Right side: Amount, Caption, Actions */}
      <div className="flex items-center gap-3 shrink-0">
        {(amount || caption) && (
          <div className="flex flex-col items-end text-right">
            {amount && (
              <div className={cn('text-[15px] font-semibold font-mono tabular-nums leading-tight', amountColor)}>
                {amount}
              </div>
            )}
            {caption && (
              <div className="text-[12px] text-[var(--ink-2)] mt-0.5 leading-tight">
                {caption}
              </div>
            )}
          </div>
        )}

        {actions}

        {onClick && showChevron && (
          <ChevronRight className="w-4 h-4 text-[var(--ink-2)] opacity-40 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all duration-150 shrink-0" />
        )}
      </div>
    </div>
  );
}

