'use client';

import * as React from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'emerald'
  | 'success'
  | 'rose'
  | 'destructive'
  | 'amber'
  | 'warning'
  | 'indigo'
  | 'teal'
  | 'outline';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const BADGE_VARIANTS: Record<BadgeVariant, string> = {
  default: 'bg-white/[0.08] text-[#F5F5F7] border-white/[0.12]',
  secondary: 'bg-[#141418] text-[#A1A1AA] border-white/[0.10]',
  emerald: 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30',
  success: 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30',
  rose: 'bg-[#FB7185]/14 text-[#FB7185] border-[#FB7185]/30',
  destructive: 'bg-[#FB7185]/14 text-[#FB7185] border-[#FB7185]/30',
  amber: 'bg-[#FBBF24]/14 text-[#FBBF24] border-[#FBBF24]/30',
  warning: 'bg-[#FBBF24]/14 text-[#FBBF24] border-[#FBBF24]/30',
  indigo: 'bg-[#818CF8]/14 text-[#818CF8] border-[#818CF8]/30',
  teal: 'bg-[#2DD4BF]/14 text-[#2DD4BF] border-[#2DD4BF]/30',
  outline: 'bg-transparent text-[#A1A1AA] border-white/[0.14]',
};

export function badgeVariants({
  variant = 'default',
  className,
}: {
  variant?: BadgeVariant;
  className?: string;
} = {}) {
  return cn(
    'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium leading-tight whitespace-nowrap',
    BADGE_VARIANTS[variant],
    className,
  );
}

function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return <span className={badgeVariants({ variant, className })} {...props} />;
}

export { Badge };
