'use client';

import React, { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';
import BrandLoader from '@/components/common/BrandLoader';
import LiquidBackgroundMesh from '@/components/animation/LiquidBackgroundMesh';
import Sidebar, { COLLAPSED_WIDTH, DRAWER_WIDTH } from './Sidebar';
import Header from './Header';
import MobileBottomNav from './MobileBottomNav';
import { FeatureErrorBoundary } from '@/components/ui/FeatureErrorBoundary';
import { FirstTimeWelcomeModal } from '@/components/onboarding/FirstTimeWelcomeModal';
import { routes } from '@/lib/routes';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const redirectedRef = useRef(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('fairshare_sidebar_collapsed');
      if (saved === 'true') {
        setDesktopCollapsed(true);
      }
    } catch {
      // Storage unavailable
    }
  }, []);

  useEffect(() => {
    if (!loading && !user && !redirectedRef.current) {
      redirectedRef.current = true;
      const target = pathname && pathname !== '/' ? `?redirect=${encodeURIComponent(pathname)}` : '';
      router.replace(`${routes.auth.login}${target}`);
    }
    if (user) {
      redirectedRef.current = false;
    }
  }, [loading, user, pathname, router]);

  const handleToggleCollapse = () => {
    setDesktopCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('fairshare_sidebar_collapsed', String(next));
      } catch {
        // Storage unavailable
      }
      return next;
    });
  };

  if (loading || !user) {
    return (
      <BrandLoader
        phase="session"
        statusText={loading ? 'Syncing your ledger...' : 'Redirecting to sign in...'}
      />
    );
  }

  const drawerWidth = desktopCollapsed ? COLLAPSED_WIDTH : DRAWER_WIDTH;

  return (
    <div className="min-h-screen bg-[#060608] text-[#F5F5F7] relative">
      <LiquidBackgroundMesh />

      <Sidebar
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        collapsed={desktopCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />

      <div
        className="min-h-screen flex flex-col transition-[padding] duration-200 ease-out md:pl-[var(--sidebar-w)] relative z-10"
        style={{ '--sidebar-w': `${drawerWidth}px` } as React.CSSProperties}
      >
        <Header
          onMenuToggle={() => setMobileOpen((prev) => !prev)}
          drawerWidth={drawerWidth}
        />

        <main className="flex-1 w-full max-w-[1220px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 md:pb-10">
          <FeatureErrorBoundary resetKey={pathname}>
            {children}
          </FeatureErrorBoundary>
        </main>
      </div>

      <MobileBottomNav />
      <FirstTimeWelcomeModal />
    </div>
  );
}
