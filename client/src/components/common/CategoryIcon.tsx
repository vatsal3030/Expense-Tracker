'use client';

import React from 'react';
import {
  Utensils,
  Car,
  Film,
  ShoppingBag,
  Zap,
  Home,
  HeartPulse,
  GraduationCap,
  Plane,
  ShoppingCart,
  Smartphone,
  Shield,
  Gift,
  Receipt,
  Layers,
  Heart,
  TrendingUp,
  Wallet,
  Laptop,
  HelpCircle,
  LucideIcon,
} from 'lucide-react';

const CATEGORY_ICON_MAP: Record<string, LucideIcon> = {
  FOOD: Utensils,
  TRANSPORT: Car,
  ENTERTAINMENT: Film,
  SHOPPING: ShoppingBag,
  UTILITIES: Zap,
  RENT: Home,
  HEALTH: HeartPulse,
  EDUCATION: GraduationCap,
  TRAVEL: Plane,
  GROCERIES: ShoppingCart,
  SUBSCRIPTIONS: Smartphone,
  INSURANCE: Shield,
  GIFTS: Gift,
  GENERAL: Receipt,
  OTHER: Layers,
  DONATIONS: Heart,
  INVESTMENTS: TrendingUp,
  SALARY: Wallet,
  FREELANCE: Laptop,
};

interface CategoryIconProps {
  category: string;
  size?: number;
  className?: string;
  strokeWidth?: number;
}

export default function CategoryIcon({
  category,
  size = 18,
  className = '',
  strokeWidth = 1.75,
}: CategoryIconProps) {
  const normCategory = (category || 'GENERAL').toUpperCase();
  const IconComponent = CATEGORY_ICON_MAP[normCategory] || HelpCircle;

  return (
    <IconComponent
      size={size}
      strokeWidth={strokeWidth}
      className={className}
    />
  );
}

export function getCategoryIcon(category: string): LucideIcon {
  const norm = (category || 'GENERAL').toUpperCase();
  return CATEGORY_ICON_MAP[norm] || HelpCircle;
}

