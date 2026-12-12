'use client';

import React from 'react';
import { useReducedMotion } from 'motion/react';

interface BorderBeamProps {
  className?: string;
  size?: number;
  duration?: number;
  borderWidth?: number;
  anchor?: number;
  colorFrom?: string;
  colorTo?: string;
  delay?: number;
}

/**
 * BorderBeam creates an animated liquid light beam traveling along the container's perimeter.
 * Inspired by Magic UI's BorderBeam, bringing sleek Apple visionOS / FinTech luminescence
 * to highlight high-priority cards, badges, and interactive controls.
 */
export default function BorderBeam({
  className = '',
  size = 200,
  duration = 8,
  anchor = 90,
  borderWidth = 1.5,
  colorFrom = '#FFFFFF',
  colorTo = '#06B6D4',
  delay = 0,
}: BorderBeamProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) return null;

  return (
    <div
      style={
        {
          '--size': `${size}px`,
          '--duration': `${duration}s`,
          '--anchor': `${anchor}%`,
          '--border-width': `${borderWidth}px`,
          '--color-from': colorFrom,
          '--color-to': colorTo,
          '--delay': `-${delay}s`,
        } as React.CSSProperties
      }
      className={`pointer-events-none absolute inset-0 rounded-[inherit] [border:calc(var(--border-width)*1px)_solid_transparent] ![mask-clip:padding-box,border-box] ![mask-composite:intersect] [mask:linear-gradient(transparent,transparent),linear-gradient(white,white)] ${className}`}
    >
      <div
        className="absolute aspect-square w-[calc(var(--size)*1px)] animate-border-beam [animation-delay:var(--delay)] [background:radial-gradient(ellipse_at_center,var(--color-from)_0%,var(--color-to)_50%,transparent_75%)] [offset-anchor:calc(var(--anchor)*1%)_50%] [offset-path:rect(0_auto_auto_0_round_calc(var(--size)*1px))]"
      />
    </div>
  );
}

