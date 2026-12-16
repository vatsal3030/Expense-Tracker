import React from 'react';
import { cn } from '@/lib/utils';

interface ReceiptEdgeProps {
  position: 'top' | 'bottom';
  className?: string;
}

/**
 * Signature perforated torn-paper edge borrowed from the Owino landing page.
 * Use strictly for moments of record: settlement confirmations, receipt reviews,
 * and shareable summary cards.
 */
export function ReceiptEdge({ position, className }: ReceiptEdgeProps) {
  const isTop = position === 'top';
  return (
    <div
      aria-hidden="true"
      className={cn('w-full h-3 overflow-hidden select-none leading-none', className)}
    >
      <div
        className="w-full h-full"
        style={{
          backgroundImage: isTop
            ? 'radial-gradient(circle at 8px 0px, transparent 6px, var(--paper, #F3F7F2) 6.5px)'
            : 'radial-gradient(circle at 8px 12px, transparent 6px, var(--paper, #F3F7F2) 6.5px)',
          backgroundSize: '16px 12px',
          backgroundRepeat: 'repeat-x',
        }}
      />
    </div>
  );
}
