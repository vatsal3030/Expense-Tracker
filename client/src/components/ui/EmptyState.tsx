'use client';

import * as React from 'react';
import { Button } from './button';
import { cn } from '@/lib/utils';

export interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'glass p-8 sm:p-12 rounded-[var(--r-lg)] flex flex-col items-center justify-center text-center max-w-md mx-auto my-6',
        className
      )}
    >
      <div className="w-14 h-14 rounded-[var(--r-lg)] glass flex items-center justify-center text-[var(--accent)] mb-4">
        {icon}
      </div>
      <h3 className="text-[18px] font-semibold text-[var(--ink-0)] mb-1.5">
        {title}
      </h3>
      <p className="text-[14px] text-[var(--ink-1)] max-w-xs mb-6">
        {description}
      </p>
      {actionLabel && onAction && (
        <Button variant="primary" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
    </div>
  );
}

