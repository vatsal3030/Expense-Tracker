'use client';

import React from 'react';
import { useCountUp } from './useCountUp';
import { formatINR } from '@/lib/utils';

interface CountUpProps {
  value: number;
  durationMs?: number;
  formatter?: (val: number) => string;
  className?: string;
  style?: React.CSSProperties;
}

export default function CountUp({
  value,
  durationMs = 600,
  formatter,
  className = '',
  style,
}: CountUpProps) {
  const current = useCountUp(value, durationMs);
  const display = formatter ? formatter(current) : formatINR(current);

  return (
    <span className={`tabular-nums ${className}`} style={style}>
      {display}
    </span>
  );
}

