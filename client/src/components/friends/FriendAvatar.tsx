'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { getFriendInitials } from './friendTypes';

export interface FriendAvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  tone?: 'default' | 'emerald' | 'rose' | 'amber';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const TONE_CLASSES: Record<NonNullable<FriendAvatarProps['tone']>, string> = {
  default: 'bg-[#141418] border-white/[0.12] text-[#F5F5F7]',
  emerald: 'bg-[#10B981]/12 border-[#10B981]/35 text-[#34D399]',
  rose: 'bg-[#FB7185]/12 border-[#FB7185]/35 text-[#FB7185]',
  amber: 'bg-[#FBBF24]/12 border-[#FBBF24]/35 text-[#FBBF24]',
};

const SIZE_CLASSES: Record<NonNullable<FriendAvatarProps['size']>, string> = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-10 w-10 text-xs',
  lg: 'h-14 w-14 text-base',
};

export function FriendAvatar({
  name,
  avatarUrl,
  tone = 'default',
  size = 'sm',
  className,
}: FriendAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  if (avatarUrl && !imgFailed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt={name || 'Member avatar'}
        onError={() => setImgFailed(true)}
        className={cn(
          'rounded-full object-cover border border-white/[0.14] shrink-0 bg-[#141418]',
          SIZE_CLASSES[size],
          className,
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        'rounded-full border flex items-center justify-center font-semibold shrink-0 select-none',
        SIZE_CLASSES[size],
        TONE_CLASSES[tone],
        className,
      )}
      aria-hidden="true"
    >
      {getFriendInitials(name)}
    </span>
  );
}
