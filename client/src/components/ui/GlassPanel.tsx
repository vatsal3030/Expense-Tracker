'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  level?: 1 | 2 | 3;
  tint?: boolean;
}

export const GlassPanel = React.forwardRef<HTMLDivElement, GlassPanelProps>(
  ({ className, level = 1, tint = false, children, ...props }, ref) => {
    const levelClass =
      level === 3
        ? 'glass--overlay'
        : level === 2
        ? 'glass--raised'
        : 'glass';

    return (
      <div
        ref={ref}
        className={cn(
          levelClass,
          tint && 'bg-[var(--glass-tint-accent)] border-[rgba(52,211,153,0.35)]',
          className
        )}
        {...props}
      >
        {children}
      </div>
    );
  }
);

GlassPanel.displayName = 'GlassPanel';

