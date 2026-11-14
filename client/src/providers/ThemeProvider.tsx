'use client';

import React, { createContext, useContext, useEffect } from 'react';
import { ThemeProvider as MUIThemeProvider } from '@mui/material';
import { darkTheme } from '@/theme/theme';

type ThemeMode = 'light' | 'dark';

interface ThemeContextType {
  mode: ThemeMode;
  toggleTheme: () => void;
  setMode: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  mode: 'dark',
  toggleTheme: () => {},
  setMode: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.add('dark');
      root.classList.remove('light');
      try {
        localStorage.setItem('fairshare-theme', 'dark');
      } catch {}
    }
  }, []);

  return (
    <ThemeContext.Provider value={{ mode: 'dark', toggleTheme: () => {}, setMode: () => {} }}>
      <MUIThemeProvider theme={darkTheme}>
        {children}
      </MUIThemeProvider>
    </ThemeContext.Provider>
  );
}

export function useThemeMode() {
  return useContext(ThemeContext);
}
