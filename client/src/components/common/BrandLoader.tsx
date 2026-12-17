'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '@/lib/supabase';
import { routes } from '@/lib/routes';
import OwinoInteractiveLoader from './OwinoInteractiveLoader';

export interface BrandLoaderProps {
  phase?: 'boot' | 'session' | 'redirect' | 'sync';
  statusText?: string;
  fullScreen?: boolean;
  onRetry?: () => void;
  className?: string;
}

const PHASE_COPY: Record<NonNullable<BrandLoaderProps['phase']>, string> = {
  boot: 'Connecting securely...',
  session: 'Restoring your ledger...',
  redirect: 'Preparing workspace...',
  sync: 'Syncing recent activity...',
};

export default function BrandLoader({
  phase = 'session',
  statusText,
  fullScreen = true,
  onRetry,
  className = '',
}: BrandLoaderProps) {
  const [mounted, setMounted] = useState(false);
  const [isStalled, setIsStalled] = useState(false);

  useEffect(() => {
    setMounted(true);
    const stallTimer = setTimeout(() => {
      setIsStalled(true);
    }, 8000);
    return () => clearTimeout(stallTimer);
  }, []);

  const handleSignOut = async () => {
    try {
      await supabase.auth.signOut();
      localStorage.removeItem('fairshare_user_profile');
      localStorage.removeItem('owino_active_uid');
    } catch {
      // Proceed cleanly to login
    }
    window.location.href = routes.auth.login;
  };

  const handleRetry = () => {
    if (onRetry) {
      setIsStalled(false);
      onRetry();
    } else {
      window.location.reload();
    }
  };

  if (!fullScreen) {
    return (
      <OwinoInteractiveLoader
        variant="inline"
        statusText={statusText || PHASE_COPY[phase]}
        isStalled={isStalled}
        onRetry={handleRetry}
        onSignOut={handleSignOut}
        delayMs={0}
        className={className}
      />
    );
  }

  const content = (
    <div
      className="fixed inset-0 flex items-center justify-center bg-[var(--canvas)]/95 backdrop-blur-md"
      style={{ zIndex: 9999 }}
    >
      <OwinoInteractiveLoader
        variant="fullscreen"
        statusText={statusText || PHASE_COPY[phase]}
        isStalled={isStalled}
        onRetry={handleRetry}
        onSignOut={handleSignOut}
        delayMs={0}
      />
    </div>
  );

  if (!mounted || typeof document === 'undefined') {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-[var(--canvas)]">
        <OwinoInteractiveLoader
          variant="fullscreen"
          statusText={statusText || PHASE_COPY[phase]}
          delayMs={0}
        />
      </div>
    );
  }

  const overlayRoot = document.getElementById('overlay-root') || document.body;
  return createPortal(content, overlayRoot);
}
