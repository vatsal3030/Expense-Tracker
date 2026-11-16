'use client';

interface SmoothScrollProps {
  children?: React.ReactNode;
}

/**
 * Native document window scrolling only (Prompt 03 Section 3.1).
 * Smooth scroll libraries removed in favor of high-performance native browser physics.
 */
export default function SmoothScroll({ children }: SmoothScrollProps) {
  return <>{children}</>;
}
