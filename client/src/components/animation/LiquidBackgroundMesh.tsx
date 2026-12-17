'use client';

import React from 'react';

/**
 * LiquidBackgroundMesh generates organic, gently drifting ambient fluid light pools
 * in the background. As they move behind `backdrop-blur` glass panels, they create
 * photorealistic optical refraction, depth, and tangible liquid glassmorphism.
 */
export default function LiquidBackgroundMesh() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden -z-10 select-none"
      style={{ isolation: 'isolate' }}
    >
      {/* Orb 1: Ultra-subtle upper-left warm forest depth pool */}
      <div
        className="absolute -top-[14%] left-[4%] w-[540px] h-[540px] rounded-full blur-[130px] opacity-[0.06] sm:opacity-[0.14]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(25, 120, 87, 0.34) 0%, rgba(20, 99, 72, 0.12) 48%, transparent 72%)',
          animation: 'liquidDriftA 30s ease-in-out infinite alternate',
          willChange: 'transform',
        }}
      />

      {/* Orb 2: Upper-right soft warm atmospheric pool */}
      <div
        className="absolute top-[2%] right-[2%] w-[480px] h-[480px] rounded-full blur-[140px] opacity-[0.04] sm:opacity-[0.10]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(243, 246, 241, 0.12) 0%, rgba(20, 99, 72, 0.08) 52%, transparent 72%)',
          animation: 'liquidDriftB 36s ease-in-out infinite alternate',
          willChange: 'transform',
        }}
      />

      {/* Orb 3: Mid-canvas depth only on larger screens (zero neon bleed at mobile bottom nav edge) */}
      <div
        className="hidden sm:block absolute top-[34%] left-[22%] w-[620px] h-[620px] rounded-full blur-[160px] opacity-[0.08]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(33, 62, 53, 0.42) 0%, rgba(19, 38, 32, 0.18) 55%, transparent 76%)',
          animation: 'liquidDriftC 44s ease-in-out infinite alternate',
          willChange: 'transform',
        }}
      />

      {/* Subtle micro-texture grid for tactile glass diffraction */}
      <div
        className="absolute inset-0 opacity-[0.022]"
        style={{
          backgroundImage: 'radial-gradient(rgba(243, 246, 241, 0.38) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />
    </div>
  );
}
