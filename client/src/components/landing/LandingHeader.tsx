import React from 'react';
import Link from 'next/link';
import LandingAuthCta from './LandingAuthCta';

export default function LandingHeader() {
  return (
    <header className="sticky top-0 z-50 owino-header-glass">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 owino-tap-target focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FD39A] rounded-[10px]"
          aria-label="Owino home"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="2" width="24" height="24" rx="6" fill="#2FD39A" />
            <path
              d="M8.5 8.5H19.5V19.5L16.75 17.5L14 19.5L11.25 17.5L8.5 19.5V8.5Z"
              stroke="#0B1F1A"
              strokeWidth="1.75"
              strokeLinejoin="round"
            />
            <path
              d="M11.5 12.25H16.5M11.5 14.75H14.5"
              stroke="#0B1F1A"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
          <span className="owino-heading text-[20px] font-bold tracking-[-0.02em] text-[#F3F7F2]">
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
