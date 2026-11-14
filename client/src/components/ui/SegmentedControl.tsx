'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface SegmentOption<T extends string = string> {
  value: T;
  label: string;
  badge?: number | string;
}

export interface SegmentedControlProps<T extends string = string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'default';
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  className,
  size = 'default',
}: SegmentedControlProps<T>) {
  const selectedIndex = options.findIndex((opt) => opt.value === value);

  return (
    <div
      role="tablist"
      className={cn(
        'relative inline-flex items-center glass p-1 rounded-[var(--r-pill)] select-none border border-[var(--glass-1-border)]',
        size === 'sm' ? 'h-9' : 'h-11',
        className
      )}
    >
      {options.map((opt) => {
        const isSelected = opt.value === value;
        return (
          <button
            key={opt.value}
            role="tab"
            aria-selected={isSelected}
            onClick={() => onChange(opt.value)}
            className={cn(
              'relative z-10 flex items-center justify-center gap-1.5 px-3.5 h-full rounded-[var(--r-pill)] text-[13px] font-medium transition-all duration-200 cursor-pointer outline-none',
              isSelected
                ? 'text-[var(--ink-0)] font-semibold shadow-[var(--highlight-top)] bg-[var(--glass-2-bg)] border border-[var(--glass-2-border)]'
                : 'text-[var(--ink-1)] hover:text-[var(--ink-0)]'
            )}
          >
            <span>{opt.label}</span>
            {opt.badge !== undefined && (
              <span
                className={cn(
                  'text-[11px] px-1.5 py-0.2 rounded-full font-mono tabular-nums leading-tight',
                  isSelected
                    ? 'bg-[var(--accent)]/20 text-[var(--accent)]'
                    : 'bg-white/10 text-[var(--ink-2)]'
                )}
              >
                {opt.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

