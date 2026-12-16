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
    'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] font-semibold hover:brightness-110 border border-[var(--brand-primary)] shadow-[0_0_20px_-4px_var(--accent-soft)]',
  primary:
    'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] font-semibold hover:brightness-110 border border-[var(--brand-primary)] shadow-[0_0_20px_-4px_var(--accent-soft)]',
  secondary:
    'bg-[#141418] text-[#F5F5F7] font-medium border border-white/[0.12] hover:bg-[#1B1B21] hover:border-white/[0.20]',
  outline:
    'bg-transparent text-[#E4E4E7] font-medium border border-white/[0.14] hover:bg-white/[0.05] hover:border-white/[0.24]',
  'emerald-outline':
    'bg-[#10B981]/[0.10] text-[#34D399] font-medium border border-[#10B981]/35 hover:bg-[#10B981]/[0.18] hover:border-[#10B981]/55',
  ghost:
    'bg-transparent text-[#A1A1AA] font-medium border border-transparent hover:bg-white/[0.06] hover:text-[#F5F5F7]',
  subtle:
    'bg-white/[0.06] text-[#F5F5F7] font-medium border border-white/[0.08] hover:bg-white/[0.11]',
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
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-primary)]/60 focus-visible:ring-offset-1 focus-visible:ring-offset-[#060608]',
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
