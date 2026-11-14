'use client';

import React, { useState, useEffect } from 'react';
import { Box, useMediaQuery, useTheme } from '@mui/material';
import { useRouter, usePathname } from 'next/navigation';
import Sidebar, { DRAWER_WIDTH, DRAWER_COLLAPSED_WIDTH } from './Sidebar';
import Header from './Header';
import MobileBottomNav from './MobileBottomNav';
import { useAuth } from '@/providers/AuthProvider';
import CategoryCycleLoader from '@/components/common/CategoryCycleLoader';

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

  // While auth session is restoring from Supabase, show the animated category loader
  if (loading) {
    return <CategoryCycleLoader fullPage={true} />;
  }

  // If unauthenticated, keep showing loader while redirect finishes
  if (!user) {
    return <CategoryCycleLoader fullPage={true} message="Authenticating session..." />;
  }

  const drawerWidth = collapsed && !isMobile ? DRAWER_COLLAPSED_WIDTH : DRAWER_WIDTH;

  const isLight = theme.palette.mode === 'light';

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'transparent', position: 'relative', overflowX: 'hidden' }}>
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
          overflowX: 'hidden',
          transition: theme.transitions.create(['width', 'margin'], {
            easing: theme.transitions.easing.sharp,
            duration: theme.transitions.duration.leavingScreen,
          }),
          minHeight: { xs: 'calc(100vh - 64px)', sm: 'calc(100vh - 74px)', md: 'calc(100vh - 80px)' },
        }}
      >
        {children}
      </Box>

      {/* PWA Mobile Bottom Navigation */}
      <MobileBottomNav />
    </Box>
  );
}
