'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive' | 'outline' | 'default';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'default', disabled, ...props }, ref) => {
    // Normalise default -> primary
    const resolvedVariant = variant === 'default' ? 'primary' : variant;

    const baseStyles =
      'inline-flex items-center justify-center whitespace-nowrap rounded-[var(--r-md)] text-[14px] font-semibold transition-all duration-150 select-none cursor-pointer focus-visible:outline-none focus-visible:ring-0 disabled:opacity-45 disabled:cursor-not-allowed disabled:shadow-none disabled:active:scale-100';

    const variants = {
      primary:
        'bg-[var(--accent)] text-[var(--on-accent)] [box-shadow:inset_0_1px_0_rgba(255,255,255,0.35),0_6px_16px_-6px_rgba(16,185,129,0.5)] hover:brightness-105 active:scale-[0.98]',
      secondary:
        'glass text-[var(--ink-0)] border border-[var(--glass-1-border)] hover:bg-white/[0.06] active:scale-[0.98]',
      outline:
        'glass text-[var(--ink-0)] border border-[var(--glass-1-border)] hover:bg-white/[0.06] active:scale-[0.98]',
      ghost:
        'bg-transparent text-[var(--ink-1)] hover:text-[var(--ink-0)] hover:bg-white/[0.06] active:scale-[0.98]',
      destructive:
        'glass text-[var(--neg)] border border-[var(--neg)]/30 hover:bg-[var(--neg)]/10 active:scale-[0.98]',
    };

    const sizes = {
      default: 'h-10 px-4 py-2',
      sm: 'h-8 px-3 text-[13px] rounded-[var(--r-sm)]',
      lg: 'h-12 px-6 text-[15px] rounded-[var(--r-md)]',
      icon: 'h-10 w-10 p-0',
    };

    return (
      <button
        ref={ref}
        disabled={disabled}
        className={cn(baseStyles, variants[resolvedVariant] || variants.primary, sizes[size], className)}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export interface IconButtonProps extends ButtonProps {
  'aria-label': string; // Mandatory accessibility aria-label per Section 6
}

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ className, variant = 'secondary', size = 'icon', ...props }, ref) => {
    return (
      <Button
        ref={ref}
        variant={variant}
        size={size}
        className={cn('w-10 h-10 p-0', className)}
        {...props}
      />
    );
  }
);
IconButton.displayName = 'IconButton';

export { Button, IconButton };
