'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';

interface FriendNode {
  id: 'aarav' | 'diya' | 'kabir' | 'neha';
  name: string;
  role: string;
  cx: number;
  cy: number;
  net: string;
  tone: 'mint' | 'coral';
}

const NODES: readonly FriendNode[] = [
  { id: 'aarav', name: 'Aarav', role: 'Paid ₹12,000', cx: 345, cy: 130, net: '+₹7,500', tone: 'mint' },
  { id: 'neha', name: 'Neha', role: 'Paid ₹0', cx: 65, cy: 130, net: '-₹4,500', tone: 'coral' },
  { id: 'diya', name: 'Diya', role: 'Paid ₹2,400', cx: 195, cy: 42, net: '-₹2,100', tone: 'coral' },
  { id: 'kabir', name: 'Kabir', role: 'Paid ₹3,600', cx: 195, cy: 218, net: '-₹900', tone: 'coral' },
];

// Nine overlapping bilateral IOUs from Villa (3), Scooters (3), Dinner (3)
const NINE_IOUS: ReadonlyArray<{ x1: number; y1: number; x2: number; y2: number; qx: number; qy: number }> = [
  { x1: 65, y1: 130, x2: 345, y2: 130, qx: 205, qy: 105 },
  { x1: 195, y1: 42, x2: 345, y2: 130, qx: 292, qy: 58 },
  { x1: 195, y1: 218, x2: 345, y2: 130, qx: 292, qy: 202 },
  { x1: 65, y1: 130, x2: 195, y2: 42, qx: 108, qy: 66 },
  { x1: 345, y1: 130, x2: 195, y2: 42, qx: 256, qy: 104 },
  { x1: 195, y1: 218, x2: 195, y2: 42, qx: 168, qy: 130 },
  { x1: 65, y1: 130, x2: 195, y2: 218, qx: 108, qy: 194 },
  { x1: 345, y1: 130, x2: 195, y2: 218, qx: 256, qy: 156 },
  { x1: 195, y1: 42, x2: 195, y2: 218, qx: 224, qy: 130 },
];

// Simplified 3 direct payments (all to Aarav)
const THREE_PAYMENTS: ReadonlyArray<{ from: string; amount: string; x1: number; y1: number; x2: number; y2: number; lx: number; ly: number }> = [
  { from: 'Neha', amount: '₹4,500', x1: 92, y1: 130, x2: 314, y2: 130, lx: 203, ly: 118 },
  { from: 'Diya', amount: '₹2,100', x1: 218, y1: 54, x2: 320, y2: 114, lx: 274, ly: 74 },
  { from: 'Kabir', amount: '₹900', x1: 218, y1: 206, x2: 320, y2: 146, lx: 274, ly: 194 },
];

