'use client';

import * as React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { haptic } from '@/components/feedback/haptic';
import { SPRING_SNAPPY } from '@/lib/motion';
import { cn } from '@/lib/utils';

export interface SegmentedOption<T extends string = string> {
  value: T;
  label: string;
  shortLabel?: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

export interface SegmentedControlProps<T extends string = string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
  size?: 'sm' | 'md';
  fullWidthOnMobile?: boolean;
  mobileDisplay?: 'auto' | 'icons' | 'labels';
  'aria-label'?: string;
}

export function SegmentedControl<T extends string = string>({
  options,
  value,
  onChange,
  className,
  size = 'md',
  fullWidthOnMobile = false,
  mobileDisplay = 'auto',
  'aria-label': ariaLabel = 'View selector',
}: SegmentedControlProps<T>) {
  const layoutGroupId = React.useId().replace(/:/g, '');
  const reducedMotion = useReducedMotion();

  const allHaveIcons = options.length > 0 && options.every((opt) => Boolean(opt.icon));
  const useIconOnlyOnMobile =
    allHaveIcons &&
    (mobileDisplay === 'icons' ||
      (mobileDisplay === 'auto' && options.length >= 3));

  const stretchMobile = fullWidthOnMobile || useIconOnlyOnMobile;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex items-center gap-1 rounded-xl bg-[var(--surface-1)] border border-[var(--line)] p-1',
        'max-w-full overflow-x-auto no-scrollbar',
        stretchMobile && 'flex w-full sm:inline-flex sm:w-auto',
        className,
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const displayLabel = opt.shortLabel || opt.label;

        return (
          <button
            key={opt.value}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={opt.label}
            title={opt.label}
            onClick={() => {
              if (!active) {
                haptic('tick');
                onChange(opt.value);
              }
            }}
            className={cn(
              'relative inline-flex items-center justify-center rounded-lg transition-colors duration-150 cursor-pointer active:scale-[0.97]',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]/60',
              size === 'sm'
                ? 'h-8 sm:h-8 px-2.5 sm:px-3 text-xs gap-1.5'
                : 'h-9 sm:h-9 px-2.5 sm:px-4 text-[12px] sm:text-[13px] gap-1.5',
              stretchMobile ? 'flex-1 min-w-0 sm:flex-initial' : 'shrink-0 min-w-0',
              useIconOnlyOnMobile && 'px-1.5 sm:px-3',
              active
                ? 'text-[var(--brand-primary-fg)] font-semibold'
                : 'text-[var(--text-2)] font-medium hover:text-[var(--text-1)] hover:bg-white/[0.04]',
            )}
          >
            {active ? (
              <motion.span
                layoutId={`owino-seg-${layoutGroupId}`}
                aria-hidden="true"
                transition={
                  reducedMotion
                    ? { duration: 0 }
                    : SPRING_SNAPPY
                }
                className="absolute inset-0 rounded-lg bg-[var(--brand-primary)] border border-[rgba(243,247,242,0.16)] shadow-[inset_0_1px_0_rgba(243,247,242,0.18),0_2px_10px_-2px_rgba(0,0,0,0.42)]"
              />
            ) : null}

            <span className="relative z-10 inline-flex items-center justify-center gap-1.5 min-w-0">
              {opt.icon ? (
                <span
                  className={cn(
                    'shrink-0 inline-flex items-center justify-center transition-transform duration-150',
                    active && 'scale-[1.06]',
                  )}
                >
                  {opt.icon}
                </span>
              ) : null}

              <span
                className={cn(
                  'truncate',
                  useIconOnlyOnMobile ? 'hidden sm:inline' : 'inline',
                )}
              >
                {displayLabel}
              </span>

              {opt.badge !== undefined ? (
                <span
                  className={cn(
                    'inline-flex h-4 min-w-[16px] items-center justify-center rounded-md px-1 text-[10px] font-bold tabular-nums leading-none shrink-0',
                    active
                      ? 'bg-white/[0.16] text-[var(--brand-primary-fg)]'
                      : 'bg-white/[0.09] text-[var(--text-1)]',
                  )}
                >
                  {opt.badge}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}
