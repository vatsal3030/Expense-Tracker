'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutGrid,
  Users,
  Wallet,
  Handshake,
  UserCheck,
  Activity,
  Target,
  Repeat,
  BarChart3,
  TrendingUp,
  Shield,
  Sparkles,
  Settings,
  Plus,
  ChevronLeft,
  ChevronRight,
  X,
  type LucideIcon,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import { useAuth } from '@/providers/AuthProvider';
import { useOnboarding } from '@/providers/OnboardingProvider';
import { prefetchRouteData } from '@/providers/QueryProvider';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

export const DRAWER_WIDTH = 228;
export const COLLAPSED_WIDTH = 72;

export interface SidebarProps {
  open: boolean;
  onClose: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

interface NavItem {
  label: string;
  icon: LucideIcon;
  path: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: 'MAIN MENU',
    items: [
      { label: 'Home', icon: LayoutGrid, path: routes.dashboard },
      { label: 'Groups', icon: Users, path: routes.groups },
      { label: 'Spending', icon: Wallet, path: routes.spending },
      { label: 'Settlements', icon: Handshake, path: routes.settlements },
    ],
  },
  {
    title: 'PEOPLE & ACTIVITY',
    items: [
      { label: 'Friends', icon: UserCheck, path: routes.friends },
      { label: 'Activity', icon: Activity, path: routes.activity },
    ],
  },
  {
    title: 'PLANNING & TOOLS',
    items: [
      { label: 'Budgets', icon: Target, path: routes.budgets },
      { label: 'Recurring', icon: Repeat, path: routes.recurring },
      { label: 'Reports', icon: BarChart3, path: routes.reports },
      { label: 'Analytics', icon: TrendingUp, path: routes.analytics },
    ],
  },
];

const BOTTOM_NAV_ITEMS: NavItem[] = [
  { label: 'Admin Portal', icon: Shield, path: '/admin' },
  { label: 'Settings', icon: Settings, path: routes.settings() },
];

