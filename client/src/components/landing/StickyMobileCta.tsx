'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';

export default function StickyMobileCta() {
  const { user } = useAuth();
  const [visible, setVisible] = useState(false);

  const primaryHref = user ? '/dashboard' : '/auth/signup';
  const primaryLabel = user ? 'Open dashboard' : 'Start splitting free';

  useEffect(() => {
    const heroEl = document.getElementById('hero-section');
    if (!heroEl || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { threshold: 0.05 }
    );

    observer.observe(heroEl);
    return () => observer.disconnect();
  }, []);

  if (!visible) return null;

  return (
    <div className="md:hidden fixed inset-x-0 bottom-0 z-40 owino-header-glass border-t border-[#F3F7F2]/14 px-4 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <Link
        href={primaryHref}
        className="w-full owino-tap-target inline-flex items-center justify-center gap-2 px-4 rounded-[10px] bg-[#2FD39A] text-[#0B1F1A] text-[15px] font-semibold hover:bg-[#49DFAA] active:translate-y-[1px] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3F7F2]"
      >
        <span>{primaryLabel}</span>
        <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      </Link>
    </div>
  );
}
