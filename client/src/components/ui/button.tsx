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
      'inline-flex items-center justify-center whitespace-nowrap rounded-full text-sm font-semibold ring-offset-background transition-all duration-180 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 select-none cursor-pointer';

    const variants = {
      default:
        'bg-gradient-to-b from-emerald-400 to-emerald-600 text-slate-950 font-bold hover:brightness-110 shadow-[0_4px_16px_-2px_rgba(16,185,129,0.5),inset_0_1px_0_0_rgba(255,255,255,0.5)] border border-emerald-300/40 active:scale-[0.97]',
      destructive:
        'border border-rose-500/30 border-t-rose-400/40 bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.20)] active:scale-[0.97]',
      outline:
        'border border-white/14 border-t-white/30 bg-white/[0.04] hover:bg-white/[0.09] text-slate-200 backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.20),0_2px_6px_rgba(0,0,0,0.2)] active:scale-[0.97]',
      secondary:
        'border border-white/14 border-t-white/35 bg-white/[0.08] hover:bg-white/[0.14] text-slate-100 backdrop-blur-xl shadow-[inset_0_1px_0_0_rgba(255,255,255,0.28),0_2px_8px_rgba(0,0,0,0.3)] active:scale-[0.97]',
      ghost:
        'hover:bg-white/[0.07] text-slate-300 hover:text-white active:scale-[0.97]',
      link:
        'text-emerald-400 underline-offset-4 hover:underline p-0 h-auto',
    };

    const sizes = {
      default: 'h-10 px-5 py-2 text-sm',
      sm: 'h-8 px-3.5 text-xs',
      lg: 'h-11 px-7 text-sm font-bold',
      icon: 'h-10 w-10 p-0 rounded-full',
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
