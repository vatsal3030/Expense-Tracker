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
      {/* Orb 1: Upper-left brand ambient luminous pool */}
      <div
        className="absolute -top-[12%] left-[8%] w-[580px] h-[580px] rounded-full blur-[120px] opacity-[0.08] sm:opacity-[0.18]"
        style={{
          background: 'radial-gradient(circle at center, hsla(var(--accent-h, 160), var(--accent-s, 84%), var(--accent-l, 45%), 0.22) 0%, hsla(var(--accent-h, 160), var(--accent-s, 84%), var(--accent-l, 45%), 0.08) 45%, transparent 70%)',
          animation: 'liquidDriftA 28s ease-in-out infinite alternate',
          willChange: 'transform',
        }}
      />

      {/* Orb 2: Upper-right luminous diffuse glow */}
      <div
        className="absolute top-[4%] right-[4%] w-[520px] h-[520px] rounded-full blur-[130px] opacity-[0.06] sm:opacity-[0.14]"
        style={{
          background: 'radial-gradient(circle at center, hsla(calc(var(--accent-h, 160) + 25), var(--accent-s, 84%), var(--accent-l, 45%), 0.16) 0%, hsla(var(--accent-h, 160), var(--accent-s, 84%), var(--accent-l, 45%), 0.05) 50%, transparent 70%)',
          animation: 'liquidDriftB 34s ease-in-out infinite alternate',
          willChange: 'transform',
        }}
      />

      {/* Orb 3: Lower-center depth */}
      <div
        className="absolute top-[42%] left-[22%] w-[680px] h-[680px] rounded-full blur-[150px] opacity-[0.06] sm:opacity-[0.12]"
        style={{
          background: 'radial-gradient(circle at center, rgba(255, 255, 255, 0.08) 0%, hsla(var(--accent-h, 160), var(--accent-s, 84%), var(--accent-l, 45%), 0.04) 55%, transparent 75%)',
          animation: 'liquidDriftC 42s ease-in-out infinite alternate',
          willChange: 'transform',
        }}
      />

      {/* Subtle micro-texture grid for tactile glass diffraction */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.4) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />
    </div>
  );
}
