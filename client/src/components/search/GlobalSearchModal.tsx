'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import {
  Search,
  X,
  Plus,
  LayoutGrid,
  Receipt,
  Users,
  Target,
  Handshake,
  TrendingUp,
  Award,
  UserCheck,
  Settings,
  CornerDownLeft,
  Loader2,
  type LucideIcon,
} from 'lucide-react';
import { expenseApi, groupApi, friendApi } from '@/lib/api';
import { routes } from '@/lib/routes';
import { formatINR, cn } from '@/lib/utils';

type SearchTab = 'all' | 'expenses' | 'groups' | 'friends' | 'actions';

interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'expenses' | 'groups' | 'friends' | 'actions' | 'navigation';
  icon: LucideIcon;
  tone: 'emerald' | 'indigo' | 'amber' | 'default';
  href: string;
  amount?: string;
  badge?: string;
}

const STATIC_ACTIONS: SearchResultItem[] = [
  {
    id: 'act-add-expense',
    title: 'Add New Expense',
    subtitle: 'Create a split expense or log personal spend',
    category: 'actions',
    icon: Plus,
    tone: 'emerald',
    href: routes.expenseNew,
    badge: 'Action',
  },
  {
    id: 'nav-dashboard',
    title: 'Home Dashboard',
    subtitle: 'Balances, monthly spend, and pending settlements',
    category: 'navigation',
    icon: LayoutGrid,
    tone: 'default',
    href: routes.dashboard,
    badge: 'Page',
  },
  {
    id: 'nav-expenses',
    title: 'All Expenses',
    subtitle: 'Filter, sort, and inspect transactions',
    category: 'navigation',
    icon: Receipt,
    tone: 'default',
    href: routes.expenses,
    badge: 'Page',
  },
  {
    id: 'nav-groups',
    title: 'Shared Groups',
    subtitle: 'Trip, roommate, and team ledgers',
    category: 'navigation',
    icon: Users,
    tone: 'indigo',
    href: routes.groups,
    badge: 'Page',
  },
  {
    id: 'nav-budgets',
    title: 'Monthly Budgets',
    subtitle: 'Category spending limits & pace alerts',
    category: 'navigation',
    icon: Target,
    tone: 'emerald',
    href: routes.budgets,
    badge: 'Page',
  },
  {
    id: 'nav-settlements',
    title: 'Settlements & UPI QR',
    subtitle: 'Simplified debt payouts and payment confirmation',
    category: 'navigation',
    icon: Handshake,
    tone: 'emerald',
    href: routes.settlements,
    badge: 'Page',
  },
  {
    id: 'nav-analytics',
    title: 'Financial Analytics',
    subtitle: 'Spending trends and category breakdowns',
    category: 'navigation',
    icon: TrendingUp,
    tone: 'indigo',
    href: routes.analytics,
    badge: 'Page',
  },
  {
    id: 'nav-fairscore',
    title: 'FairScore Index',
    subtitle: 'Timely settlement score and reliability tier',
    category: 'navigation',
    icon: Award,
    tone: 'amber',
    href: routes.fairscore,
    badge: 'Page',
  },
  {
    id: 'nav-friends',
    title: 'Friends & Payees',
    subtitle: 'Direct bilateral balances and invites',
    category: 'navigation',
    icon: UserCheck,
    tone: 'indigo',
    href: routes.friends,
    badge: 'Page',
  },
  {
    id: 'nav-settings',
    title: 'Settings & UPI VPA',
    subtitle: 'Profile, currency, and security preferences',
    category: 'navigation',
    icon: Settings,
    tone: 'default',
    href: routes.settings(),
    badge: 'Page',
  },
];

const TABS: ReadonlyArray<{ id: SearchTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'groups', label: 'Groups' },
  { id: 'friends', label: 'Friends' },
  { id: 'actions', label: 'Actions' },
];

