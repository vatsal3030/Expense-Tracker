'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface GlassPanelProps extends React.HTMLAttributes<HTMLDivElement> {
  tier?: 't1' | 't2' | 't3' | 'emerald';
}

const GLASS_TIERS = {
  t1: 'glass-t1 rounded-xl',
  t2: 'glass-t2 rounded-xl',
  t3: 'glass-t3 rounded-xl',
  emerald:
    'rounded-xl bg-[#1D2B27] border border-[#10B981]/28 shadow-[0_8px_24px_rgba(0,0,0,0.3)]',
};

export const GlassPanel = React.forwardRef<HTMLDivElement, GlassPanelProps>(
  ({ className, tier = 't1', ...props }, ref) => (
    <div ref={ref} className={cn(GLASS_TIERS[tier], className)} {...props} />
  ),
);
GlassPanel.displayName = 'GlassPanel';
