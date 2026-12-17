export interface CartoonAvatarPreset {
  id: string;
  presetValue: `preset:${string}`;
  label: string;
  tagline: string;
  backdrop: string;
  ring: string;
}

export const CARTOON_AVATARS: readonly CartoonAvatarPreset[] = [
  {
    id: 'owl',
    presetValue: 'preset:owl',
    label: 'Barnaby Owl',
    tagline: 'Ledger night watch',
    backdrop: '#0F2E26',
    ring: '#10B981',
  },
  {
    id: 'cat',
    presetValue: 'preset:cat',
    label: 'Chai Cat',
    tagline: 'Split czar',
    backdrop: '#331F1D',
    ring: '#FB7185',
  },
  {
    id: 'fox',
    presetValue: 'preset:fox',
    label: 'Yogi Fox',
    tagline: 'Cashback hunter',
    backdrop: '#362310',
    ring: '#FBBF24',
  },
  {
    id: 'panda',
    presetValue: 'preset:panda',
    label: 'Boba Panda',
    tagline: 'Chill payer',
    backdrop: '#12292D',
    ring: '#2DD4BF',
  },
  {
    id: 'frog',
    presetValue: 'preset:frog',
    label: 'Hoppy Frog',
    tagline: 'Zero-balance zen',
    backdrop: '#13311E',
    ring: '#34D399',
  },
  {
    id: 'shiba',
    presetValue: 'preset:shiba',
    label: 'Inu Shiba',
    tagline: 'Much settle, very UPI',
    backdrop: '#332712',
    ring: '#F59E0B',
  },
  {
    id: 'rabbit',
    presetValue: 'preset:rabbit',
    label: 'Mochi Bunny',
    tagline: 'Instant reminder',
    backdrop: '#301A28',
    ring: '#F472B6',
  },
  {
    id: 'bear',
    presetValue: 'preset:bear',
    label: 'Chai Bear',
    tagline: 'Cozy host',
    backdrop: '#2C2019',
    ring: '#FB923C',
  },
  {
    id: 'penguin',
    presetValue: 'preset:penguin',
    label: 'Pip Penguin',
    tagline: 'Cool under taxes',
    backdrop: '#10222E',
    ring: '#38BDF8',
  },
  {
    id: 'koala',
    presetValue: 'preset:koala',
    label: 'Koko Koala',
    tagline: 'Easy math',
    backdrop: '#1F2329',
    ring: '#A1A9AD',
  },
  {
    id: 'tiger',
    presetValue: 'preset:tiger',
    label: 'Sheru Tiger',
    tagline: 'Trip captain',
    backdrop: '#38200D',
    ring: '#FB923C',
  },
  {
    id: 'bot',
    presetValue: 'preset:bot',
    label: 'Minty Bot',
    tagline: 'Auto-splitter',
    backdrop: '#0E2924',
    ring: '#10B981',
  },
] as const;

export const CARTOON_AVATAR_PRESET_REGEX = /^preset:([a-z0-9-]+)$/i;

export function isCartoonAvatarPreset(value?: string | null): boolean {
  if (!value) return false;
  return CARTOON_AVATAR_PRESET_REGEX.test(value.trim());
}

export function extractCartoonAvatarId(value?: string | null): string | null {
  if (!value) return null;
  const match = value.trim().match(CARTOON_AVATAR_PRESET_REGEX);
  return match ? match[1].toLowerCase() : null;
}

export function getCartoonAvatarPreset(valueOrId?: string | null): CartoonAvatarPreset | null {
  if (!valueOrId) return null;
  const normalized = extractCartoonAvatarId(valueOrId) ?? valueOrId.trim().toLowerCase();
  return CARTOON_AVATARS.find((item) => item.id === normalized) ?? null;
}
