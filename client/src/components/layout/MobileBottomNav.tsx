'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutGrid, Users, Plus, Wallet, MoreHorizontal } from 'lucide-react';
import { haptic } from '@/components/feedback/haptic';
import AddExpenseSheet from '@/components/expense/AddExpenseSheet';
import MoreSheet from '@/components/layout/MoreSheet';
import { useAuth } from '@/providers/AuthProvider';
import { prefetchRouteData } from '@/providers/QueryProvider';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

export default function MobileBottomNav() {
  const pathname = usePathname();
  const { user, profile } = useAuth();
  const userKey = profile?.id || user?.id || null;
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  // Close mobile Hub/Add sheets cleanly after route transitions complete
  useEffect(() => {
    setMoreSheetOpen(false);
    setAddSheetOpen(false);
  }, [pathname]);

  const isActive = (path: string) => {
    if (path === '/dashboard') return pathname === '/dashboard' || pathname === '/';
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        data-tour="mobile-nav"
        className="mobile-bottom-nav md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--line)] bg-[#12100E]/90 liquid-glass !border-x-0 !border-b-0 !rounded-none pb-[env(safe-area-inset-bottom)] print:hidden"
      >
        {/* Clean warm dark brown-charcoal backdrop under Android 3-button safe-area inset */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[env(safe-area-inset-bottom)] bg-[#12100E]"
        />
        <div className="relative z-10 flex items-center justify-around h-14 px-2 max-w-[460px] mx-auto">
          <Link
            href={routes.dashboard}
            scroll={false}
            onTouchStart={() => prefetchRouteData(routes.dashboard, userKey)}
            onFocus={() => prefetchRouteData(routes.dashboard, userKey)}
            onClick={() => haptic('tick')}
            className={cn(
              'relative flex flex-col items-center justify-center min-w-[56px] h-11 rounded-xl transition-all active:scale-95',
              isActive('/dashboard') ? 'text-[var(--money-credit)]' : 'text-[var(--text-3)]',
            )}
          >
            <LayoutGrid className="h-[19px] w-[19px]" />
            <span className="mt-0.5 text-[10px] font-medium">Home</span>
            {isActive('/dashboard') ? (
              <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-[var(--money-credit)]" />
            ) : null}
          </Link>

          <Link
            href={routes.groups}
            scroll={false}
            onTouchStart={() => prefetchRouteData(routes.groups, userKey)}
            onFocus={() => prefetchRouteData(routes.groups, userKey)}
            onClick={() => haptic('tick')}
            className={cn(
              'relative flex flex-col items-center justify-center min-w-[56px] h-11 rounded-xl transition-all active:scale-95',
              isActive('/groups') ? 'text-[var(--money-credit)]' : 'text-[var(--text-3)]',
            )}
          >
            <Users className="h-[19px] w-[19px]" />
            <span className="mt-0.5 text-[10px] font-medium">Groups</span>
            {isActive('/groups') ? (
              <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-[var(--money-credit)]" />
            ) : null}
          </Link>

          <div className="flex flex-col items-center justify-center min-w-[64px]">
            <button
              type="button"
              onClick={() => {
                haptic('light');
                setAddSheetOpen(true);
              }}
              aria-label="Add expense"
              className="-mt-4 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--brand-primary)] text-[var(--brand-primary-fg)] hover:bg-[var(--brand-primary-hover)] shadow-[0_8px_22px_-4px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(243,247,242,0.22)] border-4 border-[var(--canvas)] active:scale-95 transition-all cursor-pointer"
            >
              <Plus className="h-5 w-5 stroke-[2.75]" />
            </button>
            <span className="text-[10px] font-semibold text-[var(--text-2)]">Add</span>
          </div>

          <Link
            href={routes.spending}
            scroll={false}
            onTouchStart={() => prefetchRouteData(routes.spending, userKey)}
            onFocus={() => prefetchRouteData(routes.spending, userKey)}
            onClick={() => haptic('tick')}
            className={cn(
              'relative flex flex-col items-center justify-center min-w-[56px] h-11 rounded-xl transition-all active:scale-95',
              isActive('/spending') ? 'text-[var(--money-credit)]' : 'text-[var(--text-3)]',
            )}
          >
            <Wallet className="h-[19px] w-[19px]" />
            <span className="mt-0.5 text-[10px] font-medium">Spending</span>
            {isActive('/spending') ? (
              <span className="absolute -bottom-0.5 h-1 w-1 rounded-full bg-[var(--money-credit)]" />
            ) : null}
          </Link>

          <button
            type="button"
            onClick={() => {
              haptic('tick');
              setMoreSheetOpen(true);
            }}
            aria-label="Open navigation hub"
            className="flex flex-col items-center justify-center min-w-[56px] h-11 rounded-xl text-[var(--text-3)] hover:text-[var(--text-1)] active:scale-95 transition-all cursor-pointer"
          >
            <MoreHorizontal className="h-[19px] w-[19px]" />
            <span className="mt-0.5 text-[10px] font-medium">Hub</span>
          </button>
        </div>
      </nav>

      <AddExpenseSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
      />

      <MoreSheet
        open={moreSheetOpen}
        onClose={() => setMoreSheetOpen(false)}
      />
    </>
  );
}
