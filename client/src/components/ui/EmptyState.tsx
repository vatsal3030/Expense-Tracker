'use client';

import * as React from 'react';
import Link from 'next/link';
import { type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, buttonVariants } from './button';

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  secondaryHref?: string;
  onSecondaryAction?: () => void;
  tone?: 'emerald' | 'neutral';
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionHref,
  onAction,
  secondaryLabel,
  secondaryHref,
  onSecondaryAction,
  tone = 'emerald',
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'rounded-2xl bg-[#0D0D10] border border-white/[0.09] flex flex-col items-center justify-center text-center',
        compact ? 'px-4 py-8' : 'px-6 py-12 sm:py-14',
        className,
      )}
    >
      <div
        className={cn(
          'mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl border',
          tone === 'emerald'
            ? 'bg-[#10B981]/12 border-[#10B981]/30 text-[#34D399]'
            : 'bg-white/[0.05] border-white/[0.10] text-[#A1A1AA]',
        )}
      >
        <Icon className="h-5 w-5" />
      </div>

      <h3 className="text-[15px] font-semibold text-[#F5F5F7]">{title}</h3>

      {description ? (
        <p className="mt-1.5 max-w-sm text-xs sm:text-[13px] text-[#A1A1AA] leading-relaxed">
          {description}
        </p>
      ) : null}

      {(actionLabel || secondaryLabel) ? (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {actionLabel && actionHref ? (
            <Link href={actionHref} className={buttonVariants({ variant: 'primary', size: 'sm' })}>
              {actionLabel}
            </Link>
          ) : actionLabel && onAction ? (
            <Button variant="primary" size="sm" onClick={onAction}>
              {actionLabel}
            </Button>
          ) : null}

          {secondaryLabel && secondaryHref ? (
            <Link
              href={secondaryHref}
              className={buttonVariants({ variant: 'secondary', size: 'sm' })}
            >
              {secondaryLabel}
            </Link>
          ) : secondaryLabel && onSecondaryAction ? (
            <Button variant="secondary" size="sm" onClick={onSecondaryAction}>
              {secondaryLabel}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
