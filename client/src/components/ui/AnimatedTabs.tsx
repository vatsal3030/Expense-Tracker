'use client';

import React, { useId } from 'react';
import { motion } from 'motion/react';
import { MOTION_DURATION, SPRING_SNAPPY, triggerHaptic, useMotionOk } from '@/lib/motion';
import { cn } from '@/lib/utils';

export interface AnimatedTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: number;
  icon?: React.ReactNode;
  disabled?: boolean;
}

interface AnimatedTabsProps<T extends string = string> {
  tabs: AnimatedTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  layoutId?: string;
  ariaLabel?: string;
  className?: string;
  fullWidth?: boolean;
}

/**
 * Shared-layout animated tab bar using Motion for React.
 * Slides a pill indicator under the active tab (stiffness 500, damping 38),
 * enforces 44px minimum touch targets, and respects prefers-reduced-motion.
 */
export function AnimatedTabs<T extends string = string>({
  tabs,
  value,
  onChange,
  layoutId,
  ariaLabel = 'Tabs',
  className,
  fullWidth = false,
}: AnimatedTabsProps<T>) {
  const autoId = useId();
  const pillLayoutId = layoutId ?? `owino-tabs-${autoId}`;
  const motionOk = useMotionOk();

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const enabled = tabs.filter((t) => !t.disabled);
    const currentIndex = enabled.findIndex((t) => t.id === value);
    if (currentIndex === -1) return;

    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % enabled.length;
    else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + enabled.length) % enabled.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = enabled.length - 1;

    if (nextIndex !== -1) {
      e.preventDefault();
      const target = enabled[nextIndex];
      triggerHaptic('light');
      onChange(target.id);
    }
  };

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={cn(
        'inline-flex items-center gap-1 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] p-1 overflow-x-auto no-scrollbar max-w-full',
        fullWidth && 'flex w-full',
        className,
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            tabIndex={isActive ? 0 : -1}
            disabled={tab.disabled}
            onClick={() => {
              if (tab.disabled || isActive) return;
              triggerHaptic('light');
              onChange(tab.id);
            }}
            className={cn(
              'relative inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-md px-3.5 text-sm font-medium whitespace-nowrap transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-[var(--brand-primary)]',
              fullWidth && 'flex-1',
              isActive
                ? 'text-[var(--text-1)]'
                : 'text-[var(--text-2)] hover:text-[var(--text-1)]',
              tab.disabled && 'opacity-45 cursor-not-allowed',
            )}
          >
            {isActive ? (
              <motion.span
                layoutId={pillLayoutId}
                aria-hidden="true"
                className="absolute inset-0 rounded-md border border-[var(--line-hover)] bg-[var(--surface-highest)] shadow-sm"
                transition={
                  motionOk
                    ? SPRING_SNAPPY
                    : { duration: MOTION_DURATION.reduced }
                }
              />
            ) : null}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {tab.icon ? <span className="shrink-0">{tab.icon}</span> : null}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' ? (
                <span
                  className={cn(
                    'inline-flex min-w-[20px] items-center justify-center rounded-md px-1.5 py-0.5 text-[12px] font-semibold tabular-nums',
                    isActive
                      ? 'bg-[var(--accent-soft)] text-[var(--brand-primary)]'
                      : 'bg-[var(--surface-3)] text-[var(--text-2)]',
                  )}
                >
                  {tab.count}
                </span>
              ) : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default AnimatedTabs;