export default function UntangleSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const tangledRef = useRef<SVGGElement | null>(null);
  const cleanRef = useRef<SVGGElement | null>(null);
  const [viewMode, setViewMode] = useState<'clean' | 'tangled'>('clean');

  useEffect(() => {
    const section = sectionRef.current;
    const tangledEl = tangledRef.current;
    const cleanEl = cleanRef.current;
    if (!section || !tangledEl || !cleanEl) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (reduced) {
      setViewMode('clean');
      return;
    }

    let ctx: { revert: () => void } | null = null;
    let cancelled = false;
    let started = false;
    let observer: IntersectionObserver | null = null;

    const initScroll = async () => {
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
            start: 'top 72%',
            once: true,
          },
        });

        tl.fromTo(
          tangledEl,
          { opacity: 0.95, scale: 1 },
          {
            opacity: 0.08,
            scale: 0.96,
            duration: 0.65,
            ease: 'power2.inOut',
          }
        ).fromTo(
          cleanEl,
          { opacity: 0, y: 8 },
          {
            opacity: 1,
            y: 0,
            duration: 0.55,
            ease: 'power2.out',
          },
          '-=0.35'
        );
      }, section);
    };

    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            observer?.disconnect();
            void initScroll();
          }
        },
        { rootMargin: '250px 0px' }
      );
      observer.observe(section);
    } else {
      void initScroll();
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
      ctx?.revert();
    };
  }, []);

  const showTangled = viewMode === 'tangled';

  return (
    <section
      ref={sectionRef}
      className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-[72px] lg:py-24 border-t border-[#F3F7F2]/10"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Visual-left */}
        <div className="lg:col-span-7 order-2 lg:order-1">
          <div className="rounded-[14px] bg-[#102B24] border border-[#F3F7F2]/14 p-4 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <p className="text-[14px] font-medium text-[#CDE0D8]">
                Example: Goa trip · 4 friends
              </p>

              <div className="inline-flex rounded-[10px] border border-[#F3F7F2]/16 p-1 bg-[#0B1F1A]">
                <button
                  type="button"
                  onClick={() => setViewMode('tangled')}
                  className={`owino-tap-target px-3 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
                    showTangled ? 'bg-[#FF7A6B] text-[#0B1F1A] font-semibold' : 'text-[#CDE0D8]'
                  }`}
                >
                  9 IOUs
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('clean')}
                  className={`owino-tap-target px-3 rounded-[8px] text-[13px] font-medium transition-colors cursor-pointer ${
                    !showTangled ? 'bg-[#2FD39A] text-[#0B1F1A] font-semibold' : 'text-[#CDE0D8]'
                  }`}
                >
                  3 payments
                </button>
              </div>
            </div>

            <svg
              viewBox="0 0 420 260"
              className="w-full h-auto"
              role="img"
              aria-label="Diagram showing 9 IOUs between Aarav, Diya, Kabir, and Neha simplified into 3 payments to Aarav"
            >
              <defs>
                <marker
                  id="ow-arrow-mint"
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,1 L7,4 L0,7 Z" fill="#2FD39A" />
                </marker>
              </defs>

              {/* Tangled 9 IOUs */}
              <g
                ref={tangledRef}
                style={{
                  opacity: showTangled ? 0.95 : 0.08,
                  transition: 'opacity 300ms ease',
                }}
              >
                {NINE_IOUS.map((edge, idx) => (
                  <path
                    key={idx}
                    d={`M${edge.x1},${edge.y1} Q${edge.qx},${edge.qy} ${edge.x2},${edge.y2}`}
                    fill="none"
                    stroke="#FF7A6B"
                    strokeWidth="2"
                    strokeDasharray="4 4"
                  />
                ))}
              </g>

              {/* Clean 3 payments to Aarav */}
              <g
                ref={cleanRef}
                style={{
                  opacity: showTangled ? 0.14 : 1,
                  transition: 'opacity 300ms ease',
                }}
              >
                {THREE_PAYMENTS.map((p) => (
                  <g key={p.from}>
                    <line
                      x1={p.x1}
                      y1={p.y1}
                      x2={p.x2}
                      y2={p.y2}
                      stroke="#2FD39A"
                      strokeWidth="2.5"
                      markerEnd="url(#ow-arrow-mint)"
                    />
                    <rect
                      x={p.lx - 31}
                      y={p.ly - 11}
                      width="62"
                      height="22"
                      rx="6"
                      fill="#0B1F1A"
                      stroke="#2FD39A"
                      strokeWidth="1.2"
                    />
                    <text
                      x={p.lx}
                      y={p.ly + 4}
                      textAnchor="middle"
                      fill="#2FD39A"
                      fontSize="12"
                      fontWeight="600"
                    >
                      {p.amount}
                    </text>
                  </g>
                ))}
              </g>

              {/* Four Friend Avatars */}
              {NODES.map((node) => {
                const isMint = node.tone === 'mint';
                return (
                  <g key={node.id}>
                    <circle
                      cx={node.cx}
                      cy={node.cy}
                      r="26"
                      fill="#0B1F1A"
                      stroke={isMint ? '#2FD39A' : '#FF7A6B'}
                      strokeWidth="2.5"
                    />
                    <text
                      x={node.cx}
                      y={node.cy + 1}
                      textAnchor="middle"
                      fill="#F3F7F2"
                      fontSize="12"
                      fontWeight="700"
                    >
                      {node.name}
                    </text>
                    <text
                      x={node.cx}
                      y={node.cy + 15}
                      textAnchor="middle"
                      fill={isMint ? '#2FD39A' : '#FF7A6B'}
                      fontSize="10"
                      fontWeight="600"
                    >
                      {node.net}
                    </text>
                  </g>
                );
              })}
            </svg>

            <div className="mt-4 pt-3 border-t border-[#F3F7F2]/12 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[14px]">
              {THREE_PAYMENTS.map((p) => (
                <div
                  key={p.from}
                  className="flex items-center justify-between sm:justify-start gap-2 rounded-[10px] bg-[#0B1F1A] px-3 py-2"
                >
                  <span className="inline-flex items-center gap-1.5 text-[#F3F7F2]">
                    <span>{p.from}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#2FD39A]" strokeWidth={1.75} aria-hidden="true" />
                    <span>Aarav</span>
                  </span>
                  <span className="font-semibold owino-money text-[#2FD39A]">{p.amount}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Text-right */}
        <div className="lg:col-span-5 order-1 lg:order-2 space-y-3">
          <h2 className="text-[28px] sm:text-[36px] font-bold leading-[1.12] tracking-[-0.02em] text-[#F3F7F2]">
            9 IOUs. 3 payments.
          </h2>
          <p className="text-[16px] sm:text-[18px] leading-[1.55] text-[#CDE0D8]">
            Three shared Goa bills create nine small debts across four friends. Instead of nine transfers back and forth, Owino pairs balances so Neha, Diya, and Kabir each pay Aarav once.
          </p>
        </div>
      </div>
    </section>
  );
}
