'use client';

import React, { useState, useEffect } from 'react';
import {
  IndianRupee,
  Utensils,
  Plane,
  Home,
  ShoppingCart,
  Film,
  Zap,
  CreditCard,
  type LucideIcon,
} from 'lucide-react';
import BrandLoader from './BrandLoader';

interface CategoryItem {
  name: string;
  icon: LucideIcon;
  colorClass: string;
  tagline: string;
}

const CATEGORIES: CategoryItem[] = [
  { name: 'Splits & Cash', icon: IndianRupee, colorClass: 'text-[#34D399]', tagline: 'Balancing equal & exact splits...' },
  { name: 'Dining & Cafes', icon: Utensils, colorClass: 'text-[#FB923C]', tagline: 'Dividing meal tabs & tip bills...' },
  { name: 'Trips & Travel', icon: Plane, colorClass: 'text-[#38BDF8]', tagline: 'Minimizing flight & stay costs...' },
  { name: 'Rent & Living', icon: Home, colorClass: 'text-[#818CF8]', tagline: 'Tracking shared apartment ledger...' },
  { name: 'Groceries & Mart', icon: ShoppingCart, colorClass: 'text-[#34D399]', tagline: 'Zeroing cart & pantry splits...' },
  { name: 'Entertainment', icon: Film, colorClass: 'text-[#F472B6]', tagline: 'Settling movies & event passes...' },
  { name: 'Bills & Utilities', icon: Zap, colorClass: 'text-[#FBBF24]', tagline: 'Syncing electricity & WiFi shares...' },
  { name: 'Cards & Settle', icon: CreditCard, colorClass: 'text-[#2DD4BF]', tagline: 'Generating zero-fee UPI links...' },
];

interface CategoryCycleLoaderProps {
  fullPage?: boolean;
  message?: string;
  size?: 'sm' | 'md' | 'lg';
}

export default function CategoryCycleLoader({
  fullPage = true,
  message,
  size = 'md',
}: CategoryCycleLoaderProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % CATEGORIES.length);
    }, 2400);
    return () => clearInterval(timer);
  }, []);

  if (fullPage && message) {
    return <BrandLoader statusText={message} />;
  }

  const current = CATEGORIES[index];
  const Icon = current.icon;
  const boxDim = size === 'sm' ? 'h-12 w-12' : size === 'lg' ? 'h-20 w-20' : 'h-16 w-16';

  const body = (
    <div className="flex flex-col items-center justify-center px-4 py-8 text-center max-w-xs mx-auto">
      <div className={`relative ${boxDim} flex items-center justify-center rounded-xl bg-[#0D0D10] border border-white/[0.12] mb-3`}>
        <div className="absolute -inset-1 rounded-xl border border-[#10B981]/30 animate-pulse pointer-events-none" />
        <Icon className={`h-7 w-7 ${current.colorClass} transition-transform duration-300`} />
      </div>
      <p className="text-xs font-bold text-[#F5F5F7]">{current.name}</p>
      <p className="text-[11px] text-[#8A8A94] mt-0.5">{message || current.tagline}</p>
      <div className="mt-3 flex items-center gap-1">
        {CATEGORIES.map((c, idx) => (
          <span
            key={c.name}
            className={`h-1 rounded-full transition-all duration-300 ${
              idx === index ? 'w-4 bg-[#10B981]' : 'w-1 bg-white/15'
            }`}
          />
        ))}
      </div>
    </div>
  );

  if (fullPage) {
    return (
      <div className="min-h-[100dvh] w-full bg-[#060608] flex items-center justify-center">
        {body}
      </div>
    );
  }
  return body;
}