const TONE_BADGES = {
  emerald: 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30',
  indigo: 'bg-[#818CF8]/14 text-[#818CF8] border-[#818CF8]/30',
  amber: 'bg-[#FBBF24]/14 text-[#FBBF24] border-[#FBBF24]/30',
  default: 'bg-white/[0.06] text-[#A1A1AA] border-white/[0.10]',
};

export interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export default function GlobalSearchModal({
  open,
  onClose,
}: GlobalSearchModalProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);

  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SearchResultItem[]>(STATIC_ACTIONS);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    setActiveTab('all');
    const id = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(id);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      setResults(STATIC_ACTIONS);
      setLoading(false);
      return;
    }

    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const matchingActions = STATIC_ACTIONS.filter(
          (a) =>
            a.title.toLowerCase().includes(trimmed) ||
            a.subtitle.toLowerCase().includes(trimmed),
        );

        const [expensesRes, groupsRes, friendsRes] = await Promise.allSettled([
          expenseApi.list({ search: trimmed, limit: 6 }),
          groupApi.list(),
          friendApi.list(),
        ]);

        const items: SearchResultItem[] = [...matchingActions];

        if (expensesRes.status === 'fulfilled') {
          const list = Array.isArray(expensesRes.value?.data?.data)
            ? expensesRes.value.data.data
            : [];
          list.forEach((exp: Record<string, unknown>) => {
            const group = exp.group as { name?: string } | undefined;
            const dateStr = exp.date
              ? new Date(String(exp.date)).toLocaleDateString('en-IN', {
                  day: 'numeric',
                  month: 'short',
                })
              : '';
            items.push({
              id: `exp-${String(exp.id)}`,
              title: String(exp.description ?? 'Expense'),
              subtitle: `${group?.name ? `${group.name} • ` : ''}${dateStr}`,
              category: 'expenses',
              icon: Receipt,
              tone: 'emerald',
              href: `${routes.expenses}?id=${String(exp.id)}`,
              amount: formatINR(Number(exp.amount ?? 0)),
              badge: String(exp.category ?? 'Expense'),
            });
          });
        }

        if (groupsRes.status === 'fulfilled') {
          const list = Array.isArray(groupsRes.value?.data?.data)
            ? groupsRes.value.data.data
            : [];
          list
            .filter(
              (g: Record<string, unknown>) =>
                String(g.name ?? '')
                  .toLowerCase()
                  .includes(trimmed) ||
                String(g.description ?? '')
                  .toLowerCase()
                  .includes(trimmed),
            )
            .slice(0, 5)
            .forEach((g: Record<string, unknown>) => {
              const members = Array.isArray(g.members) ? g.members.length : 1;
              items.push({
                id: `grp-${String(g.id)}`,
                title: String(g.name ?? 'Group'),
                subtitle: `${members} ${members === 1 ? 'member' : 'members'} • ${String(g.category ?? 'Shared')}`,
                category: 'groups',
                icon: Users,
                tone: 'indigo',
                href: routes.groupDetail(String(g.id)),
                badge: 'Group',
              });
            });
        }

        if (friendsRes.status === 'fulfilled') {
          const list = Array.isArray(friendsRes.value?.data?.data)
            ? friendsRes.value.data.data
            : [];
          list
            .filter((f: Record<string, unknown>) => {
              const nested = f.friend as { name?: string; email?: string } | undefined;
              const name = String(nested?.name ?? f.name ?? '');
              const email = String(nested?.email ?? f.email ?? '');
              return (
                name.toLowerCase().includes(trimmed) ||
                email.toLowerCase().includes(trimmed)
              );
            })
            .slice(0, 5)
            .forEach((f: Record<string, unknown>) => {
              const nested = f.friend as { name?: string; email?: string } | undefined;
              const name = String(nested?.name ?? f.name ?? 'Friend');
              const email = String(nested?.email ?? f.email ?? '');
              items.push({
                id: `frnd-${String(f.id)}`,
                title: name,
                subtitle: email || 'Friend connection',
                category: 'friends',
                icon: UserCheck,
                tone: 'indigo',
                href: routes.friends,
                badge: 'Friend',
              });
            });
        }

        setResults(items);
        setSelectedIndex(0);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, open]);

  if (!mounted || !open) return null;

  const filteredResults = results.filter((item) => {
    if (activeTab === 'all') return true;
    if (activeTab === 'actions') {
      return item.category === 'actions' || item.category === 'navigation';
    }
    return item.category === activeTab;
  });

  const handleSelect = (item: SearchResultItem) => {
    onClose();
    router.push(item.href);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filteredResults.length > 0) {
        setSelectedIndex((prev) => (prev + 1) % filteredResults.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filteredResults.length > 0) {
        setSelectedIndex(
          (prev) => (prev - 1 + filteredResults.length) % filteredResults.length,
        );
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filteredResults[selectedIndex];
      if (chosen) handleSelect(chosen);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  const overlayRoot =
    document.getElementById('overlay-root') ?? document.body;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] sm:pt-[12vh] px-3 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[580px] rounded-2xl bg-[#101014] border border-white/[0.14] shadow-[0_28px_64px_-12px_rgba(0,0,0,0.88)] overflow-hidden"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="h-4.5 w-4.5 text-[#71717A] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search expenses, groups, friends..."
            className="flex-1 min-w-0 bg-transparent text-sm text-[#F5F5F7] placeholder:text-[#71717A] focus:outline-none"
          />
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#34D399] shrink-0" />
          ) : query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search query"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#71717A] hover:text-[#F5F5F7] hover:bg-white/[0.06] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-white/[0.12] bg-white/[0.05] px-2 py-0.5 text-[10px] font-mono text-[#A1A1AA] hover:text-[#F5F5F7] cursor-pointer"
            >
              ESC
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-white/[0.07] overflow-x-auto no-scrollbar bg-[#0B0B0E]">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setSelectedIndex(0);
                }}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border',
                  active
                    ? 'bg-[#10B981]/16 border-[#10B981]/40 text-[#34D399] font-semibold'
                    : 'bg-transparent border-white/[0.08] text-[#A1A1AA] hover:text-[#F5F5F7]',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Result List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1">
          {filteredResults.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <Search className="h-8 w-8 mx-auto text-[#52525B] mb-2" />
              <div className="text-sm font-medium text-[#F5F5F7]">
                No matches for &ldquo;{query}&rdquo;
              </div>
              <p className="mt-1 text-xs text-[#71717A]">
                Try an expense description, group name, friend, or action.
              </p>
            </div>
          ) : (
            filteredResults.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item)}
                  className={cn(
                    'w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer border',
                    selected
                      ? 'bg-[#10B981]/12 border-[#10B981]/30'
                      : 'bg-transparent border-transparent hover:bg-white/[0.04]',
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border',
                        TONE_BADGES[item.tone],
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-medium text-[#F5F5F7] truncate">
                        {item.title}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 min-w-0">
                        {item.badge ? (
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-[#A1A1AA] shrink-0">
                            {item.badge}
                          </span>
                        ) : null}
                        <span className="text-[11px] text-[#71717A] truncate">
                          {item.subtitle}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.amount ? (
                      <span className="text-xs font-semibold text-[#F5F5F7] tabular-nums">
                        {item.amount}
                      </span>
                    ) : null}
                    {selected ? (
                      <CornerDownLeft className="h-3.5 w-3.5 text-[#34D399]" />
                    ) : null}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-white/[0.07] bg-[#0B0B0E] text-[11px] text-[#71717A]">
          <div className="hidden sm:flex items-center gap-4">
            <span>↑↓ Navigate</span>
            <span>Enter Open</span>
            <span>ESC Close</span>
          </div>
          <span className="sm:hidden">Tap item to open</span>
          <span className="font-semibold text-[#A1A1AA]">Owino Search</span>
        </div>
      </div>
    </div>,
    overlayRoot,
  );
}
