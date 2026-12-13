'use client';

import * as React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { haptic } from '@/components/feedback/haptic';
import { cn } from '@/lib/utils';

export type ListRowAccent = 'default' | 'emerald' | 'rose' | 'amber';
export type AmountTone = 'default' | 'emerald' | 'rose' | 'amber' | 'muted';

export interface ListRowProps {
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  badges?: React.ReactNode;
  amount?: React.ReactNode;
  amountTone?: AmountTone;
  meta?: React.ReactNode;
  trailing?: React.ReactNode;
  accent?: ListRowAccent;
  href?: string;
  onClick?: () => void;
  showDesktopChevron?: boolean;
  className?: string;
  standalone?: boolean;
}

const ACCENT_STYLES: Record<ListRowAccent, string> = {
  default: '',
  emerald: 'bg-[#10B981]/[0.06] border-l-2 border-l-[#10B981]',
  rose: 'bg-[#FB7185]/[0.05] border-l-2 border-l-[#FB7185]',
  amber: 'bg-[#FBBF24]/[0.05] border-l-2 border-l-[#FBBF24]',
};

const AMOUNT_TONES: Record<AmountTone, string> = {
  default: 'text-[#F5F5F7]',
  emerald: 'text-[#34D399]',
  rose: 'text-[#FB7185]',
  amber: 'text-[#FBBF24]',
  muted: 'text-[#A1A1AA]',
};

export function ListRow({
  leading,
  title,
  subtitle,
  badges,
  amount,
  amountTone = 'default',
  meta,
  trailing,
  accent = 'default',
  href,
  onClick,
  showDesktopChevron = false,
  className,
  standalone = false,
}: ListRowProps) {
  const interactive = Boolean(href || onClick);

  const rowClasses = cn(
    'group/row w-full flex items-center justify-between gap-2.5 px-3 py-2.5 sm:px-4 sm:py-3 text-left transition-all duration-150',
    standalone
      ? 'rounded-lg bg-[#0D0D10] border border-white/[0.09]'
      : 'bg-transparent',
    ACCENT_STYLES[accent],
    interactive &&
      'hover:bg-white/[0.035] active:bg-white/[0.05] active:scale-[0.995] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#10B981]/50',
    className,
  );

  const body = (
    <>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {leading ? <div className="shrink-0">{leading}</div> : null}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <div className="text-[13.5px] sm:text-sm font-medium text-[#F5F5F7] truncate">
              {title}
            </div>
            {badges ? (
              <div className="flex items-center gap-1.5 shrink-0">{badges}</div>
            ) : null}
          </div>
          {subtitle ? (
            <div className="mt-0.5 text-xs text-[#71717A] truncate">
              {subtitle}
            </div>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        {(amount !== undefined || meta !== undefined) ? (
          <div className="text-right">
            {amount !== undefined ? (
              <div
                className={cn(
                  'text-[13.5px] sm:text-sm font-semibold tabular-nums whitespace-nowrap',
                  AMOUNT_TONES[amountTone],
                )}
              >
                {amount}
              </div>
            ) : null}
            {meta !== undefined ? (
              <div className="mt-0.5 text-[11px] text-[#71717A] tabular-nums whitespace-nowrap">
                {meta}
              </div>
            ) : null}
          </div>
        ) : null}

        {trailing}

        {showDesktopChevron && interactive ? (
          <ChevronRight
            className="hidden sm:block h-4 w-4 text-[#52525B] group-hover/row:text-[#A1A1AA] group-hover/row:translate-x-0.5 transition-all duration-150 shrink-0"
            aria-hidden="true"
          />
        ) : null}
      </div>
    </>
  );

  if (href) {
    return (
      <Link href={href} onClick={() => haptic('tick')} className={rowClasses}>
        {body}
      </Link>
    );
  }

  if (onClick) {
    return (
      <button
        type="button"
        onClick={() => {
          haptic('tick');
          onClick();
        }}
        className={rowClasses}
      >
        {body}
      </button>
    );
  }

  return <div className={rowClasses}>{body}</div>;
}
