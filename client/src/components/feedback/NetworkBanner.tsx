'use client';

import React, { useEffect, useRef, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { triggerDataRefresh } from '@/lib/events';
import { isAppShellRoute } from '@/components/layout/PersistentAppShell';
import { haptic } from './haptic';

export default function NetworkBanner() {
  const pathname = usePathname();
  const [isOnline, setIsOnline] = useState(true);
  const [showBanner, setShowBanner] = useState(false);
  const [justReconnected, setJustReconnected] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initialOnline = navigator.onLine;
    setIsOnline(initialOnline);
    if (!initialOnline) {
      setShowBanner(true);
    }

    const handleOffline = () => {
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      setIsOnline(false);
      setShowBanner(true);
      setJustReconnected(false);
      haptic('warning');
    };

    const handleOnline = () => {
      setIsOnline(true);
      setJustReconnected(true);
      haptic('success');
      triggerDataRefresh();

      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      hideTimerRef.current = window.setTimeout(() => {
        setShowBanner(false);
        setJustReconnected(false);
        hideTimerRef.current = null;
      }, 2500);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, []);

  // Avoid showing duplicate offline banners inside the authenticated app shell
  // (PersistentAppShell renders an in-flow OfflineBanner under the header).
  if (!showBanner || (!justReconnected && isAppShellRoute(pathname))) return null;

  return (
    <div
      role={isOnline ? 'status' : 'alert'}
      className="fixed top-4 left-0 right-0 z-[1400] flex justify-center px-4 pointer-events-none transition-transform duration-300"
    >
      <div
        className={`pointer-events-auto max-w-sm px-4 py-2 rounded-lg backdrop-blur-xl border shadow-xl flex items-center gap-2.5 text-xs font-medium ${
          justReconnected
            ? 'bg-[#0B110E]/95 border-[#2FD39A]/35 text-[#F2F7F4]'
            : 'bg-[#2A1B06]/95 border-[#FFC247]/40 text-[#FFC247]'
        }`}
      >
        {justReconnected ? (
          <>
            <Wifi className="w-4 h-4 text-[#2FD39A] shrink-0" />
            <span>Back online · Synced</span>
          </>
        ) : (
          <>
            <WifiOff className="w-4 h-4 text-[#FFC247] shrink-0" />
            <span>You&apos;re offline — changes will not save until you reconnect.</span>
          </>
        )}
      </div>
    </div>
  );
}
