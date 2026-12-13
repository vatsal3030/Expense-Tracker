'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export type CardVariant = 'default' | 'elevated' | 'inset' | 'emerald' | 'interactive';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
}

const CARD_VARIANTS: Record<CardVariant, string> = {
  default:
    'bg-[#0D0D10] border border-white/[0.09] shadow-[0_8px_28px_-8px_rgba(0,0,0,0.65)]',
  elevated:
    'bg-[#141418] border border-white/[0.11] shadow-[0_14px_36px_-10px_rgba(0,0,0,0.75)]',
  inset:
    'bg-[#0A0A0D] border border-white/[0.07]',
  emerald:
    'bg-gradient-to-br from-[#0D1A15] via-[#0D0D10] to-[#0D0D10] border border-[#10B981]/30 shadow-[0_12px_32px_-8px_rgba(16,185,129,0.16)]',
  interactive:
    'bg-[#0D0D10] border border-white/[0.09] transition-all duration-150 ease-out hover:-translate-y-[1px] hover:bg-[#141418] hover:border-white/[0.17] hover:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.75)] active:translate-y-0 active:scale-[0.995] cursor-pointer',
};

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'rounded-xl text-[#F5F5F7]',
        CARD_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  ),
);
Card.displayName = 'Card';

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('flex flex-col gap-1 p-4 sm:p-5', className)}
    {...props}
  />
));
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<
  HTMLHeadingElement,
  React.HTMLAttributes<HTMLHeadingElement>
>(({ className, ...props }, ref) => (
  <h3
    ref={ref}
    className={cn(
      'text-[15px] font-semibold tracking-[-0.01em] text-[#F5F5F7]',
      className,
    )}
    {...props}
  />
));
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, ...props }, ref) => (
  <p
    ref={ref}
    className={cn('text-xs text-[#A1A1AA] leading-relaxed', className)}
    {...props}
  />
));
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn('px-4 pb-4 sm:px-5 sm:pb-5', className)} {...props} />
));
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 border-t border-white/[0.08]',
      className,
    )}
    {...props}
  />
));
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
