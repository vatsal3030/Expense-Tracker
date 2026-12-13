'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export interface SegmentedControlProps<T extends string = string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md';
  fullWidthOnMobile?: boolean;
  'aria-label'?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  className,
  size = 'md',
  fullWidthOnMobile = false,
  'aria-label': ariaLabel = 'View selector',
}: SegmentedControlProps<T>) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 rounded-full bg-[#0D0D10] border border-white/[0.09] p-1',
        'max-w-full overflow-x-auto no-scrollbar',
        fullWidthOnMobile && 'w-full sm:w-auto',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(opt.value)}
            className={cn(
              'inline-flex items-center justify-center gap-1 sm:gap-1.5 rounded-full whitespace-nowrap transition-all duration-150 cursor-pointer shrink-0',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]/60',
              size === 'sm' ? 'h-8 px-2.5 sm:px-3 text-xs' : 'h-8 sm:h-9 px-2.5 sm:px-4 text-[12px] sm:text-[13px]',
              fullWidthOnMobile && 'flex-1 min-w-0 sm:flex-initial',
              active
                ? 'bg-[#10B981] text-[#04110B] font-semibold shadow-[0_0_16px_-4px_rgba(16,185,129,0.5)]'
                : 'text-[#A1A1AA] font-medium hover:text-[#F5F5F7] hover:bg-white/[0.04]',
            )}
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
