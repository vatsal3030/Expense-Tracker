'use client';
import { createTheme, responsiveFontSizes } from '@mui/material/styles';

const headingFontFamily = '"Plus Jakarta Sans", "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
const bodyFontFamily = '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

const baseTheme = {
  typography: {
    fontFamily: bodyFontFamily,
    fontSize: 14,
    h1: { fontFamily: headingFontFamily, fontSize: '1.75rem', fontWeight: 700, letterSpacing: '-0.024em', lineHeight: 1.2 },
    h2: { fontFamily: headingFontFamily, fontSize: '1.4rem', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.25 },
    h3: { fontFamily: headingFontFamily, fontSize: '1.15rem', fontWeight: 600, letterSpacing: '-0.015em', lineHeight: 1.3 },
    h4: { fontFamily: headingFontFamily, fontSize: '1rem', fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.35 },
    h5: { fontFamily: headingFontFamily, fontSize: '0.925rem', fontWeight: 600, letterSpacing: '-0.005em', lineHeight: 1.4 },
    h6: { fontFamily: headingFontFamily, fontSize: '0.85rem', fontWeight: 600, letterSpacing: '0em', lineHeight: 1.4 },
    body1: { fontSize: '0.875rem', lineHeight: 1.5, letterSpacing: '0em' },
    body2: { fontSize: '0.8125rem', lineHeight: 1.5, letterSpacing: '0em' },
    subtitle1: { fontSize: '0.875rem', fontWeight: 500 },
    subtitle2: { fontSize: '0.8125rem', fontWeight: 600 },
    caption: { fontSize: '0.75rem', lineHeight: 1.4, fontWeight: 500 },
    button: { fontFamily: headingFontFamily, fontSize: '0.8125rem', fontWeight: 600, textTransform: 'none' as const },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 9999,
          padding: '8px 18px',
          fontSize: '0.8125rem',
          fontWeight: 600,
          textTransform: 'none' as const,
          boxShadow: 'none',
          transition: 'background-color 0.16s ease, border-color 0.16s ease, filter 0.16s ease, transform 0.08s ease',
          '&:active': { transform: 'scale(0.98)' },
          '&:hover': { boxShadow: 'none' },
        },
        containedPrimary: {
          background: 'var(--brand-primary, #10B981)',
          color: 'var(--brand-primary-fg, #04130D)',
          fontWeight: 700,
          border: '1px solid rgba(255, 255, 255, 0.16)',
          boxShadow: '0 4px 14px -4px rgba(16, 185, 129, 0.42)',
          '&:hover': {
            background: 'var(--brand-primary, #10B981)',
            filter: 'brightness(1.07)',
          },
        },
        containedSecondary: {
          background: '#141418',
          color: '#F5F5F7',
          border: '1px solid rgba(255, 255, 255, 0.13)',
          '&:hover': {
            background: '#1B1B21',
            borderColor: 'rgba(255, 255, 255, 0.22)',
          },
        },
        outlined: {
          borderRadius: 9999,
          borderColor: 'rgba(255, 255, 255, 0.14)',
          backgroundColor: 'rgba(255, 255, 255, 0.03)',
          color: '#F5F5F7',
          '&:hover': {
            borderColor: 'rgba(255, 255, 255, 0.24)',
            backgroundColor: 'rgba(255, 255, 255, 0.07)',
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          transition: 'border-color 0.16s ease, box-shadow 0.16s ease',
        },
      },
    },
    MuiChip: {
      styleOverrides: {
        root: {
          borderRadius: 9999,
          fontWeight: 600,
          fontSize: '0.75rem',
        },
      },
    },
    MuiSkeleton: {
      styleOverrides: {
        root: {
          backgroundColor: 'rgba(255, 255, 255, 0.06)',
          borderRadius: 10,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 18,
          '@media (max-width: 600px)': {
            margin: '12px !important',
            width: 'calc(100% - 24px) !important',
            maxWidth: 'calc(100% - 24px) !important',
            maxHeight: 'calc(100% - 32px) !important',
            borderRadius: '16px !important',
          },
        },
      },
    },
  },
};

