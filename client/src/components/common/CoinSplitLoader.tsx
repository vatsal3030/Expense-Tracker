'use client';

import React from 'react';
import BrandLoader from './BrandLoader';

interface CoinSplitLoaderProps {
  fullPage?: boolean;
  message?: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function CoinSplitLoader({
  fullPage = false,
  message = 'Calculating fair splits...',
  size = 'md',
}: CoinSplitLoaderProps) {
  if (fullPage) {
    return <BrandLoader statusText={message !== 'Calculating fair splits...' ? message : undefined} />;
  }

  const dim = size === 'sm' ? 44 : size === 'lg' ? 88 : 64;

  return (
    <div className="flex flex-col items-center justify-center p-4 text-center">
      <div
        className="relative mb-3 flex items-center justify-center animate-pulse"
        style={{ width: dim, height: dim }}
      >
        <svg
          width={dim}
          height={dim}
          viewBox="0 0 100 100"
          fill="none"
          className="animate-[spin_2.8s_linear_infinite]"
        >
          <path
            d="M20 50C20 33.4315 33.4315 20 50 20C63.2 20 74.4 28.5 78.4 40.5"
            stroke="#10B981"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M71 40L79 41L83 33"
            stroke="#34D399"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M80 50C80 66.5685 66.5685 80 50 80C36.8 80 25.6 71.5 21.6 59.5"
            stroke="#10B981"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M29 60L21 59L17 67"
            stroke="#34D399"
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        <div className="absolute inset-[18%] rounded-full bg-[#0D0D10] border border-[#10B981]/35 flex items-center justify-center shadow-inner">
          <span className="font-mono font-bold text-[#34D399]" style={{ fontSize: dim * 0.28 }}>
            ₹
          </span>
        </div>
      </div>

      <p className="text-xs font-semibold text-[#F5F5F7]">{message}</p>
      <p className="mt-0.5 text-[11px] font-mono text-[#8A8A94]">∑ = ₹0 Ledger Engine</p>
    </div>
  );
}
