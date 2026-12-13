'use client';

import React, { useCallback, useState } from 'react';
import { RotateCcw } from 'lucide-react';

export default function HeroReplayButton() {
  const [animating, setAnimating] = useState(false);

  const playCollapseSequence = useCallback(async () => {
    if (typeof window === 'undefined' || animating) return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) return;

    const root = document.getElementById('hero-section');
    if (!root) return;

    setAnimating(true);
    try {
      const { gsap } = await import('gsap');
      const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-hero-receipt]'));
      const summaryEl = root.querySelector<HTMLElement>('[data-hero-summary]');
      const arrowEl = root.querySelector<HTMLElement>('[data-hero-arrow]');
      if (!cards.length || !summaryEl) {
        setAnimating(false);
        return;
      }

      const tl = gsap.timeline({
        onComplete: () => setAnimating(false),
      });

      tl.fromTo(
        cards,
        { y: -14, opacity: 0.55 },
        {
          y: 12,
          opacity: 1,
          duration: 0.42,
          stagger: 0.06,
          ease: 'power2.out',
        }
      )
        .to(cards, {
          y: 0,
          duration: 0.36,
          stagger: 0.04,
          ease: 'power2.inOut',
          clearProps: 'transform,opacity',
        })
        .fromTo(
          arrowEl,
          { opacity: 0.35, y: -6 },
          { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out', clearProps: 'transform,opacity' },
          '-=0.22'
        )
        .fromTo(
          summaryEl,
          { y: -10, opacity: 0.65 },
          { y: 0, opacity: 1, duration: 0.42, ease: 'power2.out', clearProps: 'transform,opacity' },
          '-=0.18'
        );
    } catch {
      setAnimating(false);
    }
  }, [animating]);

  return (
    <button
      type="button"
      onClick={() => void playCollapseSequence()}
      className="inline-flex owino-tap-target items-center gap-1.5 px-2.5 rounded-[10px] text-[13px] font-medium text-[#2FD39A] hover:bg-[#102B24] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FD39A]"
    >
      <RotateCcw className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
      <span>Replay</span>
    </button>
  );
}