export const darkTheme = responsiveFontSizes(
  createTheme({
    ...baseTheme,
    palette: {
      mode: 'dark',
      primary: {
        main: '#10B981',
        light: '#34D399',
        dark: '#059669',
        contrastText: '#04130D',
      },
      secondary: {
        main: '#B4B4BC',
        light: '#E4E4E7',
        dark: '#71717A',
        contrastText: '#060608',
      },
      success: {
        main: '#34D399',
        light: '#7DDFB0',
        dark: '#059669',
        contrastText: '#04130D',
      },
      warning: {
        main: '#FBBF24',
        light: '#FDE68A',
        dark: '#D97706',
        contrastText: '#060608',
      },
      error: {
        main: '#FB7185',
        light: '#FF8A98',
        dark: '#E11D48',
        contrastText: '#060608',
      },
      background: {
        default: '#060608',
        paper: '#0D0D10',
      },
      text: {
        primary: '#F5F5F7',
        secondary: '#B4B4BC',
      },
      divider: 'rgba(255, 255, 255, 0.08)',
    },
    components: {
      ...baseTheme.components,
      MuiCard: {
        styleOverrides: {
          root: {
            ...baseTheme.components?.MuiCard?.styleOverrides?.root,
            position: 'relative',
            borderRadius: 16,
            background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.032) 0%, rgba(255, 255, 255, 0.008) 100%), #0D0D10',
            border: '1px solid rgba(255, 255, 255, 0.13)',
            borderTopColor: 'rgba(255, 255, 255, 0.20)',
            borderBottomColor: 'rgba(255, 255, 255, 0.13)',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.07), 0 8px 24px -6px rgba(0, 0, 0, 0.55)',
            '&:hover': {
              borderColor: 'rgba(255, 255, 255, 0.22)',
              borderTopColor: 'rgba(255, 255, 255, 0.28)',
              borderBottomColor: 'rgba(255, 255, 255, 0.22)',
            },
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            background: '#0D0D10',
            backgroundImage: 'none',
            borderRadius: 16,
          },
        },
      },
      MuiDrawer: {
        styleOverrides: {
          paper: {
            background: '#09090C',
            borderRight: '1px solid rgba(255, 255, 255, 0.09)',
            boxShadow: '8px 0 32px -8px rgba(0, 0, 0, 0.70)',
          },
        },
      },
      MuiBackdrop: {
        styleOverrides: {
          root: {
            backgroundColor: 'rgba(4, 4, 6, 0.76)',
            backdropFilter: 'none !important',
            WebkitBackdropFilter: 'none !important',
          },
        },
      },
      MuiModal: {
        styleOverrides: {
          backdrop: {
            backdropFilter: 'none !important',
            WebkitBackdropFilter: 'none !important',
          },
        },
      },
      MuiDialog: {
        styleOverrides: {
          paper: {
            ...baseTheme.components?.MuiDialog?.styleOverrides?.paper,
            borderRadius: 18,
            background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(255, 255, 255, 0.01) 100%), #101014',
            backdropFilter: 'blur(28px) saturate(160%)',
            WebkitBackdropFilter: 'blur(28px) saturate(160%)',
            border: '1px solid rgba(255, 255, 255, 0.16)',
            borderTopColor: 'rgba(255, 255, 255, 0.26)',
            boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 24px 64px -12px rgba(0, 0, 0, 0.85)',
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            borderRadius: 14,
            background: '#111115',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            boxShadow: '0 20px 48px -8px rgba(0, 0, 0, 0.80)',
          },
        },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            backgroundColor: '#141418',
            '& fieldset': { borderColor: 'rgba(255, 255, 255, 0.12)' },
            '&:hover fieldset': { borderColor: 'rgba(255, 255, 255, 0.22)' },
            '&.Mui-focused fieldset': { borderColor: '#10B981', borderWidth: '1.5px' },
          },
        },
      },
    },
  } as any)
);

export const lightTheme = darkTheme;
