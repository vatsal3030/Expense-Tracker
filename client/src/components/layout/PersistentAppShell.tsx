'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import BrandLoader from '@/components/common/BrandLoader';
import LiquidBackgroundMesh from '@/components/animation/LiquidBackgroundMesh';
import Sidebar, { COLLAPSED_WIDTH, DRAWER_WIDTH } from './Sidebar';
import Header from './Header';
import OfflineBanner from './OfflineBanner';
import MobileBottomNav from './MobileBottomNav';
import { FeatureErrorBoundary } from '@/components/ui/FeatureErrorBoundary';
import { FirstTimeWelcomeModal } from '@/components/onboarding/FirstTimeWelcomeModal';
import { useSwipeNavigation } from '@/lib/useSwipeNavigation';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

const MOBILE_SWIPE_ROUTES = [routes.dashboard, routes.groups, routes.spending] as const;

const PersistentShellContext = createContext(false);

export function useIsInsidePersistentShell(): boolean {
  return useContext(PersistentShellContext);
}

const APP_SHELL_PREFIXES = [
  '/dashboard',
  '/groups',
  '/spending',
  '/settlements',
  '/friends',
  '/activity',
  '/budgets',
  '/recurring',
  '/reports',
  '/analytics',
  '/expenses',
  '/settings',
  '/notifications',
  '/fairscore',
  '/pulse',
  '/onboarding',
  '/admin',
  '/currency',
  '/design-system',
];

export function isAppShellRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  if (pathname.startsWith('/groups/join/')) return false;
  return APP_SHELL_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Shared persistent application frame rendered in RootLayout for authenticated routes.
 * Keeps Sidebar, Header, and MobileBottomNav mounted across page transitions so only
 * `<main>` updates when navigating between dashboard, groups, spending, settlements, etc.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [transitionsEnabled, setTransitionsEnabled] = useState(false);
  const redirectedRef = useRef(false);
  const { cue: swipeCue } = useSwipeNavigation({
    routes: MOBILE_SWIPE_ROUTES,
    enabled: Boolean(user && !loading),
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem('fairshare_sidebar_collapsed');
      if (saved === 'true') {
        setDesktopCollapsed(true);
      }
    } catch {
      // Storage unavailable
    }
    const raf = requestAnimationFrame(() => setTransitionsEnabled(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    if (!loading && !user && !redirectedRef.current) {
      redirectedRef.current = true;
      const target =
        pathname && pathname !== '/' ? `?redirect=${encodeURIComponent(pathname)}` : '';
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
    <PersistentShellContext.Provider value={true}>
      <div className="min-h-screen bg-[var(--canvas)] text-[var(--text-1)] relative">
        <LiquidBackgroundMesh />

        <Sidebar
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          collapsed={desktopCollapsed}
          onToggleCollapse={handleToggleCollapse}
        />

        <div
          className={cn(
            'min-h-screen flex flex-col md:pl-[var(--sidebar-w)] relative z-10',
            transitionsEnabled && 'transition-[padding] duration-200 ease-out',
          )}
          style={{ '--sidebar-w': `${drawerWidth}px` } as React.CSSProperties}
        >
          <Header
            onMenuToggle={() => setMobileOpen((prev) => !prev)}
            drawerWidth={drawerWidth}
          />
          <OfflineBanner />

          <main className="flex-1 w-full max-w-[1220px] mx-auto px-3.5 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-24 md:pb-10">
            <FeatureErrorBoundary resetKey={pathname}>
              <div key={pathname} className="owino-route-enter">
                {children}
              </div>
            </FeatureErrorBoundary>
          </main>
        </div>

        {/* Mobile swipe directional arrow cue (GPU transform/opacity only, zero layout shift) */}
        {swipeCue.direction ? (
          <div
            aria-hidden="true"
            className={cn(
              'md:hidden fixed top-1/2 z-50 pointer-events-none flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(240,244,236,0.18)] bg-[var(--surface-2)]/90 text-[var(--accent-text)] shadow-lg backdrop-blur-md transition-opacity duration-100',
              swipeCue.direction === 'left' ? 'right-3' : 'left-3',
            )}
            style={{
              opacity: 0.35 + swipeCue.progress * 0.65,
              transform: `translate3d(${swipeCue.direction === 'left' ? (1 - swipeCue.progress) * 14 : (swipeCue.progress - 1) * 14}px, -50%, 0) scale(${0.86 + swipeCue.progress * 0.14})`,
            }}
          >
            {swipeCue.direction === 'left' ? (
              <ChevronRight className="h-5 w-5" />
            ) : (
              <ChevronLeft className="h-5 w-5" />
            )}
          </div>
        ) : null}

        <MobileBottomNav />
        <FirstTimeWelcomeModal />
      </div>
    </PersistentShellContext.Provider>
  );
}

export default function PersistentAppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (!isAppShellRoute(pathname)) {
    return <>{children}</>;
  }
  return <AppFrame>{children}</AppFrame>;
}
