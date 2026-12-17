'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';

export type AccentPreset = 'emerald' | 'violet' | 'teal' | 'amber' | 'rose' | 'mono';

export interface AccentColorConfig {
  id: AccentPreset;
  name: string;
  h: number;
  s: number;
  l: number;
  hex: string;
  strongHex: string;
  hoverHex: string;
  accentHex?: string;
  textHex: string;
  softRgba: string;
  borderRgba: string;
  fg: string;
  badge: string;
}

export const ACCENT_PRESETS: Record<AccentPreset, AccentColorConfig> = {
  emerald: {
    id: 'emerald',
    name: 'Deep Emerald',
    h: 162,
    s: 88,
    l: 26,
    hex: '#087F5B',
    strongHex: '#066C4D',
    hoverHex: '#099268',
    accentHex: '#10B981',
    textHex: '#34D399',
    softRgba: 'rgba(16, 185, 129, 0.14)',
    borderRgba: 'rgba(16, 185, 129, 0.28)',
    fg: '#F3F4F6',
    badge: 'Recommended',
  },
  violet: {
    id: 'violet',
    name: 'Iris Violet',
    h: 252,
    s: 90,
    l: 68,
    hex: '#8B8CFF',
    strongHex: '#6F70E6',
    hoverHex: '#9D9EFF',
    textHex: '#A5A6FF',
    softRgba: 'rgba(139, 140, 255, 0.14)',
    borderRgba: 'rgba(139, 140, 255, 0.30)',
    fg: '#171A1C',
    badge: 'Modern SaaS',
  },
  teal: {
    id: 'teal',
    name: 'Electric Cyan',
    h: 172,
    s: 66,
    l: 50,
    hex: '#2DD4BF',
    strongHex: '#14B8A6',
    hoverHex: '#5EEAD4',
    textHex: '#5EEAD4',
    softRgba: 'rgba(45, 212, 191, 0.14)',
    borderRgba: 'rgba(45, 212, 191, 0.30)',
    fg: '#171A1C',
    badge: 'High Contrast',
  },
  amber: {
    id: 'amber',
    name: 'Amber Gold',
    h: 38,
    s: 92,
    l: 56,
    hex: '#F59E0B',
    strongHex: '#D97706',
    hoverHex: '#FBBF24',
    textHex: '#FBBF24',
    softRgba: 'rgba(245, 158, 11, 0.14)',
    borderRgba: 'rgba(245, 158, 11, 0.30)',
    fg: '#171A1C',
    badge: 'Warm Highlight',
  },
  rose: {
    id: 'rose',
    name: 'Rose Coral',
    h: 350,
    s: 89,
    l: 66,
    hex: '#FB7185',
    strongHex: '#E11D48',
    hoverHex: '#FDA4AF',
    textHex: '#FDA4AF',
    softRgba: 'rgba(251, 113, 133, 0.14)',
    borderRgba: 'rgba(251, 113, 133, 0.30)',
    fg: '#171A1C',
    badge: 'Vibrant',
  },
  mono: {
    id: 'mono',
    name: 'Graphite Mono',
    h: 220,
    s: 13,
    l: 96,
    hex: '#F3F4F6',
    strongHex: '#D1D5DB',
    hoverHex: '#FFFFFF',
    textHex: '#F3F4F6',
    softRgba: 'rgba(243, 244, 246, 0.14)',
    borderRgba: 'rgba(243, 244, 246, 0.28)',
    fg: '#171A1C',
    badge: 'Minimalist',
  },
};

export function applyAccentPreset(presetKey: AccentPreset) {
  if (typeof document === 'undefined') return;
  const p = ACCENT_PRESETS[presetKey] || ACCENT_PRESETS.emerald;
  const root = document.documentElement;
  root.style.setProperty('--accent-h', `${p.h}`);
  root.style.setProperty('--accent-s', `${p.s}%`);
  root.style.setProperty('--accent-l', `${p.l}%`);
  root.style.setProperty('--brand-primary', p.hex);
  root.style.setProperty('--brand-primary-strong', p.strongHex);
  root.style.setProperty('--brand-primary-hover', p.hoverHex);
  root.style.setProperty('--brand-primary-fg', p.fg);
  root.style.setProperty('--brand', p.hex);
  root.style.setProperty('--primary', p.hex);
  root.style.setProperty('--primary-foreground', p.fg);
  root.style.setProperty('--on-primary', p.fg);
  root.style.setProperty('--ring', p.accentHex || p.textHex);
  root.style.setProperty('--accent', p.accentHex || p.hex);
  root.style.setProperty('--accent-strong', p.strongHex);
  root.style.setProperty('--accent-text', p.textHex);
  root.style.setProperty('--accent-soft', p.softRgba);
  root.style.setProperty('--accent-border', p.borderRgba);
  try {
    localStorage.setItem('owino_accent_preset', presetKey);
  } catch {}
}

type ThemeMode = 'light' | 'dark';

interface ThemeContextType {
  mode: ThemeMode;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
  accent: AccentPreset;
  setAccent: (accent: AccentPreset) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  mode: 'dark',
  toggleTheme: () => {},
  setMode: () => {},
  accent: 'emerald',
  setAccent: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [accent, setAccentState] = useState<AccentPreset>('emerald');

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.add('dark');
      root.classList.remove('light');
      try {
        localStorage.setItem('fairshare-theme', 'dark');
      } catch {}

      let savedAccent: AccentPreset = 'emerald';
      try {
        savedAccent = (localStorage.getItem('owino_accent_preset') as AccentPreset) || 'emerald';
      } catch {}

      if (ACCENT_PRESETS[savedAccent]) {
        setAccentState(savedAccent);
        applyAccentPreset(savedAccent);
      } else {
        applyAccentPreset('emerald');
      }
    }
  }, []);

  const setAccent = (newAccent: AccentPreset) => {
    setAccentState(newAccent);
    applyAccentPreset(newAccent);
  };

  return (
    <ThemeContext.Provider value={{ mode: 'dark', toggleTheme: () => {}, setMode: () => {}, accent, setAccent }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useThemeMode() {
  return useContext(ThemeContext);
}
