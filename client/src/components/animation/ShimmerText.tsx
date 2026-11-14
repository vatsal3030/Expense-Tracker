'use client';

import React from 'react';
import { useReducedMotion } from 'motion/react';

interface ShimmerTextProps {
  children: React.ReactNode;
  className?: string;
  shimmerColor?: string;
  duration?: number;
}

/**
 * ShimmerText creates a fluid iridescent light sweep across text.
 * Inspired by React Bits & Magic UI Text Shimmer, ideal for badges,
 * key value propositions, and FinTech stat highlights.
 */
export default function ShimmerText({
  children,
  className = '',
  shimmerColor = '#34D399',
  duration = 3,
}: ShimmerTextProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <span className={className}>{children}</span>;
  }

  return (
    <span
      style={
        {
          '--shimmer-color': shimmerColor,
          '--shimmer-duration': `${duration}s`,
        } as React.CSSProperties
      }
      className={`inline-block bg-[length:250%_100%] bg-clip-text text-transparent animate-shimmer-sweep bg-gradient-to-r from-emerald-400 via-teal-200 to-emerald-400 font-bold ${className}`}
    >
      {children}
    </span>
  );
}

