'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { trackKeyboard, detectPerfLite, releaseScrollLock, checkScrollHealth } from '@/lib/viewport';
import { ToastContainer } from '@/components/feedback/Toast';
import NetworkBanner from '@/components/feedback/NetworkBanner';
import TopProgress from '@/components/feedback/TopProgress';

export function MobileMotionProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    const cleanupKeyboard = trackKeyboard();
    detectPerfLite();

    return () => {
      cleanupKeyboard();
      releaseScrollLock();
    };
  }, []);

  useEffect(() => {
    // On every route change, ensure scroll locks are cleanly released
    releaseScrollLock();
    const timer = setTimeout(checkScrollHealth, 100);
    return () => clearTimeout(timer);
  }, [pathname]);

  return (
    <>
      <TopProgress />
      <NetworkBanner />
      {children}
      <ToastContainer />
    </>
  );
}

