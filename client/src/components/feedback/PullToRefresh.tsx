'use client';

import React from 'react';

interface PullToRefreshProps {
  onRefresh?: () => Promise<void> | void;
  children: React.ReactNode;
  className?: string;
}

/**
 * Mobile-safe pass-through container.
 * Custom JS pointer-interception removed to preserve native iOS Safari and Android Chrome
 * inertial document scrolling and native browser pull-to-refresh (Prompt 03 Section 3.1).
 */
export default function PullToRefresh({
  children,
  className = '',
}: PullToRefreshProps) {
  return <div className={className}>{children}</div>;
}
