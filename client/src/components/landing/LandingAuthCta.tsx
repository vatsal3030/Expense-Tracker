'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';

interface LandingAuthCtaProps {
  variant?: 'header' | 'hero' | 'footer';
}

export default function LandingAuthCta({ variant = 'hero' }: LandingAuthCtaProps) {
  const { user } = useAuth();
  const isSignedIn = Boolean(user);
  const primaryHref = isSignedIn ? '/dashboard' : '/auth/signup';
  const primaryLabel = isSignedIn ? 'Open dashboard' : 'Start splitting free';

  if (variant === 'header') {
    return (
      <div className="flex items-center gap-2 sm:gap-3">
        {!isSignedIn && (
          <Link
            href="/auth/login"
            prefetch={false}
            className="hidden sm:inline-flex owino-tap-target items-center px-3 rounded-[10px] text-[15px] font-medium text-[#CDE0D8] hover:text-[#F3F7F2] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FD39A]"
          >
            Sign in
          </Link>
        )}
        <Link
          href={primaryHref}
          className="inline-flex owino-tap-target items-center gap-1.5 px-3.5 sm:px-4 rounded-[10px] bg-[#2FD39A] text-[#0B1F1A] text-[14px] sm:text-[15px] font-semibold hover:bg-[#49DFAA] active:translate-y-[1px] transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3F7F2]"
        >
          <span>{primaryLabel}</span>
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </Link>
      </div>
    );
  }

  if (variant === 'footer') {
    return (
      <Link
        href={primaryHref}
        className="inline-flex owino-tap-target items-center justify-center gap-2 px-5 rounded-[10px] bg-[#2FD39A] text-[#0B1F1A] text-[16px] font-semibold hover:bg-[#49DFAA] active:translate-y-[1px] transition-transform self-start sm:self-auto whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3F7F2]"
      >
        <span>{primaryLabel}</span>
        <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      </Link>
    );
  }

  return (
    <Link
      href={primaryHref}
      className="inline-flex owino-tap-target items-center justify-center gap-1.5 px-3.5 sm:px-5 rounded-[10px] bg-[#2FD39A] text-[#0B1F1A] text-[14px] sm:text-[16px] font-semibold hover:bg-[#49DFAA] active:translate-y-[1px] transition-transform whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3F7F2]"
    >
      <span>{primaryLabel}</span>
      <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
    </Link>
  );
}
