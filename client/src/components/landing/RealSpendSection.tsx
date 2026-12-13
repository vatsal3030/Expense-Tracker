'use client';

import React, { useEffect, useRef, useState } from 'react';

interface PersonSpendView {
  id: 'aarav' | 'diya' | 'kabir' | 'neha';
  name: string;
  paid: number;
  realSpend: number;
  deltaLabel: string;
  deltaAmount: string;
  note: string;
  yoursPct: number;
}

const PERSON_VIEWS: readonly PersonSpendView[] = [
  {
    id: 'aarav',
    name: 'Aarav',
    paid: 12000,
    realSpend: 4500,
    deltaLabel: 'Coming back',
    deltaAmount: '+₹7,500',
    note: 'Aarav paid ₹12,000 for the villa upfront, so ₹7,500 comes back from friends.',
    yoursPct: 37.5,
  },
  {
    id: 'diya',
    name: 'Diya',
    paid: 2400,
    realSpend: 4500,
    deltaLabel: 'Owed to Aarav',
    deltaAmount: '₹2,100',
    note: 'Diya paid ₹2,400 for scooters and owes ₹2,100 more to cover her ₹4,500 share.',
    yoursPct: 53.3,
  },
  {
    id: 'kabir',
    name: 'Kabir',
    paid: 3600,
    realSpend: 4500,
    deltaLabel: 'Owed to Aarav',
    deltaAmount: '₹900',
    note: 'Kabir paid ₹3,600 for dinner and pays Aarav the remaining ₹900.',
    yoursPct: 80,
  },
  {
    id: 'neha',
    name: 'Neha',
    paid: 0,
    realSpend: 4500,
    deltaLabel: 'Owed to Aarav',
    deltaAmount: '₹4,500',
    note: 'Neha did not front a bill on the trip and transfers her ₹4,500 share to Aarav.',
    yoursPct: 100,
  },
];

export default function RealSpendSection() {
  const [selectedId, setSelectedId] = useState<'aarav' | 'diya' | 'kabir' | 'neha'>('aarav');
  const sectionRef = useRef<HTMLElement | null>(null);
  const leftBarRef = useRef<HTMLDivElement | null>(null);
  const rightBarRef = useRef<HTMLDivElement | null>(null);

  const active = PERSON_VIEWS.find((p) => p.id === selectedId) ?? PERSON_VIEWS[0];

  useEffect(() => {
    const section = sectionRef.current;
    const leftBar = leftBarRef.current;
    const rightBar = rightBarRef.current;
    if (!section || !leftBar || !rightBar) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) return;

    let ctx: { revert: () => void } | null = null;
    let cancelled = false;
    let started = false;
    let observer: IntersectionObserver | null = null;

    const runBarSplit = async () => {
      if (started || cancelled) return;
      started = true;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import('gsap'),
        import('gsap/ScrollTrigger'),
      ]);
      if (cancelled) return;
      gsap.registerPlugin(ScrollTrigger);

      ctx = gsap.context(() => {
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: 'top 74%',
            once: true,
          },
        });

        tl.fromTo(
          leftBar,
          { x: 14, opacity: 0.85 },
          { x: 0, opacity: 1, duration: 0.6, ease: 'power2.out', clearProps: 'transform,opacity' }
        ).fromTo(
          rightBar,
          { x: -16, opacity: 0.65 },
          { x: 0, opacity: 1, duration: 0.6, ease: 'power2.out', clearProps: 'transform,opacity' },
          '<'
        );
      }, section);
    };

    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            void runBarSplit();
          }
        },
        { rootMargin: '250px 0px' }
      );
      observer.observe(section);
    } else {
      void runBarSplit();
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      ctx?.revert();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-[72px] lg:py-24 border-t border-[#F3F7F2]/10"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6 sm:mb-8">
        <div className="space-y-2.5 max-w-[54ch]">
          <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F3F7F2]">
            You paid ₹12,000. You spent ₹4,500.
          </h2>
          <p className="text-[16px] sm:text-[18px] leading-[1.5] text-[#CDE0D8]">
            Paying upfront for a group makes your bank outflow look misleadingly high. Owino separates what actually left your pocket from what friends owe you back.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Switch Goa trip member">
          {PERSON_VIEWS.map((person) => {
            const isSelected = person.id === active.id;
            return (
              <button
                key={person.id}
                type="button"
                onClick={() => setSelectedId(person.id)}
                className={`owino-tap-target px-3.5 rounded-[10px] text-[14px] font-medium border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#2FD39A] text-[#0B1F1A] border-[#2FD39A] font-semibold'
                    : 'bg-transparent text-[#CDE0D8] border-[#F3F7F2]/20 hover:border-[#F3F7F2]/40'
                }`}
              >
                {person.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontal Proportional Split Bar (transform + opacity animation) */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-[15px] text-[#CDE0D8]">
          <span>
            Example · {active.name} paid upfront:{' '}
            <strong className="owino-money text-[#F3F7F2]">
              ₹{active.paid.toLocaleString('en-IN')}
            </strong>
          </span>
          <span>
            Trip share per person:{' '}
            <strong className="owino-money text-[#F3F7F2]">₹4,500</strong>
          </span>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch gap-2.5">
          {/* Left: Real spend */}
          <div
            ref={leftBarRef}
            style={{ width: active.id === 'aarav' ? undefined : '100%' }}
            className={`rounded-[10px] px-4 py-3.5 sm:py-4 flex items-center justify-between gap-3 transition-[flex-basis] duration-300 ${
              active.id === 'aarav'
                ? 'sm:w-[37.5%] bg-[#F3F7F2] text-[#0B1F1A]'
                : 'sm:flex-1 bg-[#F3F7F2] text-[#0B1F1A]'
            }`}
          >
            <span className="text-[14px] sm:text-[15px] font-semibold">Yours</span>
            <span className="text-[20px] sm:text-[22px] font-bold owino-money">
              ₹{active.realSpend.toLocaleString('en-IN')}
            </span>
          </div>

          {/* Right: Coming back vs still owed */}
          <div
            ref={rightBarRef}
            className={`rounded-[10px] px-4 py-3.5 sm:py-4 flex items-center justify-between gap-3 ${
              active.id === 'aarav'
                ? 'sm:w-[62.5%] bg-[#2FD39A] text-[#0B1F1A]'
                : 'sm:w-[38%] bg-[#FF7A6B] text-[#0B1F1A]'
            }`}
          >
            <span className="text-[14px] sm:text-[15px] font-semibold">{active.deltaLabel}</span>
            <span className="text-[20px] sm:text-[22px] font-bold owino-money">
              {active.deltaAmount}
            </span>
          </div>
        </div>

        <p className="text-[16px] text-[#CDE0D8]">{active.note}</p>
      </div>
    </section>
  );
}
