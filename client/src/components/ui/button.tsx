'use client';

import * as React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ButtonVariant =
  | 'default'
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'ghost'
  | 'destructive'
  | 'subtle'
  | 'emerald-outline';

export type ButtonSize = 'xs' | 'sm' | 'default' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  default:
    'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] font-semibold hover:bg-[var(--brand-primary-hover,var(--brand-primary))] hover:brightness-105 border border-[rgba(243,247,242,0.16)] shadow-[0_4px_14px_-4px_rgba(15,79,57,0.55),inset_0_1px_0_rgba(243,247,242,0.18)]',
  primary:
    'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] font-semibold hover:bg-[var(--brand-primary-hover,var(--brand-primary))] hover:brightness-105 border border-[rgba(243,247,242,0.16)] shadow-[0_4px_14px_-4px_rgba(15,79,57,0.55),inset_0_1px_0_rgba(243,247,242,0.18)]',
  secondary:
    'bg-[var(--surface-2)] text-[var(--text-1)] font-medium border border-[var(--line)] hover:bg-[var(--surface-3)] hover:border-[var(--line-hover)]',
  outline:
    'bg-transparent text-[var(--text-1)] font-medium border border-[var(--line)] hover:bg-white/[0.05] hover:border-[var(--line-hover)]',
  'emerald-outline':
    'bg-[var(--accent-soft)] text-[var(--accent-text)] font-medium border border-[var(--accent-border)] hover:brightness-110',
  ghost:
    'bg-transparent text-[var(--text-2)] font-medium border border-transparent hover:bg-white/[0.06] hover:text-[var(--text-1)]',
  subtle:
    'bg-white/[0.06] text-[var(--text-1)] font-medium border border-[var(--line-subtle)] hover:bg-white/[0.11]',
  destructive:
    'bg-[#FB7185]/12 text-[#FB7185] font-semibold border border-[#FB7185]/35 hover:bg-[#FB7185]/22 hover:border-[#FB7185]/55',
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  xs: 'h-7 px-2.5 text-xs rounded-md gap-1',
  sm: 'h-8 sm:h-9 px-3 text-xs rounded-lg gap-1.5',
  default: 'h-9 sm:h-10 px-3.5 sm:px-4 text-[13px] rounded-lg gap-2',
  md: 'h-9 sm:h-10 px-3.5 sm:px-4 text-[13px] rounded-lg gap-2',
  lg: 'h-10 sm:h-11 px-4 sm:px-5 text-sm rounded-lg gap-2',
  icon: 'h-9 w-9 sm:h-10 sm:w-10 rounded-lg p-0 shrink-0',
};

export function buttonVariants({
  variant = 'default',
  size = 'default',
  className,
}: {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
} = {}) {
  return cn(
    'inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 cursor-pointer select-none',
    'active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-text)]/60 focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--canvas)]',
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    className,
  );
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'default', loading, disabled, children, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={buttonVariants({ variant, size, className })}
      {...props}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin shrink-0" /> : null}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';

export { Button };
