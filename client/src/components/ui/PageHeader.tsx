'use client';

import * as React from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { buttonVariants, type ButtonVariant } from './button';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  controls?: React.ReactNode;
  actions?: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  badge?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  controls,
  actions,
  backHref,
  backLabel = 'Back',
  badge,
  className,
}: PageHeaderProps) {
  return (
    <header className={cn('flex flex-col gap-3', className)}>
      {backHref ? (
        <div>
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A9AD] hover:text-[#F3F4F6] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </Link>
        </div>
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[22px] sm:text-2xl font-bold tracking-[-0.025em] text-[#F3F4F6] truncate">
              {title}
            </h1>
            {badge}
            {controls ? (
              <div className="hidden sm:flex items-center">{controls}</div>
            ) : null}
          </div>
          {subtitle ? (
            <p className="mt-1 text-xs sm:text-[13px] text-[#A1A9AD] leading-relaxed line-clamp-2">
              {subtitle}
            </p>
          ) : null}
        </div>

        {actions ? (
          <div className="flex items-center gap-2 shrink-0">{actions}</div>
        ) : null}
      </div>

      {controls ? (
        <div className="flex sm:hidden items-center flex-wrap gap-2">
          {controls}
        </div>
      ) : null}
    </header>
  );
}

export interface HeaderActionButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  icon: LucideIcon;
  label: string;
  variant?: ButtonVariant;
  href?: string;
  hideLabelOnMobile?: boolean;
  loading?: boolean;
}

export function HeaderActionButton({
  icon: Icon,
  label,
  variant = 'secondary',
  href,
  hideLabelOnMobile = true,
  loading = false,
  disabled,
  className,
  ...props
}: HeaderActionButtonProps) {
  const classes = cn(
    buttonVariants({ variant, size: 'sm' }),
    hideLabelOnMobile
      ? 'h-9 w-9 px-0 sm:h-9 sm:w-auto sm:px-3.5'
      : 'h-9 px-3.5',
    className,
  );

  const inner = (
    <>
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin shrink-0" />
      ) : (
        <Icon className="h-4 w-4 shrink-0" />
      )}
      <span className={hideLabelOnMobile ? 'hidden sm:inline' : 'inline'}>
        {label}
      </span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={classes} aria-label={label} title={label}>
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={classes}
      aria-label={label}
      title={label}
      aria-busy={loading || undefined}
      disabled={disabled || loading}
      {...props}
    >
      {inner}
    </button>
  );
}
