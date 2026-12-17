'use client';

import React, { useId } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
  asLink?: boolean;
  textColor?: string;
  href?: string;
}

export function OwinoMarkSvg({
  sizePx = 36,
  strokeWidth = 3.2,
  gradPrefix = 'owino',
  className,
}: {
  sizePx?: number;
  strokeWidth?: number;
  gradPrefix?: string;
  className?: string;
}) {
  const bgId = `${gradPrefix}-bg`;
  const emeraldId = `${gradPrefix}-emerald`;
  const lightId = `${gradPrefix}-light`;
  const slashId = `${gradPrefix}-slash`;

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={bgId} x1="4" y1="4" x2="44" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#252B2E" />
          <stop offset="1" stopColor="#171A1C" />
        </linearGradient>
        <linearGradient id={emeraldId} x1="11" y1="11" x2="31" y2="27" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34D399" />
          <stop offset="1" stopColor="#087F5B" />
        </linearGradient>
        <linearGradient id={lightId} x1="17" y1="36" x2="36" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#F3F4F6" />
          <stop offset="1" stopColor="#A7F3D0" />
        </linearGradient>
        <linearGradient id={slashId} x1="16" y1="32" x2="32" y2="16" gradientUnits="userSpaceOnUse">
          <stop stopColor="#10B981" />
          <stop offset="0.5" stopColor="#F3F4F6" />
          <stop offset="1" stopColor="#34D399" />
        </linearGradient>
      </defs>

      {/* Sculpted Obsidian-Emerald Squircle */}
      <rect
        x="3"
        y="3"
        width="42"
        height="42"
        rx="12"
        fill={`url(#${bgId})`}
        stroke="rgba(52, 211, 153, 0.34)"
        strokeWidth="1.5"
      />

      {/* Subtle Corner Ledger Accent */}
      <path
        d="M34 9.5H36.5C37.6046 9.5 38.5 10.3954 38.5 11.5V14"
        stroke="rgba(52, 211, 153, 0.35)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Upper-Left Creditor Arc ("Owino O" — Emerald) */}
      <path
        d="M14.2 29.2C11.7 24.4 13.0 18.2 17.5 14.9C21.3 12.1 26.4 12.2 30.0 14.8"
        stroke={`url(#${emeraldId})`}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />

      {/* Lower-Right Settlement Arc ("Owino O" — Crisp Pearl-Mint) */}
      <path
        d="M33.8 18.8C36.3 23.6 35.0 29.8 30.5 33.1C26.7 35.9 21.6 35.8 18.0 33.2"
        stroke={`url(#${lightId})`}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
      />

      {/* Equilibrium Fair-Split Diagonal Slash */}
      <line
        x1="17.5"
        y1="30.5"
        x2="30.5"
        y2="17.5"
        stroke={`url(#${slashId})`}
        strokeWidth={Math.max(2.4, strokeWidth - 0.5)}
        strokeLinecap="round"
      />

      {/* Dual Party Balance Nodes */}
      <circle cx="19" cy="19" r="2.35" fill="#34D399" />
      <circle cx="29" cy="29" r="2.35" fill="#F3F4F6" />
    </svg>
  );
}

export default function BrandLogo({
  size = 'md',
  showText = true,
  className,
  asLink = true,
  textColor,
  href,
}: BrandLogoProps) {
  const reactId = useId().replace(/:/g, '');
  const targetHref = href !== undefined ? href : '/';

  const iconDimensions = {
    sm: { width: 28, height: 28, stroke: 3.1 },
    md: { width: 34, height: 34, stroke: 3.2 },
    lg: { width: 42, height: 42, stroke: 3.3 },
    xl: { width: 52, height: 52, stroke: 3.4 },
  }[size];

  const textStyles = {
    sm: 'text-[17px]',
    md: 'text-xl',
    lg: 'text-2xl',
    xl: 'text-3xl',
  }[size];

  const logoMark = (
    <div className="relative flex items-center justify-center shrink-0">
      <OwinoMarkSvg
        sizePx={iconDimensions.width}
        strokeWidth={iconDimensions.stroke}
        gradPrefix={`owino-${reactId}`}
        className="transition-transform duration-200 ease-out group-hover:scale-105 group-hover:-rotate-[3deg] group-active:scale-95"
      />
    </div>
  );

  const content = (
    <div className={cn('inline-flex items-center gap-2.5 group select-none cursor-pointer', className)}>
      {logoMark}
      {showText && (
        <span
          className={cn(
            'font-heading font-extrabold tracking-[-0.03em] leading-none',
            textStyles,
            textColor || 'text-[#F3F4F6]',
          )}
        >
          Owino
        </span>
      )}
    </div>
  );

  if (asLink) {
    return (
      <Link
        href={targetHref}
        className="inline-flex items-center no-underline outline-none cursor-pointer rounded-lg focus-visible:ring-2 focus-visible:ring-[#10B981]/60"
        prefetch={true}
      >
        {content}
      </Link>
    );
  }

  return content;
}
