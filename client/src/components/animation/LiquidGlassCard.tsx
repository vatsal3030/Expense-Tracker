'use client';

import React, { useRef, useState, useCallback } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import BorderBeam from './BorderBeam';

interface LiquidGlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
  spotlightColor?: string;
  enableSpotlight?: boolean;
  enableBorderBeam?: boolean;
  borderBeamProps?: React.ComponentProps<typeof BorderBeam>;
  variant?: 'primary' | 'secondary' | 'accent' | 'elevated';
}

/**
 * LiquidGlassCard delivers realistic liquid glassmorphism inspired by Apple visionOS
 * and modern React Bits / Magic UI spotlight card interactions.
 *
 * Includes:
 * - Dynamic mouse-tracking specular spotlight (refractive liquid sheen)
 * - Deep frosted glass blur (`backdrop-blur-xl`)
 * - Directional bevel highlights (crisp top specular border)
 * - Optional animated perimeter border beam
 */
export default function LiquidGlassCard({
  children,
  className = '',
  spotlightColor = 'rgba(16, 185, 129, 0.14)',
  enableSpotlight = true,
  enableBorderBeam = false,
  borderBeamProps,
  variant = 'secondary',
  ...props
}: LiquidGlassCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isHovered, setIsHovered] = useState(false);
  const shouldReduceMotion = useReducedMotion();

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!cardRef.current || !enableSpotlight || shouldReduceMotion) return;
      const rect = cardRef.current.getBoundingClientRect();
      setMousePos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    },
    [enableSpotlight, shouldReduceMotion]
  );

  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return 'bg-gradient-to-br from-white/[0.085] via-white/[0.018] to-slate-900/60 border-white/[0.12] border-t-white/[0.32] shadow-[0_22px_52px_-10px_rgba(0,0,0,0.68),inset_0_1.5px_1px_0_rgba(255,255,255,0.30),inset_0_-1.5px_2px_0_rgba(0,0,0,0.48)]';
      case 'accent':
        return 'bg-gradient-to-br from-emerald-500/[0.12] via-emerald-950/[0.30] to-slate-950/80 border-emerald-500/35 border-t-emerald-400/60 shadow-[0_22px_52px_-10px_rgba(2,44,34,0.5),inset_0_1.5px_1px_0_rgba(52,211,153,0.35),inset_0_-1.5px_2px_0_rgba(0,0,0,0.48)]';
      case 'elevated':
        return 'bg-gradient-to-br from-white/[0.09] via-slate-900/70 to-black/80 border-white/[0.14] border-t-white/[0.35] shadow-[0_28px_68px_-12px_rgba(0,0,0,0.80),inset_0_1.5px_1px_0_rgba(255,255,255,0.32),inset_0_-1.5px_2px_0_rgba(0,0,0,0.52)]';
      case 'secondary':
      default:
        return 'bg-gradient-to-br from-white/[0.075] via-white/[0.016] to-slate-950/70 border-white/[0.10] border-t-white/[0.28] shadow-[0_20px_48px_-10px_rgba(0,0,0,0.65),inset_0_1.5px_1px_0_rgba(255,255,255,0.28),inset_0_-1.5px_2px_0_rgba(0,0,0,0.48)]';
    }
  };

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      whileHover={shouldReduceMotion ? undefined : { y: -2, transition: { duration: 0.25, ease: 'easeOut' } }}
      className={`group relative overflow-hidden rounded-[28px] border backdrop-blur-2xl transition-all duration-300 ${getVariantStyles()} ${className}`}
      {...(props as any)}
    >
      {/* Dynamic Specular Liquid Spotlight (Mouse Follower) */}
      {enableSpotlight && isHovered && !shouldReduceMotion && (
        <div
          className="pointer-events-none absolute -inset-px rounded-[28px] opacity-100 transition-opacity duration-300"
          style={{
            background: `radial-gradient(420px circle at ${mousePos.x}px ${mousePos.y}px, ${spotlightColor}, transparent 80%)`,
          }}
        />
      )}

      {/* Ambient Top Specular Sheen line with 0.25 Chromatic Dispersion */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/25 via-white/50 via-indigo-400/20 to-transparent opacity-85" />

      {/* Content wrapper */}
      <div className="relative z-10">{children}</div>

      {/* Optional Magic UI Animated Border Beam */}
      {enableBorderBeam && <BorderBeam {...borderBeamProps} />}
    </motion.div>
  );
}

