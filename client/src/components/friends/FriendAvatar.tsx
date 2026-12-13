'use client';

import React from 'react';
import UserAvatar from '@/components/common/UserAvatar';
import { cn } from '@/lib/utils';

export interface FriendAvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  tone?: 'default' | 'emerald' | 'rose' | 'amber';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<FriendAvatarProps['size']>, string> = {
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
  return (
    <UserAvatar
      name={name}
      avatarUrl={avatarUrl}
      tone={tone}
      size={size === 'lg' ? 'lg' : 'md'}
      className={cn(SIZE_MAP[size], className)}
    />
  );
}
