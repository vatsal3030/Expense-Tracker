'use client';

import React, { forwardRef } from 'react';

export interface GlassProps extends React.HTMLAttributes<HTMLDivElement> {
  children?: React.ReactNode;
  className?: string;
  glow?: 'positive' | 'negative' | 'warning' | 'none';
}

/**
 * Tier 1: Flat Solid for list rows, tables, high-density forms.
 * 0 blur budget consumption, solid 60fps scrolling on mobile.
 */
export const GlassT1 = forwardRef<HTMLDivElement, GlassProps>(
  ({ children, className = '', ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`glass-t1 rounded-2xl ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);
GlassT1.displayName = 'GlassT1';

/**
 * Tier 2: Frosted Glass for cards, headers, bottom docks.
 * Uses backdrop blur + specular rim gradients.
 */
export const GlassT2 = forwardRef<HTMLDivElement, GlassProps>(
  ({ children, className = '', glow = 'none', ...props }, ref) => {
    const glowClass =
      glow === 'positive'
        ? 'shadow-[0_0_24px_rgba(16,185,129,0.20)] border-[rgba(16,185,129,0.35)]'
        : glow === 'negative'
        ? 'shadow-[0_0_24px_rgba(244,63,94,0.20)] border-[rgba(244,63,94,0.35)]'
        : glow === 'warning'
        ? 'shadow-[0_0_24px_rgba(245,158,11,0.20)] border-[rgba(245,158,11,0.35)]'
        : '';

    return (
      <div
        ref={ref}
        className={`glass-t2 rounded-3xl ${glowClass} ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);
GlassT2.displayName = 'GlassT2';

/**
 * Tier 3: Optical Refractive Glass for Hero KPIs & Modal Panels.
 * Maximum 2 per viewport to respect device render budgets.
 */
export const GlassT3 = forwardRef<HTMLDivElement, GlassProps>(
  ({ children, className = '', ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={`glass-t3 rounded-3xl ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);
GlassT3.displayName = 'GlassT3';
