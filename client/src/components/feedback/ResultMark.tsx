'use client';

import React from 'react';

export type ResultStatus = 'success' | 'error' | 'pending' | 'neutral' | 'cancelled' | 'network';

interface ResultMarkProps {
  status: ResultStatus;
  size?: number;
  className?: string;
}

export default function ResultMark({ status, size = 96, className = '' }: ResultMarkProps) {
  const normStatus = status === 'cancelled' ? 'neutral' : status === 'network' ? 'error' : status;

  return (
    <div
      data-status={normStatus}
      className={`inline-flex items-center justify-center relative mark-wrap ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 96 96"
        width={size}
        height={size}
        aria-hidden="true"
        className="overflow-visible"
      >
        {/* Background Subtle Tint */}
        <circle className="mark-fill" cx="48" cy="48" r="44" />

        {/* Outer Ring */}
        {normStatus === 'neutral' ? (
          <circle
            cx="48"
            cy="48"
            r="44"
            fill="none"
            stroke="currentColor"
            strokeWidth="3.5"
            strokeDasharray="6 6"
            className="text-[#A1A1AA] opacity-60"
          />
        ) : (
          <circle
            className="mark-ring"
            cx="48"
            cy="48"
            r="44"
            pathLength="1"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
          />
        )}

        {/* Icon Glyphs */}
        {normStatus === 'success' && (
          <path
            className="mark-check"
            d="M30 50 L44 64 L68 36"
            pathLength="1"
            fill="none"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {(normStatus === 'error' || status === 'network') && (
          <g className="mark-cross">
            <path
              d="M34 34 L62 62"
              pathLength="1"
              fill="none"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <path
              d="M62 34 L34 62"
              pathLength="1"
              fill="none"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
        )}

        {normStatus === 'pending' && (
          <path
            d="M48 28 L48 48 L62 48"
            pathLength="1"
            fill="none"
            stroke="#94A3B8"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </div>
  );
}

