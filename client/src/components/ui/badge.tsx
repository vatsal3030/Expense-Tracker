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
      'border-emerald-500/30 border-t-emerald-400/50 bg-emerald-500/15 text-emerald-400 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.20)]',
    secondary:
      'border-white/12 border-t-white/28 bg-white/[0.06] text-slate-200 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.20)]',
    success:
      'border-emerald-500/30 border-t-emerald-400/50 bg-emerald-500/15 text-emerald-400 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.20)]',
    warning:
      'border-amber-500/30 border-t-amber-400/50 bg-amber-500/15 text-amber-400 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.20)]',
    destructive:
      'border-rose-500/30 border-t-rose-400/40 bg-rose-500/15 text-rose-400 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.20)]',
    outline:
      'border-white/14 border-t-white/25 text-slate-300 bg-transparent',
  };

  return (
    <div
      className={cn(
        'inline-flex h-6 items-center rounded-full border px-2.5 text-xs font-semibold tracking-tight transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}

export { Badge };
