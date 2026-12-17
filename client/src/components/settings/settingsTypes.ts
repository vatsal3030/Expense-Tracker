import { isCartoonAvatarPreset } from '@/lib/cartoonAvatars';

export type SettingsTabId = 'profile' | 'financial' | 'preferences' | 'security';

export type MonogramSwatchId =
  | 'emerald'
  | 'obsidian'
  | 'indigo'
  | 'teal'
  | 'amber'
  | 'rose';

export type DefaultSplitType =
  | 'EQUAL'
  | 'EXACT'
  | 'PERCENTAGE'
  | 'SHARES'
  | 'ADJUSTMENT';

export type EffectsLevel = 'rich' | 'balanced' | 'lite';
export type EmailFrequency = 'instant' | 'daily' | 'weekly' | 'never';
export type BudgetAlertThreshold = '50' | '75' | '80' | '90' | '100';

export interface ProfileFormState {
  name: string;
  username: string;
  phone: string;
  defaultCurrency: string;
  timezone: string;
  avatarUrl: string;
}

export interface UserPreferencesState {
  defaultSplitType: DefaultSplitType;
  upiId: string;
  autoSimplifyDebts: boolean;
  lakhsFormatting: boolean;
  compactDensity: boolean;
  privacyBlur: boolean;
  soundEffects: boolean;
  emailFrequency: EmailFrequency;
  budgetAlertThreshold: BudgetAlertThreshold;
  involvedOnlyNotifications: boolean;
  bioTagline: string;
  effectsLevel: EffectsLevel;
  avatarSwatch: MonogramSwatchId;
}

export interface UsernameCheckStatus {
  checking: boolean;
  available?: boolean;
  isCurrent?: boolean;
  message?: string;
}

export const PREFERENCES_STORAGE_KEY = 'owino_user_preferences';

export const DEFAULT_USER_PREFERENCES: UserPreferencesState = {
  defaultSplitType: 'EQUAL',
  upiId: '',
  autoSimplifyDebts: true,
  lakhsFormatting: true,
  compactDensity: false,
  privacyBlur: false,
  soundEffects: true,
  emailFrequency: 'instant',
  budgetAlertThreshold: '80',
  involvedOnlyNotifications: true,
  bioTagline: '',
  effectsLevel: 'balanced',
  avatarSwatch: 'emerald',
};

export interface MonogramSwatchConfig {
  id: MonogramSwatchId;
  label: string;
  dotClass: string;
  avatarClass: string;
  ringClass: string;
}

export const MONOGRAM_SWATCHES: readonly MonogramSwatchConfig[] = [
  {
    id: 'emerald',
    label: 'Emerald',
    dotClass: 'bg-[#10B981]',
    avatarClass: 'bg-[#10B981]/18 border-[#10B981]/45 text-[#34D399]',
    ringClass: 'ring-[#10B981]/40',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    dotClass: 'bg-[#27272A] border border-white/25',
    avatarClass: 'bg-[#2D3437] border-white/[0.20] text-[#F3F4F6]',
    ringClass: 'ring-white/30',
  },
  {
    id: 'indigo',
    label: 'Indigo',
    dotClass: 'bg-[#818CF8]',
    avatarClass: 'bg-[#818CF8]/18 border-[#818CF8]/45 text-[#A5B4FC]',
    ringClass: 'ring-[#818CF8]/40',
  },
  {
    id: 'teal',
    label: 'Teal',
    dotClass: 'bg-[#2DD4BF]',
    avatarClass: 'bg-[#2DD4BF]/18 border-[#2DD4BF]/45 text-[#5EEAD4]',
    ringClass: 'ring-[#2DD4BF]/40',
  },
  {
    id: 'amber',
    label: 'Amber',
    dotClass: 'bg-[#FBBF24]',
    avatarClass: 'bg-[#FBBF24]/18 border-[#FBBF24]/45 text-[#FCD34D]',
    ringClass: 'ring-[#FBBF24]/40',
  },
  {
    id: 'rose',
    label: 'Rose',
    dotClass: 'bg-[#FB7185]',
    avatarClass: 'bg-[#FB7185]/18 border-[#FB7185]/45 text-[#FDA4AF]',
    ringClass: 'ring-[#FB7185]/40',
  },
];

export const CURRENCY_OPTIONS = [
  { code: 'INR', label: 'INR — Indian Rupee (₹)' },
  { code: 'USD', label: 'USD — US Dollar ($)' },
  { code: 'EUR', label: 'EUR — Euro (€)' },
  { code: 'GBP', label: 'GBP — British Pound (£)' },
  { code: 'AED', label: 'AED — UAE Dirham (د.إ)' },
  { code: 'CAD', label: 'CAD — Canadian Dollar (C$)' },
  { code: 'JPY', label: 'JPY — Japanese Yen (¥)' },
  { code: 'AUD', label: 'AUD — Australian Dollar (A$)' },
  { code: 'SGD', label: 'SGD — Singapore Dollar (S$)' },
] as const;

export const TIMEZONE_OPTIONS = [
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST · UTC+05:30)' },
  { value: 'America/New_York', label: 'America/New York (EST · UTC-05:00)' },
  { value: 'Europe/London', label: 'Europe/London (GMT · UTC+00:00)' },
  { value: 'Asia/Dubai', label: 'Asia/Dubai (GST · UTC+04:00)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST · UTC+09:00)' },
  { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST · UTC+10:00)' },
] as const;

export function getMonogramSwatch(id?: string): MonogramSwatchConfig {
  return (
    MONOGRAM_SWATCHES.find((swatch) => swatch.id === id) ?? MONOGRAM_SWATCHES[0]
  );
}

export function getInitials(name?: string | null, fallback = 'U'): string {
  const clean = (name || '').trim();
  if (!clean) return fallback;
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
}

export function isLegacyCartoonAvatarUrl(url?: string | null): boolean {
  if (!url) return false;
  return /dicebear\.com/i.test(url);
}

export function sanitizeAvatarUrl(url?: string | null): string {
  const trimmed = (url || '').trim();
  if (!trimmed || isLegacyCartoonAvatarUrl(trimmed)) return '';
  return trimmed;
}

export function isValidHttpUrl(url?: string | null): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isValidAvatarValue(url?: string | null): boolean {
  const trimmed = (url || '').trim();
  if (!trimmed) return false;
  return isCartoonAvatarPreset(trimmed) || isValidHttpUrl(trimmed);
}

export function loadStoredPreferences(): UserPreferencesState {
  if (typeof window === 'undefined') return DEFAULT_USER_PREFERENCES;
  try {
    const raw = localStorage.getItem(PREFERENCES_STORAGE_KEY);
    if (!raw) return DEFAULT_USER_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<UserPreferencesState>;
    return {
      ...DEFAULT_USER_PREFERENCES,
      ...parsed,
    };
  } catch {
    return DEFAULT_USER_PREFERENCES;
  }
}
