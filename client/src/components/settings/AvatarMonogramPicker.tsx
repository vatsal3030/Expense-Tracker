'use client';

import React from 'react';
import { Check, RotateCcw, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import UserAvatar, { CartoonMascotSvg } from '@/components/common/UserAvatar';
import {
  CARTOON_AVATARS,
  getCartoonAvatarPreset,
  isCartoonAvatarPreset,
} from '@/lib/cartoonAvatars';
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
  const cleanUrl = sanitizeAvatarUrl(avatarUrl);
  const config = getMonogramSwatch(swatch);

  return (
    <UserAvatar
      name={name}
      avatarUrl={cleanUrl}
      size={size}
      shape="rounded"
      monogramClassName={config.avatarClass}
      className={className}
    />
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
  const activePreset = getCartoonAvatarPreset(cleanAvatarUrl);
  const isPreset = isCartoonAvatarPreset(cleanAvatarUrl) && Boolean(activePreset);
  const isCustomPhoto = !isPreset && Boolean(cleanAvatarUrl && isValidHttpUrl(cleanAvatarUrl));
  const isGoogleSelected = Boolean(cleanGoogleUrl && cleanAvatarUrl === cleanGoogleUrl);
  const initials = getInitials(name, 'O');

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
              <Badge variant={isPreset || !isCustomPhoto ? 'emerald' : 'secondary'}>
                {isPreset ? activePreset!.label : isCustomPhoto ? 'Google' : 'Monogram'}
              </Badge>
            </div>
            <p className="text-xs text-[#71717A] mt-0.5">
              {isPreset
                ? `${activePreset!.tagline} mascot selected`
                : isCustomPhoto
                  ? 'Using Google profile photo'
                  : `${getMonogramSwatch(swatch).label} initial monogram (${initials})`}
            </p>
          </div>
        </div>

        {(isPreset || isCustomPhoto) ? (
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

      {/* Funny Cartoon Mascot Presets */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA]">
            <Sparkles className="h-3.5 w-3.5 text-[#34D399]" />
            <span>Cartoon Character Presets</span>
          </span>
          <span className="text-[11px] text-[#71717A]">Tap to equip</span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {CARTOON_AVATARS.map((item) => {
            const active = activePreset?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeAvatarUrl(item.presetValue)}
                aria-label={`Select ${item.label} cartoon avatar`}
                aria-pressed={active}
                className={cn(
                  'flex flex-col items-center gap-1.5 rounded-xl border py-2.5 px-2 transition-all cursor-pointer',
                  active
                    ? 'bg-[#10B981]/14 border-[#10B981]/55 shadow-[0_0_16px_-6px_rgba(16,185,129,0.5)]'
                    : 'bg-[#141418] border-white/[0.09] hover:border-white/[0.20]',
                )}
              >
                <div className="relative h-11 w-11 rounded-xl overflow-hidden border border-white/[0.12]">
                  <CartoonMascotSvg presetId={item.id} />
                  {active ? (
                    <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#10B981] text-[#04110B]">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  ) : null}
                </div>
                <span
                  className={cn(
                    'text-[11px] font-medium truncate max-w-full',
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
            <UserAvatar
              name={name}
              avatarUrl={cleanGoogleUrl}
              size="md"
              shape="rounded"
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
          <span className="text-[11px] text-[#71717A]">Minimalist fallback</span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {MONOGRAM_SWATCHES.map((item) => {
            const active = !isPreset && !isCustomPhoto && swatch === item.id;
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
    </div>
  );
}
