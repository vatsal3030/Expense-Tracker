'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

export default function TopProgress() {
  const pathname = usePathname();
  const [progress, setProgress] = useState(0);
  const [visible, setVisible] = useState(false);
  const progressRef = useRef(0);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  // Complete progress on route commit
  useEffect(() => {
    if (progressRef.current > 0) {
      setProgress(100);
      const timer = setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 220);
      return () => clearTimeout(timer);
    }
  }, [pathname]);

  // Global listener for link clicks & nav pointerdown to trigger early progress
  useEffect(() => {
    const handleNavigationStart = (e: MouseEvent | PointerEvent) => {
      const target = (e.target as HTMLElement)?.closest('a');
      if (!target || !target.href) return;

      // Only handle internal links
      const url = new URL(target.href, window.location.origin);
      if (url.origin === window.location.origin && url.pathname !== window.location.pathname) {
        setVisible(true);
        setProgress(25);
        setTimeout(() => setProgress((p) => (p > 0 && p < 80 ? 68 : p)), 120);
        setTimeout(() => setProgress((p) => (p > 0 && p < 90 ? 84 : p)), 350);
      }
    };

    document.addEventListener('click', handleNavigationStart, { capture: true });
    return () => {
      document.removeEventListener('click', handleNavigationStart, { capture: true });
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      role="progressbar"
      aria-label="Navigation progress"
      aria-valuenow={progress}
      aria-valuemin={0}
      aria-valuemax={100}
      className="fixed top-0 left-0 right-0 h-[2.5px] pointer-events-none transition-all duration-200"
      style={{
        zIndex: 'var(--z-loader)',
        marginTop: 'var(--safe-top, 0px)',
      }}
    >
      <div
        className="h-full bg-gradient-to-r from-[#10B981]/60 via-[#10B981] to-[#34D399] shadow-[0_0_10px_rgba(16,185,129,0.65)] transition-all duration-200 ease-out"
        style={{
          width: `${progress}%`,
        }}
      />
    </div>
  );
}
