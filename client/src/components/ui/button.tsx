'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-medium ring-offset-background transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none';

    const variants = {
      default:
        'bg-emerald-500 text-slate-950 font-semibold hover:bg-emerald-400 shadow-[0_4px_14px_-3px_rgba(16,185,129,0.45)] border-t border-white/30 active:scale-[0.98]',
      destructive:
        'border border-rose-500/30 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 active:scale-[0.98]',
      outline:
        'border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] text-slate-100 backdrop-blur-md shadow-sm active:scale-[0.98]',
      secondary:
        'border border-white/10 bg-white/[0.06] hover:bg-white/[0.10] text-slate-100 backdrop-blur-md active:scale-[0.98]',
      ghost:
        'hover:bg-white/[0.06] text-slate-300 hover:text-white',
      link:
        'text-emerald-400 underline-offset-4 hover:underline p-0 h-auto',
    };

    const sizes = {
      default: 'h-10 px-4 py-2 text-sm',
      sm: 'h-8 rounded-md px-3 text-xs',
      lg: 'h-11 rounded-lg px-6 text-sm font-semibold',
      icon: 'h-10 w-10 p-0',
    };

    return (
      <button
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button };
