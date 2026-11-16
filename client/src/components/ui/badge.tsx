'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'success' | 'warning' | 'destructive' | 'outline';
}

function Badge({
  className,
  variant = 'default',
  ...props
}: BadgeProps) {
  const variants = {
    default:
      'border-emerald-500/25 bg-emerald-500/15 text-emerald-400',
    secondary:
      'border-white/10 bg-white/[0.07] text-slate-300',
    success:
      'border-emerald-500/25 bg-emerald-500/15 text-emerald-400',
    warning:
      'border-amber-500/25 bg-amber-500/15 text-amber-400',
    destructive:
      'border-rose-500/25 bg-rose-500/15 text-rose-400',
    outline:
      'border-white/10 text-slate-300 bg-transparent',
  };

  return (
    <div
      className={cn(
        'inline-flex h-6 items-center rounded-md border px-2.5 text-xs font-medium tracking-tight transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export { Badge };
