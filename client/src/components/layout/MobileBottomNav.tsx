'use client';

import React, { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard,
  Receipt,
  Plus,
  Users,
  MoreHorizontal,
} from 'lucide-react';
import AddExpenseSheet from '@/components/expense/AddExpenseSheet';
import MoreSheet from '@/components/layout/MoreSheet';
import { haptic } from '@/components/feedback/haptic';
import { routes } from '@/lib/routes';

export default function MobileBottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);

  const navItems = [
    { label: 'Home', icon: LayoutDashboard, path: routes.dashboard },
    { label: 'Groups', icon: Users, path: routes.groups },
    { label: 'Add', isAction: true },
    { label: 'Spending', icon: Receipt, path: routes.expenses },
    { label: 'Hub', icon: MoreHorizontal, isMore: true },
  ];

  const handleTabClick = (item: (typeof navItems)[0]) => {
    haptic('tick');

    if (item.isAction) {
      setAddSheetOpen(true);
      return;
    }

    if (item.isMore) {
      setMoreSheetOpen(true);
      return;
    }

    if (item.path && pathname === item.path) {
      // Tap active tab again = scroll to top smoothly
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const isActive = (path?: string) => {
    if (!path || !pathname) return false;
    return pathname === path || (path !== '/dashboard' && pathname.startsWith(path));
  };

  return (
    <>
      <nav
        aria-label="Mobile Navigation"
        className="mobile-bottom-nav fixed bottom-0 left-0 right-0 z-[var(--z-sticky)] md:hidden px-3 pb-[calc(env(safe-area-inset-bottom,0px)+6px)]"
      >
        <div className="h-16 mx-auto max-w-md rounded-[28px] bg-[#0C0C0D]/95 backdrop-blur-2xl border border-white/10 shadow-[0_20px_50px_-8px_rgba(0,0,0,0.9),inset_0_1px_1px_0_rgba(255,255,255,0.12)] flex items-center justify-around px-1.5 relative">
          {navItems.map((item, index) => {
            if (item.isAction) {
              return (
                <div key={index} className="relative -top-4.5 flex flex-col items-center">
                  <button
                    type="button"
                    onClick={() => handleTabClick(item)}
                    className="w-13 h-13 rounded-full bg-white text-[#0A0A0A] flex items-center justify-center shadow-[0_4px_20px_rgba(255,255,255,0.25)] border-2 border-[#050505] active:scale-92 transition-transform cursor-pointer"
                    aria-label="Add expense"
                  >
                    <Plus className="w-6 h-6 stroke-[2.75]" />
                  </button>
                  <span className="text-[10px] font-semibold text-[#8A8A93] mt-1 select-none">
                    Add
                  </span>
                </div>
              );
            }

            const active = item.path ? isActive(item.path) : false;
            const Icon = item.icon!;

            if (item.isMore) {
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => handleTabClick(item)}
                  className="flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all cursor-pointer active:scale-95 text-[#8A8A93] hover:text-[#F5F5F5]"
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium mt-0.5 select-none">
                    {item.label}
                  </span>
                </button>
              );
            }

            return (
              <Link
                key={item.label}
                href={item.path!}
                prefetch={true}
                onClick={() => handleTabClick(item)}
                className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all active:scale-95 ${
                  active
                    ? 'text-white font-semibold'
                    : 'text-[#8A8A93] hover:text-[#F5F5F5] font-medium'
                }`}
              >
                <div
                  className={`p-1 rounded-lg transition-all ${
                    active ? 'text-white' : 'text-[#8A8A93]'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] tracking-tight mt-0.5 select-none">
                  {item.label}
                </span>
                {active && <span className="w-1 h-1 rounded-full bg-white mt-0.5" />}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Add Expense Keypad Sheet */}
      <AddExpenseSheet
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
      />

      {/* More Sheet */}
      <MoreSheet
        open={moreSheetOpen}
        onClose={() => setMoreSheetOpen(false)}
      />
    </>
  );
}
