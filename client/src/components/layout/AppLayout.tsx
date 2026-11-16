'use client';

import React, { useState, useEffect } from 'react';
import { Box, useMediaQuery, useTheme } from '@mui/material';
import { useRouter, usePathname } from 'next/navigation';
import Sidebar, { DRAWER_WIDTH, DRAWER_COLLAPSED_WIDTH } from './Sidebar';
import Header from './Header';
import MobileBottomNav from './MobileBottomNav';
import { useAuth } from '@/providers/AuthProvider';
import BrandLoader from '@/components/common/BrandLoader';

interface AppLayoutProps {
  children: React.ReactNode;
}

export default function AppLayout({ children }: AppLayoutProps) {
  const theme = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading } = useAuth();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      const redirectUrl = `/auth/login?redirect=${encodeURIComponent(pathname || '/dashboard')}`;
      router.push(redirectUrl);
    }
  }, [user?.id, loading, pathname, router]);

  // Prevent accidental number changes when scrolling mouse wheel over number inputs
  useEffect(() => {
    const handleWheel = () => {
      const activeEl = document.activeElement;
      if (activeEl && activeEl.tagName === 'INPUT' && (activeEl as HTMLInputElement).type === 'number') {
        (activeEl as HTMLInputElement).blur();
      }
    };
    window.addEventListener('wheel', handleWheel, { passive: true });
    return () => window.removeEventListener('wheel', handleWheel);
  }, []);

  // While auth session is restoring from Supabase, show the centered professional Owino brand loader
  if (loading) {
    return <BrandLoader phase="session" statusText="Verifying cryptographic session..." />;
  }

  // If unauthenticated, keep showing branded loader while redirect finishes
  if (!user) {
    return <BrandLoader phase="session" statusText="Redirecting to secure login..." />;
  }

  const drawerWidth = collapsed && !isMobile ? DRAWER_COLLAPSED_WIDTH : DRAWER_WIDTH;

  const isLight = theme.palette.mode === 'light';

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh', bgcolor: 'background.default', position: 'relative', overflowX: 'clip' }}>
      {/* Sophisticated Ambient v2 Atmospheric Canvas (4 Orbs: Emerald, Indigo, Teal, Violet) */}
      <Box
        role="presentation"
        className="ambient"
        sx={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 0,
          overflow: 'hidden',
          background: isLight
            ? `
                radial-gradient(ellipse 800px 550px at 10% 10%, rgba(16, 185, 129, 0.05) 0%, transparent 70%),
                radial-gradient(ellipse 750px 500px at 90% 15%, rgba(139, 147, 255, 0.04) 0%, transparent 65%),
                radial-gradient(ellipse 700px 480px at 85% 85%, rgba(20, 184, 166, 0.04) 0%, transparent 65%),
                radial-gradient(ellipse 750px 520px at 15% 90%, rgba(168, 85, 247, 0.03) 0%, transparent 70%)
              `
            : `
                radial-gradient(ellipse 800px 550px at 10% 10%, rgba(52, 211, 153, 0.07) 0%, transparent 70%),
                radial-gradient(ellipse 750px 500px at 90% 15%, rgba(139, 147, 255, 0.05) 0%, transparent 65%),
                radial-gradient(ellipse 700px 480px at 85% 85%, rgba(20, 184, 166, 0.04) 0%, transparent 65%),
                radial-gradient(ellipse 750px 520px at 15% 90%, rgba(168, 85, 247, 0.035) 0%, transparent 70%)
              `,
        }}
      />

      <Sidebar
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed(!collapsed)}
      />

      <Header
        onMenuToggle={() => setMobileOpen(!mobileOpen)}
        drawerWidth={drawerWidth}
      />

      <Box
        component="main"
        sx={{
          position: 'relative',
          zIndex: 1,
          flexGrow: 1,
          minWidth: 0,
          width: { xs: '100%', md: `calc(100% - ${drawerWidth}px)` },
          maxWidth: { xs: '100%', md: `calc(100% - ${drawerWidth}px)` },
          ml: { md: `${drawerWidth}px` },
          mt: { xs: '64px', sm: '74px', md: '80px' },
          pt: { xs: 1.25, sm: 1.75, md: 2.25 },
          px: { xs: 1.5, sm: 2.25, md: 2.75 },
          pb: { xs: '100px', sm: '80px', md: 3 },
          boxSizing: 'border-box',
          overflowX: 'clip',
          transition: theme.transitions.create(['width', 'margin'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.leavingScreen,
          }),
          minHeight: { xs: 'calc(100dvh - 64px)', sm: 'calc(100dvh - 74px)', md: 'calc(100dvh - 80px)' },
        }}
      >
        {children}
      </Box>

      {/* PWA Mobile Bottom Navigation */}
      <MobileBottomNav />
    </Box>
  );
}
