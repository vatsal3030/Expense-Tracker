'use client';

import React, { useState } from 'react';
import { Check, Image as ImageIcon, RotateCcw } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  MONOGRAM_SWATCHES,
  getInitials,
  getMonogramSwatch,
  isValidHttpUrl,
  sanitizeAvatarUrl,
  type MonogramSwatchId,
} from './settingsTypes';

export interface AvatarMonogramPickerProps {
  name: string;
  avatarUrl: string;
  swatch: MonogramSwatchId;
  googleAvatarUrl?: string;
  onChangeAvatarUrl: (url: string) => void;
  onChangeSwatch: (swatch: MonogramSwatchId) => void;
  compact?: boolean;
}

export function AvatarMonogramBadge({
  name,
  avatarUrl,
  swatch,
  size = 'lg',
  className,
}: {
  name: string;
  avatarUrl?: string | null;
  swatch: MonogramSwatchId;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const cleanUrl = sanitizeAvatarUrl(avatarUrl);
  const showImage = Boolean(cleanUrl && isValidHttpUrl(cleanUrl) && failedUrl !== cleanUrl);
  const config = getMonogramSwatch(swatch);
  const initials = getInitials(name, 'O');

  const sizes: Record<'sm' | 'md' | 'lg' | 'xl', string> = {
    sm: 'h-9 w-9 text-xs',
    md: 'h-12 w-12 text-sm',
    lg: 'h-16 w-16 text-lg',
    xl: 'h-20 w-20 text-xl',
  };

  if (showImage) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={cleanUrl}
        alt={name || 'Profile avatar'}
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(cleanUrl)}
        className={cn(
          'rounded-2xl object-cover border border-white/[0.14] bg-[#141418] shrink-0',
          sizes[size],
          className,
        )}
      />
    );
  }

  return (
    <div
      aria-label={`${name || 'User'} initials avatar`}
      className={cn(
        'rounded-2xl border flex items-center justify-center font-bold tracking-tight shrink-0 select-none',
        sizes[size],
        config.avatarClass,
        className,
      )}
    >
      {initials}
    </div>
  );
}

export function AvatarMonogramPicker({
  name,
  avatarUrl,
  swatch,
  googleAvatarUrl,
  onChangeAvatarUrl,
  onChangeSwatch,
  compact = false,
}: AvatarMonogramPickerProps) {
  const cleanAvatarUrl = sanitizeAvatarUrl(avatarUrl);
  const cleanGoogleUrl = sanitizeAvatarUrl(googleAvatarUrl);
  const isCustomPhoto = Boolean(cleanAvatarUrl && isValidHttpUrl(cleanAvatarUrl));
  const isGoogleSelected = Boolean(cleanGoogleUrl && cleanAvatarUrl === cleanGoogleUrl);
  const initials = getInitials(name, 'O');

  const urlError =
    avatarUrl.trim().length > 0 && !isValidHttpUrl(avatarUrl.trim())
      ? 'Enter a valid https:// image URL or choose a monogram swatch.'
      : null;

  return (
    <div className="space-y-4">
      {/* Live Avatar Preview */}
      <div className="flex items-center justify-between gap-3 rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3.5">
        <div className="flex items-center gap-3.5 min-w-0">
          <AvatarMonogramBadge
            name={name}
            avatarUrl={cleanAvatarUrl}
            swatch={swatch}
            size={compact ? 'md' : 'lg'}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-[#F5F5F7] truncate">
                {name.trim() || 'Your Profile'}
              </span>
              <Badge variant={isCustomPhoto ? 'secondary' : 'emerald'}>
                {isCustomPhoto ? 'Photo' : 'Monogram'}
              </Badge>
            </div>
            <p className="text-xs text-[#71717A] mt-0.5">
              {isCustomPhoto
                ? 'Using external profile photo'
                : `${getMonogramSwatch(swatch).label} initial monogram (${initials})`}
            </p>
          </div>
        </div>

        {isCustomPhoto ? (
          <button
            type="button"
            onClick={() => onChangeAvatarUrl('')}
            className="inline-flex items-center gap-1 rounded-lg bg-[#141418] border border-white/[0.10] px-2.5 py-1.5 text-[11px] font-medium text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.20] transition-colors cursor-pointer shrink-0"
            title="Switch back to monogram"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        ) : null}
      </div>

      {/* Optional Google Account Photo */}
      {cleanGoogleUrl ? (
        <button
          type="button"
          onClick={() => onChangeAvatarUrl(cleanGoogleUrl)}
          className={cn(
            'w-full flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-colors cursor-pointer',
            isGoogleSelected
              ? 'bg-[#10B981]/12 border-[#10B981]/45'
              : 'bg-[#141418] border-white/[0.09] hover:border-white/[0.18]',
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={cleanGoogleUrl}
              alt="Google account photo"
              referrerPolicy="no-referrer"
              className="h-9 w-9 rounded-xl object-cover border border-white/[0.14] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#F5F5F7]">
                Google Account Photo
              </div>
              <div className="text-[11px] text-[#71717A]">
                {isGoogleSelected
                  ? 'Currently active on your ledger'
                  : 'Use your verified Google photo'}
              </div>
            </div>
          </div>
          {isGoogleSelected ? (
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#10B981] text-[#04110B] shrink-0">
              <Check className="h-3 w-3 stroke-[3]" />
            </span>
          ) : null}
        </button>
      ) : null}

      {/* Initial Monogram Swatches */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#A1A1AA]">
            Initial Monogram Swatches
          </span>
          <span className="text-[11px] text-[#71717A]">Clean &amp; fast</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {MONOGRAM_SWATCHES.map((item) => {
            const active = !isCustomPhoto && swatch === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onChangeSwatch(item.id);
                  onChangeAvatarUrl('');
                }}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-xl border py-2.5 px-2 transition-colors cursor-pointer',
                  active
                    ? 'bg-[#10B981]/12 border-[#10B981]/50'
                    : 'bg-[#141418] border-white/[0.09] hover:border-white/[0.18]',
                )}
              >
                <div
                  className={cn(
                    'relative h-10 w-10 rounded-xl border flex items-center justify-center text-xs font-bold',
                    item.avatarClass,
                  )}
                >
                  {initials}
                  {active ? (
                    <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#10B981] text-[#04110B]">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  ) : null}
                </div>
                <span
                  className={cn(
                    'text-[11px] font-medium',
                    active ? 'text-[#34D399]' : 'text-[#A1A1AA]',
                  )}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Optional Custom Photo URL */}
      <div className="space-y-1.5">
        <label
          htmlFor="settings-custom-avatar-url"
          className="block text-xs font-medium text-[#A1A1AA]"
        >
          Custom Photo URL (Optional)
        </label>
        <Input
          id="settings-custom-avatar-url"
          type="url"
          value={cleanAvatarUrl}
          onChange={(e) => onChangeAvatarUrl(e.target.value)}
          placeholder="https://example.com/photo.jpg"
          leadingIcon={<ImageIcon className="h-4 w-4" />}
          error={Boolean(urlError)}
        />
        {urlError ? (
          <p className="text-[11px] text-[#FB7185]">{urlError}</p>
        ) : (
          <p className="text-[11px] text-[#71717A]">
            Leave empty to use your selected initial monogram across Owino.
          </p>
        )}
      </div>
    </div>
  );
}
