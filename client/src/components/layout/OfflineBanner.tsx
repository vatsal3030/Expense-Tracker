'use client';

import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

/**
 * Unobtrusive SSR-safe top banner rendered inside the authenticated shell
 * when the browser reports offline connectivity.
 */
export default function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsOffline(!window.navigator.onLine);

    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => setIsOffline(false);

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div
      role="alert"
      aria-live="polite"
      className="sticky top-16 z-30 w-full border-b border-[#FBBF24]/30 bg-[#252B2E]/95 backdrop-blur-md px-3.5 sm:px-6 py-2 text-[#FBBF24]"
    >
      <div className="max-w-[1220px] mx-auto flex items-center justify-center gap-2 text-xs sm:text-[13px] font-medium">
        <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>You&apos;re offline — changes will not save until you reconnect.</span>
      </div>
    </div>
  );
}
