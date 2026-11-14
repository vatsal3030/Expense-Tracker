'use client';

import React from 'react';
import { motion, useReducedMotion, type HTMLMotionProps } from 'motion/react';

export interface FadeInViewProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
  direction?: 'up' | 'down' | 'left' | 'right' | 'none';
  delay?: number;
  duration?: number;
  distance?: number;
  scale?: boolean;
  once?: boolean;
  className?: string;
}

/**
 * FadeInView provides smooth physics-driven entrance animations powered by Motion (Framer Motion).
 * Eliminates sudden pop-in artifacts and delivers fluid, organic reveals as users scroll.
 */
export default function FadeInView({
  children,
  direction = 'up',
  delay = 0,
  duration = 0.6,
  distance = 28,
  scale = false,
  once = true,
  className = '',
  ...props
}: FadeInViewProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  const getOffset = () => {
    switch (direction) {
      case 'up':
        return { y: distance, x: 0 };
      case 'down':
        return { y: -distance, x: 0 };
      case 'left':
        return { x: distance, y: 0 };
      case 'right':
        return { x: -distance, y: 0 };
      case 'none':
      default:
        return { x: 0, y: 0 };
    }
  };

  const offset = getOffset();

  return (
    <motion.div
      initial={{
        opacity: 0,
        x: offset.x,
        y: offset.y,
        scale: scale ? 0.97 : 1,
      }}
      whileInView={{
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
      }}
      viewport={{ once, margin: '-40px' }}
      transition={{
        duration,
        delay,
        ease: [0.16, 1, 0.3, 1], // Luxury cubic-bezier spring-like curve
      }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  );
}

