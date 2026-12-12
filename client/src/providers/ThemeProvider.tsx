'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { ThemeProvider as MUIThemeProvider } from '@mui/material';
import { darkTheme } from '@/theme/theme';

export type AccentPreset = 'emerald' | 'violet' | 'teal' | 'amber' | 'rose' | 'mono';

export interface AccentColorConfig {
  id: AccentPreset;
  name: string;
  h: number;
  s: number;
  l: number;
  hex: string;
  fg: string;
  badge: string;
}

export const ACCENT_PRESETS: Record<AccentPreset, AccentColorConfig> = {
  emerald: { id: 'emerald', name: 'Emerald Mint', h: 160, s: 84, l: 45, hex: '#10B981', fg: '#050505', badge: 'Recommended' },
  violet: { id: 'violet', name: 'Iris Violet', h: 252, s: 90, l: 68, hex: '#8B8CFF', fg: '#050505', badge: 'Modern SaaS' },
  teal: { id: 'teal', name: 'Electric Cyan', h: 172, s: 66, l: 50, hex: '#2DD4BF', fg: '#050505', badge: 'High Contrast' },
  amber: { id: 'amber', name: 'Amber Gold', h: 38, s: 92, l: 56, hex: '#F59E0B', fg: '#050505', badge: 'Warm Glow' },
  rose: { id: 'rose', name: 'Rose Coral', h: 350, s: 89, l: 66, hex: '#FB7185', fg: '#FFFFFF', badge: 'Vibrant' },
  mono: { id: 'mono', name: 'Titanium Mono', h: 0, s: 0, l: 100, hex: '#FFFFFF', fg: '#050505', badge: 'Minimalist' },
};

export function applyAccentPreset(presetKey: AccentPreset) {
  if (typeof document === 'undefined') return;
  const p = ACCENT_PRESETS[presetKey] || ACCENT_PRESETS.emerald;
  const root = document.documentElement;
  root.style.setProperty('--accent-h', `${p.h}`);
  root.style.setProperty('--accent-s', `${p.s}%`);
  root.style.setProperty('--accent-l', `${p.l}%`);
  root.style.setProperty('--brand-primary', p.hex);
  root.style.setProperty('--brand-primary-fg', p.fg);
  root.style.setProperty('--primary', p.hex);
  root.style.setProperty('--primary-foreground', p.fg);
  root.style.setProperty('--on-primary', p.fg);
  root.style.setProperty('--ring', p.hex);
  root.style.setProperty('--accent', `hsl(${p.h} ${p.s}% ${p.l}%)`);
  root.style.setProperty('--accent-strong', `hsl(${p.h} ${p.s}% ${Math.max(p.l - 10, 30)}%)`);
  root.style.setProperty('--accent-soft', `hsl(${p.h} ${p.s}% ${p.l}% / 0.14)`);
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
      <MUIThemeProvider theme={darkTheme}>
        {children}
      </MUIThemeProvider>
    </ThemeContext.Provider>
  );
}

export function useThemeMode() {
  return useContext(ThemeContext);
}
