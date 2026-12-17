'use client';

import React, { useEffect, useState } from 'react';

const CHAPTERS = [
  { id: 'story-capture', num: '01', label: 'Log', shortLabel: 'Log' },
  { id: 'story-group', num: '02', label: 'Group', shortLabel: 'Group' },
  { id: 'story-real-spend', num: '03', label: 'Real Spend', shortLabel: 'Spend' },
  { id: 'story-settle', num: '04', label: 'Settle', shortLabel: 'Settle' },
  { id: 'story-plan-export', num: '05', label: 'Plan & Export', shortLabel: 'Export' },
] as const;

export default function StoryRail() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const elements = CHAPTERS.map((chapter) => document.getElementById(chapter.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (!visible.length) return;
        const idx = CHAPTERS.findIndex((c) => c.id === visible[0].target.id);
        if (idx >= 0) setActiveIndex(idx);
      },
      {
        rootMargin: '-28% 0px -54% 0px',
        threshold: 0,
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const progressScale = (activeIndex + 1) / CHAPTERS.length;

  return (
    <nav
      aria-label="Product walkthrough steps"
      className="sticky top-16 z-40 owino-rail-glass"
    >
      <div className="relative max-w-[1200px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="grid grid-cols-5 gap-1 sm:gap-2">
          {CHAPTERS.map((chapter, idx) => {
            const isActive = idx === activeIndex;
            const isPassed = idx < activeIndex;
            return (
              <a
                key={chapter.id}
                href={`#${chapter.id}`}
                aria-current={isActive ? 'step' : undefined}
                onClick={() => setActiveIndex(idx)}
                className={`owino-tap-target inline-flex items-center justify-center sm:justify-start gap-1 sm:gap-2 px-1 sm:px-2.5 text-[11px] sm:text-[13px] font-medium transition-colors whitespace-nowrap min-w-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#34D399] ${
                  isActive
                    ? 'text-[#F3F4F6]'
                    : isPassed
                    ? 'text-[#A1A9AD]'
                    : 'text-[#778187] hover:text-[#F3F4F6]'
                }`}
              >
                <span
                  className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[10px] font-semibold owino-money border transition-colors ${
                    isActive
                      ? 'bg-[#087F5B] text-[#F3F4F6] border-[#10B981]/50'
                      : isPassed
                      ? 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30'
                      : 'bg-[#252B2E] text-[#778187] border-[#394145]'
                  }`}
                >
                  {chapter.num}
                </span>
                <span className="hidden sm:inline truncate">{chapter.label}</span>
                <span className="sm:hidden truncate">{chapter.shortLabel}</span>
              </a>
            );
          })}
        </div>

        {/* Continuous scroll connector line using transform scaleX only */}
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[#394145]/60 overflow-hidden" aria-hidden="true">
          <div
            className="h-full w-full origin-left bg-[#10B981]/85 transition-transform duration-300 ease-out"
            style={{ transform: `scaleX(${progressScale})` }}
          />
        </div>
      </div>
    </nav>
  );
}
