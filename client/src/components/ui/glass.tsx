'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  tier?: 't1' | 't2' | 't3' | 'emerald';
}

const GLASS_TIERS = {
  t1: 'glass-t1 rounded-2xl',
  t2: 'glass-t2 rounded-2xl',
  t3: 'glass-t3 rounded-2xl',
  emerald:
    'rounded-2xl bg-gradient-to-br from-[#0E1E17] via-[#0D0D10] to-[#0D0D10] border border-[#10B981]/30 shadow-[0_12px_32px_-8px_rgba(16,185,129,0.18)]',
};

export const GlassPanel = React.forwardRef<HTMLDivElement, GlassPanelProps>(
  ({ className, tier = 't1', ...props }, ref) => (
    <div ref={ref} className={cn(GLASS_TIERS[tier], className)} {...props} />
  ),
);
GlassPanel.displayName = 'GlassPanel';
