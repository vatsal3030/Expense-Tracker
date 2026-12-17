'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export type CardVariant = 'default' | 'elevated' | 'inset' | 'emerald' | 'interactive';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
}

const CARD_VARIANTS: Record<CardVariant, string> = {
  default:
    'bg-[var(--surface-1)] border border-[var(--line)] shadow-[var(--shadow-md)]',
  elevated:
    'bg-[var(--surface-2)] border border-[var(--line)] shadow-[0_14px_36px_-10px_rgba(0,0,0,0.55)]',
  inset:
    'bg-[var(--canvas)] border border-[var(--line-subtle)]',
  emerald:
    'bg-gradient-to-br from-[#17352B] via-[var(--surface-1)] to-[var(--surface-1)] border border-[var(--accent-border)] shadow-[0_12px_32px_-8px_rgba(15,79,57,0.34)]',
  interactive:
    'bg-[var(--surface-1)] border border-[var(--line)] transition-all duration-150 ease-out hover:-translate-y-[1px] hover:bg-[var(--surface-2)] hover:border-[var(--line-hover)] hover:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.55)] active:translate-y-0 active:scale-[0.995] cursor-pointer',
};

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = 'default', ...props }, ref) => (
    <div
      ref={ref}
      className={cn(
        'rounded-xl text-[var(--text-1)]',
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
      'text-[15px] font-semibold tracking-[-0.01em] text-[var(--text-1)]',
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
    className={cn('text-xs text-[var(--text-2)] leading-relaxed', className)}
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
      'flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5 border-t border-[var(--line-subtle)]',
      className,
    )}
    {...props}
  />
));
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent };
