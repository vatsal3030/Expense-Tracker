'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'neutral' | 'success' | 'warning' | 'danger' | 'default' | 'secondary' | 'destructive' | 'outline';
}

function Badge({
  className,
  variant = 'neutral',
  ...props
}: BadgeProps) {
  // Map legacy names to new Liquid Glass token variants
  let resolved = variant;
  if (variant === 'default' || variant === 'success') resolved = 'success';
  else if (variant === 'destructive') resolved = 'danger';
  else if (variant === 'secondary' || variant === 'outline') resolved = 'neutral';

  const variants = {
    neutral: 'bg-white/[0.07] text-[var(--ink-1)] border border-white/10',
    success: 'bg-[var(--pos)]/14 text-[var(--pos)] border border-[var(--pos)]/25',
    warning: 'bg-[var(--warn)]/14 text-[var(--warn)] border border-[var(--warn)]/25',
    danger: 'bg-[var(--neg)]/14 text-[var(--neg)] border border-[var(--neg)]/25',
  };

  return (
    <div
      className={cn(
        'inline-flex items-center justify-center h-6 px-2.5 rounded-[var(--r-sm)] text-[12px] font-medium leading-none whitespace-nowrap select-none transition-colors',
        variants[resolved as keyof typeof variants] || variants.neutral,
        className
      )}
      {...props}
    />
  );
}

export { Badge, Badge as Chip };
