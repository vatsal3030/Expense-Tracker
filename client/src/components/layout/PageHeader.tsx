'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export interface PageHeaderProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 sm:mb-8',
        className
      )}
    >
      <div>
        <h1 className="text-[24px] sm:text-[28px] font-semibold tracking-tight text-[var(--ink-0)] leading-tight">
          {title}
        </h1>
        {subtitle && (
          <p className="text-[14px] sm:text-[15px] text-[var(--ink-1)] mt-1 leading-snug">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {actions}
        </div>
      )}
    </div>
  );
}

export default PageHeader;
