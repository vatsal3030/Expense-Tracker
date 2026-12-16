'use client';

import React from 'react';
import { motion } from 'motion/react';
import { MOTION_DURATION, useMotionOk } from '@/lib/motion';
import { cn } from '@/lib/utils';

interface SuccessStampProps {
  label?: string;
  size?: number;
  tone?: 'paper' | 'dark';
  className?: string;
}

/**
 * Circular SVG check draw (450ms strokeDashoffset) paired with a tilted -4deg
 * confirmation stamp ("Settled" by default). Respects prefers-reduced-motion.
 */
export function SuccessStamp({
  label = 'Settled',
  size = 64,
  tone = 'paper',
  className,
}: SuccessStampProps) {
  const motionOk = useMotionOk();
  const isPaper = tone === 'paper';

  const strokeColor = isPaper ? '#065F46' : '#2FD39A';
  const ringBg = isPaper ? 'rgba(6, 95, 70, 0.10)' : 'rgba(47, 211, 154, 0.14)';

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn('inline-flex flex-col items-center gap-2 select-none', className)}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="overflow-visible"
      >
        <motion.circle
          cx="32"
          cy="32"
          r="27"
          fill={ringBg}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: motionOk ? 0.25 : MOTION_DURATION.reduced }}
        />
        <motion.circle
          cx="32"
          cy="32"
          r="27"
          stroke={strokeColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          initial={{ pathLength: motionOk ? 0 : 1, opacity: motionOk ? 1 : 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={
            motionOk
              ? { duration: 0.45, ease: [0.16, 1, 0.3, 1] }
              : { duration: MOTION_DURATION.reduced }
          }
        />
        <motion.path
          d="M20 33.5L28.5 41.5L44.5 23.5"
          stroke={strokeColor}
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: motionOk ? 0 : 1, opacity: motionOk ? 1 : 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={
            motionOk
              ? { duration: 0.45, delay: 0.18, ease: [0.16, 1, 0.3, 1] }
              : { duration: MOTION_DURATION.reduced }
          }
        />
      </svg>

      {label ? (
        <motion.span
          initial={
            motionOk
              ? { opacity: 0, scale: 1.24, rotate: -10 }
              : { opacity: 0, rotate: -4 }
          }
          animate={{ opacity: 1, scale: 1, rotate: -4 }}
          transition={
            motionOk
              ? {
                  type: 'spring',
                  stiffness: 420,
                  damping: 22,
                  delay: 0.22,
                }
              : { duration: MOTION_DURATION.reduced }
          }
          className={cn(
            'inline-flex items-center rounded-md border-2 px-3 py-0.5 text-xs font-extrabold tracking-wide',
            isPaper
              ? 'border-[#065F46] bg-[#2FD39A]/18 text-[#065F46]'
              : 'border-[#2FD39A] bg-[#2FD39A]/15 text-[#2FD39A]',
          )}
        >
          {label}
        </motion.span>
      ) : null}
    </div>
  );
}

export default SuccessStamp;
