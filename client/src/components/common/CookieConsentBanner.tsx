'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const consent = localStorage.getItem('fairshare_cookie_consent');
      if (!consent) {
        const timer = setTimeout(() => setVisible(true), 600);
        return () => clearTimeout(timer);
      }
    } catch {
      // localStorage may be unavailable in restricted contexts
    }
  }, []);

  const handleConsent = (status: 'accepted' | 'declined') => {
    try {
      localStorage.setItem('fairshare_cookie_consent', status);
    } catch {
      // Ignore storage errors cleanly
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Cookie consent banner"
      className="fixed bottom-0 inset-x-0 z-50 border-t border-white/[0.10] bg-[#0D0D10]/95 backdrop-blur-xl px-4 sm:px-6 lg:px-8 py-3.5 shadow-[0_-14px_40px_rgba(0,0,0,0.78)]"
    >
      <div className="max-w-[1220px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-[13px] text-[#A1A1AA] leading-relaxed flex-1">
          We use essential cookies and local storage to keep your session secure and preserve preferences.{' '}
          <Link
            href="/privacy"
            className="font-medium text-[#34D399] underline underline-offset-4 hover:text-[#10B981]"
          >
            Privacy Policy
          </Link>
        </p>

        <div className="flex items-center justify-end gap-2 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => handleConsent('declined')}
            className="rounded-full px-4"
          >
            Decline
          </Button>
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => handleConsent('accepted')}
            className="rounded-full px-5"
          >
            Accept
          </Button>
        </div>
      </div>
    </div>
  );
}
