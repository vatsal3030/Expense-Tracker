'use client';

import React, { useState, useEffect } from 'react';
import { WifiOff, Wifi } from 'lucide-react';
import { triggerDataRefresh } from '@/lib/events';
import { haptic } from './haptic';

export default function NetworkBanner() {
  const [isOnline, setIsOnline] = useState(true);
  const [showBanner, setShowBanner] = useState(false);
  const [justReconnected, setJustReconnected] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    setIsOnline(navigator.onLine);

    const handleOffline = () => {
      setIsOnline(false);
      setShowBanner(true);
      setJustReconnected(false);
      haptic('warning');
    };

    const handleOnline = () => {
      setIsOnline(true);
      setJustReconnected(true);
      haptic('success');
      triggerDataRefresh(); // Refetch active views automatically

      setTimeout(() => {
        setShowBanner(false);
        setJustReconnected(false);
      }, 2500);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (!showBanner) return null;

  return (
    <div
      role={isOnline ? 'status' : 'alert'}
      className="fixed top-4 left-0 right-0 z-[1400] flex justify-center px-4 pointer-events-none transition-transform duration-300 animate-fade-up"
    >
      <div
        className={`pointer-events-auto max-w-sm px-4 py-2 rounded-full backdrop-blur-xl border shadow-xl flex items-center gap-2.5 text-xs font-semibold ${
          justReconnected
            ? 'bg-emerald-950/85 border-emerald-500/30 text-emerald-300'
            : 'bg-rose-950/85 border-rose-500/30 text-rose-300'
        }`}
      >
        {justReconnected ? (
          <>
            <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Back online • Synced</span>
          </>
        ) : (
          <>
            <WifiOff className="w-4 h-4 text-rose-400 shrink-0" />
            <span>You&apos;re offline. Actions will sync when reconnected.</span>
          </>
        )}
      </div>
    </div>
  );
}

