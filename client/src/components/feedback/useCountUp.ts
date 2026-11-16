'use client';

import { useState, useEffect, useRef } from 'react';

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function useCountUp(to: number, ms = 600): number {
  const [current, setCurrent] = useState(to);
  const prevRef = useRef(to);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    // If reduced motion is preferred, immediately set target value
    if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setCurrent(to);
      prevRef.current = to;
      return;
    }

    const startVal = prevRef.current;
    const diff = to - startVal;

    if (diff === 0) {
      setCurrent(to);
      return;
    }

    const startTime = performance.now();

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / ms);
      const eased = easeOutCubic(progress);
      const nextVal = startVal + diff * eased;

      setCurrent(nextVal);

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        setCurrent(to);
        prevRef.current = to;
      }
    };

    rafRef.current = requestAnimationFrame(frame);

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [to, ms]);

  return current;
}

