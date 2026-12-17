'use client';

import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import { getCartoonAvatarPreset } from '@/lib/cartoonAvatars';

export function CartoonMascotSvg({
  presetId,
  className,
}: {
  presetId: string;
  className?: string;
}) {
  const preset = getCartoonAvatarPreset(presetId) ?? getCartoonAvatarPreset('owl')!;

  const renderFace = () => {
    switch (preset.id) {
      case 'cat':
        return (
          <>
            <polygon points="15,24 20,10 30,20" fill="#FB7185" />
            <polygon points="49,24 44,10 34,20" fill="#FB7185" />
            <circle cx="32" cy="35" r="17" fill="#FDE68A" />
            <circle cx="26" cy="33" r="2.6" fill="#18181B" />
            <circle cx="38" cy="33" r="2.6" fill="#18181B" />
            <polygon points="32,37 29,40 35,40" fill="#FB7185" />
            <path d="M27 42 Q32 46 37 42" stroke="#18181B" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M12 36 H21 M12 40 H21 M43 36 H52 M43 40 H52" stroke="#78350F" strokeWidth="1.6" strokeLinecap="round" opacity="0.55" />
          </>
        );
      case 'fox':
        return (
          <>
            <polygon points="14,26 19,10 29,21" fill="#EA580C" />
            <polygon points="50,26 45,10 35,21" fill="#EA580C" />
            <circle cx="32" cy="35" r="17" fill="#F97316" />
            <path d="M18 36 Q32 48 46 36 Q42 49 32 51 Q22 49 18 36 Z" fill="#FFFBEB" />
            <circle cx="26" cy="33" r="2.5" fill="#18181B" />
            <circle cx="38" cy="33" r="2.5" fill="#18181B" />
            <circle cx="32" cy="40" r="2.6" fill="#18181B" />
          </>
        );
      case 'panda':
        return (
          <>
            <circle cx="19" cy="18" r="6" fill="#18181B" />
            <circle cx="45" cy="18" r="6" fill="#18181B" />
            <circle cx="32" cy="36" r="17" fill="#F4F4F5" />
            <ellipse cx="25" cy="33" rx="4.5" ry="5.5" transform="rotate(-15 25 33)" fill="#18181B" />
            <ellipse cx="39" cy="33" rx="4.5" ry="5.5" transform="rotate(15 39 33)" fill="#18181B" />
            <circle cx="25.5" cy="32.5" r="1.6" fill="#FFFFFF" />
            <circle cx="38.5" cy="32.5" r="1.6" fill="#FFFFFF" />
            <ellipse cx="32" cy="40" rx="3" ry="2" fill="#18181B" />
            <path d="M28 44 Q32 47 36 44" stroke="#18181B" strokeWidth="2" fill="none" strokeLinecap="round" />
          </>
        );
      case 'frog':
        return (
          <>
            <circle cx="22" cy="22" r="7" fill="#34D399" />
            <circle cx="42" cy="22" r="7" fill="#34D399" />
            <ellipse cx="32" cy="38" rx="18" ry="14" fill="#10B981" />
            <circle cx="22" cy="22" r="4" fill="#FFFFFF" />
            <circle cx="42" cy="22" r="4" fill="#FFFFFF" />
            <circle cx="22.5" cy="22" r="2" fill="#09090B" />
            <circle cx="41.5" cy="22" r="2" fill="#09090B" />
            <circle cx="21" cy="38" r="2.8" fill="#FB7185" opacity="0.7" />
            <circle cx="43" cy="38" r="2.8" fill="#FB7185" opacity="0.7" />
            <path d="M23 41 Q32 47 41 41" stroke="#06281E" strokeWidth="2.3" fill="none" strokeLinecap="round" />
          </>
        );
      case 'shiba':
        return (
          <>
            <polygon points="15,26 20,11 29,21" fill="#D97706" />
            <polygon points="49,26 44,11 35,21" fill="#D97706" />
            <circle cx="32" cy="36" r="17" fill="#FBBF24" />
            <path d="M18 37 Q32 45 46 37 Q44 50 32 51 Q20 50 18 37 Z" fill="#FEF3C7" />
            <circle cx="25.5" cy="32.5" r="2.3" fill="#18181B" />
            <circle cx="38.5" cy="32.5" r="2.3" fill="#18181B" />
            <circle cx="25" cy="28" r="1.4" fill="#FEF3C7" />
            <circle cx="39" cy="28" r="1.4" fill="#FEF3C7" />
            <ellipse cx="32" cy="39" rx="3" ry="2.2" fill="#18181B" />
            <path d="M27 43 Q32 46 37 43" stroke="#18181B" strokeWidth="1.9" fill="none" strokeLinecap="round" />
          </>
        );
      case 'rabbit':
        return (
          <>
            <ellipse cx="24" cy="17" rx="4.5" ry="12" transform="rotate(-8 24 17)" fill="#FCE7F3" />
            <ellipse cx="40" cy="17" rx="4.5" ry="12" transform="rotate(8 40 17)" fill="#FCE7F3" />
            <ellipse cx="24" cy="17" rx="2" ry="7.5" transform="rotate(-8 24 17)" fill="#F472B6" />
            <ellipse cx="40" cy="17" rx="2" ry="7.5" transform="rotate(8 40 17)" fill="#F472B6" />
            <circle cx="32" cy="39" r="15.5" fill="#FDF2F8" />
            <circle cx="26.5" cy="37" r="2.4" fill="#18181B" />
            <circle cx="37.5" cy="37" r="2.4" fill="#18181B" />
            <circle cx="32" cy="41.5" r="2" fill="#F472B6" />
            <path d="M28 45 Q32 47.5 36 45" stroke="#18181B" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          </>
        );
      case 'bear':
        return (
          <>
            <circle cx="19" cy="19" r="6" fill="#B45309" />
            <circle cx="45" cy="19" r="6" fill="#B45309" />
            <circle cx="19" cy="19" r="3" fill="#FDE68A" />
            <circle cx="45" cy="19" r="3" fill="#FDE68A" />
            <circle cx="32" cy="36" r="17" fill="#D97706" />
            <ellipse cx="32" cy="41" rx="7" ry="5.5" fill="#FDE68A" />
            <circle cx="25.5" cy="32" r="2.3" fill="#18181B" />
            <circle cx="38.5" cy="32" r="2.3" fill="#18181B" />
            <ellipse cx="32" cy="39.5" rx="2.8" ry="2" fill="#18181B" />
          </>
        );
      case 'penguin':
        return (
          <>
            <circle cx="32" cy="35" r="17.5" fill="#1C1C21" />
            <path d="M20 35 Q25 22 32 30 Q39 22 44 35 Q43 50 32 51 Q21 50 20 35 Z" fill="#F8FAFC" />
            <circle cx="26" cy="32.5" r="2.3" fill="#09090B" />
            <circle cx="38" cy="32.5" r="2.3" fill="#09090B" />
            <polygon points="32,42 27,36 37,36" fill="#FBBF24" />
          </>
        );
      case 'koala':
        return (
          <>
            <circle cx="16" cy="27" r="7.5" fill="#94A3B8" />
            <circle cx="48" cy="27" r="7.5" fill="#94A3B8" />
            <circle cx="16" cy="27" r="4" fill="#E2E8F0" />
            <circle cx="48" cy="27" r="4" fill="#E2E8F0" />
            <circle cx="32" cy="36" r="15.5" fill="#CBD5E1" />
            <circle cx="25.5" cy="33" r="2.2" fill="#09090B" />
            <circle cx="38.5" cy="33" r="2.2" fill="#09090B" />
            <ellipse cx="32" cy="39" rx="4" ry="5.5" fill="#334155" />
          </>
        );
      case 'tiger':
        return (
          <>
            <circle cx="19" cy="19" r="5.5" fill="#EA580C" />
            <circle cx="45" cy="19" r="5.5" fill="#EA580C" />
            <circle cx="32" cy="36" r="17" fill="#FB923C" />
            <path d="M28 21 L32 27 L36 21 M18 33 L23 35 M46 33 L41 35" stroke="#18181B" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <ellipse cx="32" cy="41" rx="7" ry="5.5" fill="#FFFBEB" />
            <circle cx="25.5" cy="32.5" r="2.3" fill="#18181B" />
            <circle cx="38.5" cy="32.5" r="2.3" fill="#18181B" />
            <polygon points="32,40 29,37 35,37" fill="#18181B" />
          </>
        );
      case 'bot':
        return (
          <>
            <line x1="32" y1="12" x2="32" y2="19" stroke="#34D399" strokeWidth="2.5" strokeLinecap="round" />
            <circle cx="32" cy="10.5" r="3" fill="#FBBF24" />
            <rect x="16" y="19" width="32" height="28" rx="9" fill="#18181B" stroke="#34D399" strokeWidth="2" />
            <rect x="21" y="26" width="22" height="10" rx="5" fill="#064E3B" />
            <circle cx="26.5" cy="31" r="2.5" fill="#34D399" />
            <circle cx="37.5" cy="31" r="2.5" fill="#34D399" />
            <path d="M26 41 H38" stroke="#34D399" strokeWidth="2.2" strokeLinecap="round" />
          </>
        );
      case 'owl':
      default:
        return (
          <>
            <polygon points="16,22 14,12 24,18" fill="#10B981" />
            <polygon points="48,22 50,12 40,18" fill="#10B981" />
            <circle cx="32" cy="36" r="17" fill="#059669" />
            <circle cx="25.5" cy="33" r="6.5" fill="#ECFDF5" />
            <circle cx="38.5" cy="33" r="6.5" fill="#ECFDF5" />
            <circle cx="25.5" cy="33" r="3" fill="#09090B" />
            <circle cx="38.5" cy="33" r="3" fill="#09090B" />
            <circle cx="26.5" cy="31.8" r="1" fill="#FFFFFF" />
            <circle cx="39.5" cy="31.8" r="1" fill="#FFFFFF" />
            <polygon points="32,43 28.5,37 35.5,37" fill="#FBBF24" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 64 64"
      className={cn('h-full w-full block', className)}
      aria-hidden="true"
    >
      <rect width="64" height="64" rx="16" fill={preset.backdrop} />
      {renderFace()}
    </svg>
  );
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg' | 'xl', string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-9 w-9 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
};

const TONE_CLASSES: Record<'default' | 'emerald' | 'rose' | 'amber', string> = {
  default: 'bg-[#2D3437] border-[#394145] text-[#F3F4F6]',
  emerald: 'bg-[#10B981]/14 border-[#10B981]/35 text-[#34D399]',
  rose: 'bg-[#F87171]/14 border-[#F87171]/35 text-[#F87171]',
  amber: 'bg-[#FBBF24]/14 border-[#FBBF24]/35 text-[#FBBF24]',
};

function getInitials(name?: string | null, fallback = 'O'): string {
  const clean = (name || '').trim();
  if (!clean) return fallback;
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export interface UserAvatarProps {
  name?: string | null;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  shape?: 'circle' | 'rounded';
  tone?: 'default' | 'emerald' | 'rose' | 'amber';
  className?: string;
  monogramClassName?: string;
}

export default function UserAvatar({
  name,
  avatarUrl,
  size = 'md',
  shape = 'circle',
  tone = 'default',
  className,
  monogramClassName,
}: UserAvatarProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const trimmed = (avatarUrl || '').trim();
  const radiusClass = shape === 'rounded' ? 'rounded-xl' : 'rounded-full';
  const preset = getCartoonAvatarPreset(trimmed);

  if (preset) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 overflow-hidden border select-none',
          radiusClass,
          SIZE_CLASSES[size],
          className,
        )}
        style={{ borderColor: `${preset.ring}66`, backgroundColor: preset.backdrop }}
        aria-label={name ? `${name} avatar` : preset.label}
      >
        <CartoonMascotSvg presetId={preset.id} />
      </span>
    );
  }

  const isHttp = /^https?:\/\//i.test(trimmed);
  if (trimmed && isHttp && !/dicebear\.com/i.test(trimmed) && failedUrl !== trimmed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={trimmed}
        alt={name || 'User avatar'}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(trimmed)}
        className={cn(
          'object-cover border border-[#394145] bg-[#2D3437] shrink-0',
          radiusClass,
          SIZE_CLASSES[size],
          className,
        )}
      />
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center border font-semibold shrink-0 select-none',
        radiusClass,
        SIZE_CLASSES[size],
        monogramClassName || TONE_CLASSES[tone],
        className,
      )}
      aria-label={name ? `${name} monogram` : 'User avatar'}
    >
      {getInitials(name)}
    </span>
  );
}
