import React from 'react';
import Link from 'next/link';
import { OwinoMarkSvg } from '@/components/brand/BrandLogo';
import LandingAuthCta from './LandingAuthCta';

export default function LandingHeader() {
  return (
    <header className="sticky top-0 z-50 owino-header-glass">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 owino-tap-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FD39A] rounded-[10px]"
          aria-label="Owino home"
        >
          <OwinoMarkSvg
            sizePx={30}
            strokeWidth={3.2}
            gradPrefix="owino-landing-hdr"
            className="shrink-0 transition-transform duration-200 ease-out group-hover:scale-105 group-hover:-rotate-[3deg]"
          />
          <span className="owino-heading text-[20px] font-bold tracking-[-0.025em] text-[#F3F7F2]">
            Owino
          </span>
        </Link>

        <nav
          aria-label="Landing navigation"
          className="hidden md:flex items-center gap-6 text-[15px] font-medium text-[#CDE0D8]"
        >
          <a
            href="#how-it-works"
            className="owino-tap-target inline-flex items-center hover:text-[#F3F7F2] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FD39A] rounded-[6px]"
          >
            How it works
          </a>
          <a
            href="#calculator"
            className="owino-tap-target inline-flex items-center hover:text-[#F3F7F2] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FD39A] rounded-[6px]"
          >
            Calculator
          </a>
          <a
            href="#questions"
            className="owino-tap-target inline-flex items-center hover:text-[#F3F7F2] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FD39A] rounded-[6px]"
          >
            Questions
          </a>
        </nav>

        <LandingAuthCta variant="header" />
      </div>
    </header>
  );
}