export default function Sidebar({
  open: _open,
  onClose,
  collapsed = false,
  onToggleCollapse,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile } = useAuth();
  const { isTourActive, startTour } = useOnboarding();
  const userKey = profile?.id || user?.id || null;
  const [hideSetupWizard, setHideSetupWizard] = useState(false);

  useEffect(() => {
    const syncPrefs = () => {
      try {
        setHideSetupWizard(
          localStorage.getItem('owino_hide_setup_wizard_nav') === 'true',
        );
      } catch {
        // Storage unavailable
      }
    };
    syncPrefs();
    window.addEventListener('owino:sidebar-prefs-changed', syncPrefs);
    window.addEventListener('storage', syncPrefs);
    return () => {
      window.removeEventListener('owino:sidebar-prefs-changed', syncPrefs);
      window.removeEventListener('storage', syncPrefs);
    };
  }, []);

  const handleDismissSetupWizard = (e: React.MouseEvent) => {
    e.stopPropagation();
    setHideSetupWizard(true);
    try {
      localStorage.setItem('owino_hide_setup_wizard_nav', 'true');
    } catch {
      // Storage unavailable
    }
  };

  const isActive = (path: string) => {
    const clean = path.split('?')[0];
    if (clean === '/dashboard') {
      return pathname === '/dashboard' || pathname === '/';
    }
    return pathname === clean || pathname.startsWith(`${clean}/`);
  };

  return (
    <aside
      aria-label="Primary navigation"
      data-tour="sidebar-nav"
      style={{ width: collapsed ? COLLAPSED_WIDTH : DRAWER_WIDTH }}
      className={cn(
        'hidden md:flex flex-col fixed inset-y-0 left-0 z-40',
        'liquid-glass !border-y-0 !border-l-0 !rounded-none border-r border-[var(--line)] transition-[width] duration-200 ease-out select-none print:hidden',
      )}
    >
      {/* Top Brand Header & Collapse Toggle */}
      <div
        className={cn(
          'h-16 flex items-center shrink-0 border-b border-[var(--line-subtle)] px-3',
          collapsed ? 'justify-center gap-1' : 'justify-between px-4',
        )}
      >
        <BrandLogo
          size={collapsed ? 'sm' : 'md'}
          showText={!collapsed}
          asLink={true}
          href={routes.dashboard}
        />
        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface-2)]/80 text-[var(--text-3)] hover:text-[var(--text-1)] hover:bg-[var(--surface-3)] transition-colors cursor-pointer"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        ) : null}
      </div>

      {/* Primary Quick Action */}
      <div className={cn('px-3 pt-3', collapsed && 'px-2.5')}>
        <Link
          href={routes.expenseNew}
          onClick={onClose}
          title={collapsed ? 'Add Expense' : undefined}
          className={cn(
            'flex items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-150 border border-[rgba(243,247,242,0.16)]',
            'bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] hover:bg-[var(--brand-primary-hover)] shadow-[0_6px_18px_-6px_rgba(0,0,0,0.48),inset_0_1px_0_rgba(243,247,242,0.18)]',
            collapsed ? 'h-10 w-10 mx-auto' : 'h-10 w-full px-3.5 text-[13px]',
          )}
        >
          <Plus className="h-4 w-4 stroke-[2.5] shrink-0" />
          {!collapsed ? <span>Add Expense</span> : null}
        </Link>
      </div>

      {/* Navigation Sections */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.title}>
            {!collapsed ? (
              <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.09em] text-[var(--text-3)]">
                {section.title}
              </div>
            ) : (
              <div className="mx-3 my-1.5 h-px bg-[var(--line-subtle)]" />
            )}
            <ul className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <li key={item.path}>
                    <Link
                      href={item.path}
                      scroll={false}
                      prefetch={true}
                      onMouseEnter={() => {
                        try {
                          router.prefetch(item.path);
                          prefetchRouteData(item.path, userKey);
                        } catch {
                          // Prefetch fallback ignored cleanly
                        }
                      }}
                      onFocus={() => prefetchRouteData(item.path, userKey)}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13.5px] transition-all duration-150 border',
                        collapsed && 'justify-center px-0 h-10 w-10 mx-auto',
                        active
                          ? 'bg-[var(--surface-2)] border-[var(--line-subtle)] border-l-2 border-l-[var(--accent-text)] text-[var(--accent-text)] font-semibold'
                          : 'border-transparent text-[var(--text-2)] font-medium hover:text-[var(--text-1)] hover:bg-white/[0.045]',
                      )}
                    >
                      <Icon
                        className={cn(
                          'h-[18px] w-[18px] shrink-0',
                          active ? 'text-[var(--accent-text)]' : 'text-[var(--text-3)]',
                        )}
                      />
                      {!collapsed ? (
                        <span className="truncate">{item.label}</span>
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom Utility Links */}
      <div className="p-2.5 border-t border-[var(--line-subtle)] space-y-0.5">
        {!hideSetupWizard ? (
          <div
            className={cn(
              'group relative flex items-center rounded-lg border transition-all duration-150',
              collapsed ? 'justify-center h-10 w-10 mx-auto' : 'w-full',
              isTourActive
                ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)]'
                : 'border-transparent text-[var(--text-2)] hover:text-[var(--text-1)] hover:bg-white/[0.045]',
            )}
          >
            <button
              type="button"
              onClick={() => {
                startTour(0, false);
                onClose?.();
              }}
              title={collapsed ? 'Setup Wizard' : undefined}
              className={cn(
                'flex items-center gap-3 text-[13px] cursor-pointer text-left min-w-0',
                collapsed ? 'justify-center h-10 w-10' : 'flex-1 px-2.5 py-2 pr-8',
                isTourActive ? 'font-semibold' : 'font-medium',
              )}
            >
              <Sparkles
                className={cn(
                  'h-[17px] w-[17px] shrink-0',
                  isTourActive ? 'text-[var(--accent-text)]' : 'text-[var(--text-3)]',
                )}
              />
              {!collapsed ? <span className="truncate">Setup Wizard</span> : null}
            </button>
            {!collapsed ? (
              <button
                type="button"
                onClick={handleDismissSetupWizard}
                aria-label="Dismiss Setup Wizard from sidebar"
                title="Dismiss"
                className="absolute right-1.5 h-6 w-6 rounded-md flex items-center justify-center text-[var(--text-3)] hover:text-[var(--text-1)] hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
        ) : null}

        {BOTTOM_NAV_ITEMS.filter(
          (item) => item.path !== '/admin' || Boolean(profile?.isAdmin),
        ).map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          return (
            <Link
              key={item.path}
              href={item.path}
              scroll={false}
              prefetch={true}
              onMouseEnter={() => {
                try {
                  router.prefetch(item.path);
                  prefetchRouteData(item.path, userKey);
                } catch {}
              }}
              title={collapsed ? item.label : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13px] transition-all duration-150 border',
                collapsed && 'justify-center px-0 h-10 w-10 mx-auto',
                active
                  ? 'bg-[var(--accent-soft)] border-[var(--accent-border)] text-[var(--accent-text)] font-semibold'
                  : 'border-transparent text-[var(--text-2)] font-medium hover:text-[var(--text-1)] hover:bg-white/[0.045]',
              )}
            >
              <Icon
                className={cn(
                  'h-[17px] w-[17px] shrink-0',
                  active ? 'text-[var(--accent-text)]' : 'text-[var(--text-3)]',
                )}
              />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}
      </div>
    </aside>
  );
}
