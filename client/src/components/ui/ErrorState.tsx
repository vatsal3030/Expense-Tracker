'use client';

import * as React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from './button';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retrying?: boolean;
  compact?: boolean;
  action?: React.ReactNode;
  className?: string;
}

export function ErrorState({
  title = 'Unable to load this data',
  message = 'The server took too long or returned an error. Retry in a moment.',
  onRetry,
  retrying = false,
  compact = false,
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'rounded-xl bg-[#252B2E] border border-[#F87171]/35',
        compact
          ? 'px-4 py-3 flex items-center justify-between gap-3'
          : 'px-6 py-10 flex flex-col items-center justify-center text-center',
        className,
      )}
    >
      <div className={cn('flex items-center gap-3', !compact && 'flex-col')}>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F87171]/14 border border-[#F87171]/30 text-[#F87171]">
          <AlertTriangle className="h-4.5 w-4.5" />
        </div>
        <div className={cn(compact ? 'text-left' : 'max-w-md')}>
          <h3 className="text-sm font-semibold text-[#F3F4F6]">{title}</h3>
          <p className="mt-0.5 text-xs text-[#A1A9AD] leading-relaxed">{message}</p>
        </div>
      </div>

      {(onRetry || action) ? (
        <div className={cn('flex items-center gap-2 shrink-0', !compact && 'mt-4')}>
          {onRetry ? (
            <Button
              variant="secondary"
              size="sm"
              loading={retrying}
              onClick={onRetry}
            >
              {!retrying ? <RotateCcw className="h-3.5 w-3.5" /> : null}
              <span>Retry</span>
            </Button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  );
}
