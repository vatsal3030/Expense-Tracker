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
      {/* Orb 1: Ultra-subtle upper-left warm espresso/amber depth pool */}
      <div
        className="absolute -top-[14%] left-[4%] w-[540px] h-[540px] rounded-full blur-[130px] opacity-[0.06] sm:opacity-[0.12]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(168, 134, 98, 0.26) 0%, rgba(92, 72, 54, 0.10) 48%, transparent 72%)',
          animation: 'liquidDriftA 30s ease-in-out infinite alternate',
          willChange: 'transform',
        }}
      />

      {/* Orb 2: Upper-right soft warm stone pool */}
      <div
        className="absolute top-[2%] right-[2%] w-[480px] h-[480px] rounded-full blur-[140px] opacity-[0.04] sm:opacity-[0.08]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(245, 238, 228, 0.10) 0%, rgba(120, 96, 74, 0.06) 52%, transparent 72%)',
          animation: 'liquidDriftB 36s ease-in-out infinite alternate',
          willChange: 'transform',
        }}
      />

      {/* Orb 3: Mid-canvas subtle warm depth on larger screens */}
      <div
        className="hidden sm:block absolute top-[34%] left-[22%] w-[620px] h-[620px] rounded-full blur-[160px] opacity-[0.08]"
        style={{
          background:
            'radial-gradient(circle at center, rgba(64, 52, 42, 0.36) 0%, rgba(35, 30, 26, 0.16) 55%, transparent 76%)',
          animation: 'liquidDriftC 44s ease-in-out infinite alternate',
          willChange: 'transform',
        }}
      />

      {/* Subtle micro-texture grid for tactile glass diffraction */}
      <div
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: 'radial-gradient(rgba(245, 238, 228, 0.35) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />
    </div>
  );
}
