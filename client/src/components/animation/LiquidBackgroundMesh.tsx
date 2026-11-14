'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

/**
 * LiquidBackgroundMesh generates organic, gently drifting ambient fluid light blobs
 * in the background. As they move behind `backdrop-blur` glass panels, they create
 * photorealistic optical refraction and liquid chromatic dispersion.
 */
export default function LiquidBackgroundMesh() {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return (
      <div className="pointer-events-none absolute inset-0 overflow-hidden -z-10">
        <div className="absolute -top-32 left-1/4 h-96 w-96 rounded-full bg-emerald-500/10 blur-[120px]" />
        <div className="absolute top-1/3 right-1/4 h-96 w-96 rounded-full bg-cyan-500/10 blur-[140px]" />
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden -z-10">
      {/* Orb 1: Emerald Primary Glow (Top Center-Left) */}
      <motion.div
        animate={{
          x: [0, 40, -20, 0],
          y: [0, -30, 20, 0],
          scale: [1, 1.1, 0.95, 1],
        }}
        transition={{
          duration: 18,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -top-24 left-1/4 h-[420px] w-[420px] rounded-full bg-gradient-to-tr from-emerald-600/15 via-teal-500/10 to-transparent blur-[110px]"
      />

      {/* Orb 2: Cyan/Teal Secondary Fluid (Top Right) */}
      <motion.div
        animate={{
          x: [0, -50, 30, 0],
          y: [0, 40, -25, 0],
          scale: [1, 0.9, 1.12, 1],
        }}
        transition={{
          duration: 22,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-20 right-1/6 h-[380px] w-[380px] rounded-full bg-gradient-to-bl from-cyan-500/12 via-emerald-400/8 to-transparent blur-[120px]"
      />

      {/* Orb 3: Deep Indigo/Emerald Sub-layer (Center) */}
      <motion.div
        animate={{
          x: [0, 30, -35, 0],
          y: [0, -20, 35, 0],
          scale: [0.95, 1.08, 1, 0.95],
        }}
        transition={{
          duration: 26,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-1/2 left-1/3 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-950/20 blur-[140px]"
      />
    </div>
  );
}

