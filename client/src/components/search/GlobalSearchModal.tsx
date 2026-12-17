'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  ScanLine,
  UtensilsCrossed,
  Repeat,
  FileText,
  Wallet,
  Activity,
  Bell,
  ArrowLeftRight,
  Compass,
  Clock,
  type LucideIcon,
} from 'lucide-react';
import UserAvatar from '@/components/common/UserAvatar';
import { useAuth } from '@/providers/AuthProvider';
import { expenseApi, groupApi, friendApi, settlementApi } from '@/lib/api';
import { routes } from '@/lib/routes';
import { formatINR, cn } from '@/lib/utils';

type SearchTab = 'all' | 'expenses' | 'groups' | 'friends' | 'settlements' | 'actions';

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'gi'));
  return (
    <>
      {parts.map((part, i) =>
        part.toLowerCase() === q.toLowerCase() ? (
          <mark
            key={i}
            className="bg-[#10B981]/25 text-[#34D399] rounded-[3px] px-0.5 font-semibold"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={i}>{part}</React.Fragment>
        ),
      )}
    </>
  );
}

interface SearchResultItem {
  id: string;
  title: string;
  subtitle: string;
  category: 'expenses' | 'groups' | 'friends' | 'settlements' | 'actions' | 'navigation';
  icon: LucideIcon;
  tone: 'emerald' | 'indigo' | 'amber' | 'rose' | 'default';
  href: string;
  amount?: string;
  badge?: string;
  avatarName?: string;
  avatarUrl?: string | null;
}

const MAX_RECENT_SEARCHES = 6;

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
    id: 'act-scan-receipt',
    title: 'Scan Receipt',
    subtitle: 'Extract merchant, tax, and items from a photo',
    category: 'actions',
    icon: ScanLine,
    tone: 'emerald',
    href: `${routes.expenseNew}?scan=1`,
    badge: 'Action',
  },
  {
    id: 'act-split-bill',
    title: 'Split Bill',
    subtitle: 'Itemized bill splitting with tax and tip',
    category: 'actions',
    icon: UtensilsCrossed,
    tone: 'emerald',
    href: routes.splitBill,
    badge: 'Action',
  },
  {
    id: 'nav-dashboard',
    title: 'Dashboard',
    subtitle: 'Balances, monthly spend, and pending settlements',
    category: 'navigation',
    icon: LayoutGrid,
    tone: 'default',
    href: routes.dashboard,
    badge: 'Page',
  },
  {
    id: 'nav-groups',
    title: 'Groups',
    subtitle: 'Trip, roommate, and team ledgers',
    category: 'navigation',
    icon: Users,
    tone: 'indigo',
    href: routes.groups,
    badge: 'Page',
  },
  {
    id: 'nav-spending',
    title: 'Spending',
    subtitle: 'Personal spend insights and leak audit',
    category: 'navigation',
    icon: Wallet,
    tone: 'emerald',
    href: routes.spending,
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
    id: 'nav-settlements',
    title: 'Settlements',
    subtitle: 'Simplified debt payouts, UPI QR, and confirmations',
    category: 'navigation',
    icon: Handshake,
    tone: 'emerald',
    href: routes.settlements,
    badge: 'Page',
  },
  {
    id: 'nav-budgets',
    title: 'Budgets',
    subtitle: 'Category spending limits & pace alerts',
    category: 'navigation',
    icon: Target,
    tone: 'emerald',
    href: routes.budgets,
    badge: 'Page',
  },
  {
    id: 'nav-recurring',
    title: 'Recurring',
    subtitle: 'Automated rent, subscriptions, and regular bills',
    category: 'navigation',
    icon: Repeat,
    tone: 'amber',
    href: routes.recurring,
    badge: 'Page',
  },
  {
    id: 'nav-reports',
    title: 'Reports',
    subtitle: 'Itemized statements and PDF/CSV/JSON exports',
    category: 'navigation',
    icon: FileText,
    tone: 'default',
    href: routes.reports,
    badge: 'Page',
  },
  {
    id: 'nav-analytics',
    title: 'Analytics',
    subtitle: 'Spending trends, cashflow, and category breakdowns',
    category: 'navigation',
    icon: TrendingUp,
    tone: 'indigo',
    href: routes.analytics,
    badge: 'Page',
  },
  {
    id: 'nav-fairscore',
    title: 'FairScore',
    subtitle: 'Timely settlement score, streaks, and leaderboard',
    category: 'navigation',
    icon: Award,
    tone: 'amber',
    href: routes.fairscore,
    badge: 'Page',
  },
  {
    id: 'nav-pulse',
    title: 'Pulse',
    subtitle: 'Daily safe-to-spend allowance and check-in',
    category: 'navigation',
    icon: Activity,
    tone: 'emerald',
    href: routes.pulse,
    badge: 'Page',
  },
  {
    id: 'nav-currency',
    title: 'Currency',
    subtitle: 'Live exchange rates and multi-currency converter',
    category: 'navigation',
    icon: ArrowLeftRight,
    tone: 'indigo',
    href: routes.currency,
    badge: 'Page',
  },
  {
    id: 'nav-friends',
    title: 'Friends',
    subtitle: 'Direct bilateral balances and invites',
    category: 'navigation',
    icon: UserCheck,
    tone: 'indigo',
    href: routes.friends,
    badge: 'Page',
  },
  {
    id: 'nav-notifications',
    title: 'Notifications',
    subtitle: 'Alerts, join requests, and settlement updates',
    category: 'navigation',
    icon: Bell,
    tone: 'default',
    href: routes.notifications,
    badge: 'Page',
  },
  {
    id: 'nav-settings',
    title: 'Settings',
    subtitle: 'Profile, UPI VPA, currency, and security',
    category: 'navigation',
    icon: Settings,
    tone: 'default',
    href: routes.settings(),
    badge: 'Page',
  },
  {
    id: 'nav-onboarding',
    title: 'Setup Wizard',
    subtitle: 'Personalize budget targets, split defaults, and UPI',
    category: 'navigation',
    icon: Compass,
    tone: 'amber',
    href: routes.onboarding,
    badge: 'Setup',
  },
];

const TABS: ReadonlyArray<{ id: SearchTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'groups', label: 'Groups' },
  { id: 'friends', label: 'Friends' },
  { id: 'settlements', label: 'Settlements' },
  { id: 'actions', label: 'Actions' },
];

const TONE_BADGES = {
  emerald: 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30',
  indigo: 'bg-[#60A5FA]/14 text-[#60A5FA] border-[#60A5FA]/30',
  amber: 'bg-[#FBBF24]/14 text-[#FBBF24] border-[#FBBF24]/30',
  rose: 'bg-[#F87171]/14 text-[#F87171] border-[#F87171]/30',
  default: 'bg-[#2D3437] text-[#A1A9AD] border-[#394145]',
};

function getRecentStorageKey(uid: string | null): string | null {
  return uid ? `owino_recent_searches_${uid}` : null;
}

function readRecentSearches(uid: string | null): string[] {
  const key = getRecentStorageKey(uid);
  if (typeof window === 'undefined' || !key) return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0).slice(0, MAX_RECENT_SEARCHES)
      : [];
  } catch {
    return [];
  }
}

function writeRecentSearches(uid: string | null, items: string[]): void {
  const key = getRecentStorageKey(uid);
  if (typeof window === 'undefined' || !key) return;
  try {
    localStorage.setItem(key, JSON.stringify(items.slice(0, MAX_RECENT_SEARCHES)));
  } catch {}
}

export interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export default function GlobalSearchModal({
  open,
  onClose,
}: GlobalSearchModalProps) {
  const router = useRouter();
  const { user, profile } = useAuth();
  const uid = profile?.id ?? user?.id ?? null;

  const inputRef = useRef<HTMLInputElement>(null);
  const requestIdRef = useRef(0);
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState<SearchTab>('all');
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<SearchResultItem[]>(STATIC_ACTIONS);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    requestIdRef.current += 1;
    setQuery('');
    setSelectedIndex(0);
    setActiveTab('all');
    setSearchError(null);
    setLoading(false);
    setResults(STATIC_ACTIONS);
    setRecentSearches(readRecentSearches(uid));
    const id = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(id);
  }, [open, uid]);

  useEffect(() => {
    if (!open) return;
    const rawTrimmed = query.trim();
    const trimmed = rawTrimmed.toLowerCase();
    if (!trimmed) {
      requestIdRef.current += 1;
      setResults(STATIC_ACTIONS);
      setSearchError(null);
      setLoading(false);
      return;
    }

    const reqId = ++requestIdRef.current;
    setLoading(true);
    setSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const matchingActions = STATIC_ACTIONS.filter(
          (a) =>
            a.title.toLowerCase().includes(trimmed) ||
            a.subtitle.toLowerCase().includes(trimmed),
        );

        const [expensesRes, groupsRes, friendsRes, settlementsRes] = await Promise.allSettled([
          expenseApi.list({ search: rawTrimmed, limit: 8 }),
          groupApi.list(),
          friendApi.list(),
          settlementApi.list(),
        ]);

        // Stale-request guard: ignore responses superseded by newer keystrokes
        if (requestIdRef.current !== reqId) return;

        const items: SearchResultItem[] = [...matchingActions];
        const allFailed =
          expensesRes.status === 'rejected' &&
          groupsRes.status === 'rejected' &&
          friendsRes.status === 'rejected' &&
          settlementsRes.status === 'rejected';

        if (allFailed) {
          setSearchError('Could not reach search right now. Showing quick navigation.');
        }

        if (expensesRes.status === 'fulfilled') {
          const rawData = expensesRes.value?.data?.data;
          const list = Array.isArray(rawData)
            ? rawData
            : Array.isArray(rawData?.items)
              ? rawData.items
              : [];
          list.forEach((exp: Record<string, unknown>) => {
            if (!exp?.id) return;
            const group = exp.group as { name?: string } | undefined;
            const merchant = typeof exp.merchant === 'string' && exp.merchant.trim() ? exp.merchant.trim() : '';
            const dateObj = exp.date ? new Date(String(exp.date)) : null;
            const dateStr =
              dateObj && !Number.isNaN(dateObj.getTime())
                ? dateObj.toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'short',
                  })
                : '';
            const subtitleParts = [merchant, group?.name, dateStr].filter(Boolean);
            items.push({
              id: `exp-${String(exp.id)}`,
              title: String(exp.description ?? 'Untitled Expense'),
              subtitle: subtitleParts.join(' · ') || 'Expense record',
              category: 'expenses',
              icon: Receipt,
              tone: 'emerald',
              href: routes.expenseDetail(String(exp.id)),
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
            .filter((g: Record<string, unknown>) => {
              const nameMatch = String(g.name ?? '').toLowerCase().includes(trimmed);
              const descMatch = String(g.description ?? '').toLowerCase().includes(trimmed);
              const memberMatch =
                Array.isArray(g.members) &&
                g.members.some((m: { user?: { name?: string } }) =>
                  String(m?.user?.name ?? '').toLowerCase().includes(trimmed),
                );
              return nameMatch || descMatch || memberMatch;
            })
            .slice(0, 6)
            .forEach((g: Record<string, unknown>) => {
              if (!g?.id) return;
              const membersArr = Array.isArray(g.members) ? (g.members as Array<{ user?: { name?: string } }>) : [];
              const membersCount = membersArr.length || 1;
              const matchedMember = membersArr.find((m) =>
                String(m?.user?.name ?? '').toLowerCase().includes(trimmed),
              )?.user?.name;
              items.push({
                id: `grp-${String(g.id)}`,
                title: String(g.name ?? 'Group'),
                subtitle: matchedMember
                  ? `${membersCount} members · includes ${matchedMember}`
                  : `${membersCount} ${membersCount === 1 ? 'member' : 'members'} · ${String(g.type ?? g.category ?? 'Shared')}`,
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
              const nested = f.friend as
                | { name?: string; email?: string; username?: string }
                | undefined;
              const name = String(nested?.name ?? f.name ?? '');
              const email = String(nested?.email ?? f.email ?? '');
              const username = String(nested?.username ?? f.username ?? '');
              return (
                name.toLowerCase().includes(trimmed) ||
                email.toLowerCase().includes(trimmed) ||
                username.toLowerCase().includes(trimmed)
              );
            })
            .slice(0, 6)
            .forEach((f: Record<string, unknown>) => {
              const nested = f.friend as
                | { id?: string; name?: string; email?: string; avatarUrl?: string | null }
                | undefined;
              const name = String(nested?.name ?? f.name ?? 'Friend').trim() || 'Friend';
              const email = String(nested?.email ?? f.email ?? '');
              const avatarUrl = (nested?.avatarUrl ?? f.avatarUrl ?? null) as string | null;
              items.push({
                id: `frnd-${String(f.id ?? nested?.id ?? name)}`,
                title: name,
                subtitle: email || 'Friend connection',
                category: 'friends',
                icon: UserCheck,
                tone: 'indigo',
                href: routes.friends,
                badge: 'Friend',
                avatarName: name,
                avatarUrl,
              });
            });
        }

        if (settlementsRes.status === 'fulfilled') {
          const rawS = settlementsRes.value?.data?.data;
          const list = Array.isArray(rawS) ? rawS : Array.isArray(rawS?.settlements) ? rawS.settlements : [];
          list
            .filter((s: Record<string, unknown>) => {
              const payerName = String((s.payer as { name?: string } | undefined)?.name ?? '').toLowerCase();
              const payeeName = String((s.payee as { name?: string } | undefined)?.name ?? '').toLowerCase();
              const grpName = String((s.group as { name?: string } | undefined)?.name ?? '').toLowerCase();
              const notes = String(s.notes ?? '').toLowerCase();
              const status = String(s.status ?? '').toLowerCase();
              const amt = String(s.amount ?? '');
              return (
                payerName.includes(trimmed) ||
                payeeName.includes(trimmed) ||
                grpName.includes(trimmed) ||
                notes.includes(trimmed) ||
                status.includes(trimmed) ||
                amt.includes(trimmed)
              );
            })
            .slice(0, 6)
            .forEach((s: Record<string, unknown>) => {
              if (!s?.id) return;
              const payerName = String((s.payer as { name?: string } | undefined)?.name ?? 'Sender');
              const payeeName = String((s.payee as { name?: string } | undefined)?.name ?? 'Receiver');
              const grpName = String((s.group as { name?: string } | undefined)?.name ?? 'Direct settle');
              const status = String(s.status ?? 'PENDING').toUpperCase();
              const tab = status === 'PENDING' ? 'incoming' : 'history';
              items.push({
                id: `stl-${String(s.id)}`,
                title: `${payerName} -> ${payeeName}`,
                subtitle: `${grpName}${s.notes ? ` · ${String(s.notes)}` : ''}`,
                category: 'settlements',
                icon: Handshake,
                tone: status === 'CONFIRMED' ? 'emerald' : status === 'REJECTED' ? 'rose' : 'amber',
                href: `${routes.settlements}?tab=${tab}&highlight=${encodeURIComponent(String(s.id))}`,
                amount: formatINR(Number(s.amount ?? 0)),
                badge: status,
              });
            });
        }

        setResults(items);
        setSelectedIndex(0);
      } catch {
        if (requestIdRef.current !== reqId) return;
        setSearchError('Search encountered an error. Please try again.');
        setResults([]);
      } finally {
        if (requestIdRef.current === reqId) {
          setLoading(false);
        }
      }
    }, 180);

    return () => clearTimeout(timer);
  }, [query, open]);

  const filteredResults = useMemo(
    () =>
      results.filter((item) => {
        if (activeTab === 'all') return true;
        if (activeTab === 'actions') {
          return item.category === 'actions' || item.category === 'navigation';
        }
        return item.category === activeTab;
      }),
    [results, activeTab],
  );

  useEffect(() => {
    setSelectedIndex((prev) =>
      filteredResults.length === 0 ? 0 : Math.min(prev, filteredResults.length - 1),
    );
  }, [filteredResults.length]);

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({ block: 'nearest' });
  }, [selectedIndex]);

  const saveRecentQuery = useCallback(
    (term: string) => {
      const cleaned = term.trim();
      if (!cleaned || !uid) return;
      setRecentSearches((prev) => {
        const next = [cleaned, ...prev.filter((item) => item.toLowerCase() !== cleaned.toLowerCase())].slice(
          0,
          MAX_RECENT_SEARCHES,
        );
        writeRecentSearches(uid, next);
        return next;
      });
    },
    [uid],
  );

  const removeRecentQuery = useCallback(
    (term: string) => {
      setRecentSearches((prev) => {
        const next = prev.filter((item) => item !== term);
        writeRecentSearches(uid, next);
        return next;
      });
    },
    [uid],
  );

  const clearRecentQueries = useCallback(() => {
    setRecentSearches([]);
    writeRecentSearches(uid, []);
  }, [uid]);

  if (!mounted || !open) return null;

  const handleSelect = (item: SearchResultItem) => {
    if (query.trim()) {
      saveRecentQuery(query);
    }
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
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] sm:pt-[12vh] px-3 bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[600px] rounded-xl bg-[#252B2E] border border-white/[0.14] shadow-[0_28px_64px_-12px_rgba(0,0,0,0.88)] overflow-hidden"
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#394145]/80">
          <Search className="h-4.5 w-4.5 text-[#778187] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search expenses, merchants, groups, friends, or settlements..."
            className="flex-1 min-w-0 min-h-[36px] bg-transparent text-base sm:text-sm text-[#F3F4F6] placeholder:text-[#778187] focus:outline-none"
          />
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin text-[#34D399] shrink-0" />
          ) : query ? (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search query"
              className="flex h-11 w-11 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-[#778187] hover:text-[#F3F4F6] hover:bg-white/[0.06] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[36px] sm:min-h-0 rounded-md border border-[#394145] bg-[#2D3437] px-2.5 py-1 text-[10px] font-mono text-[#A1A9AD] hover:text-[#F3F4F6] cursor-pointer"
            >
              ESC
            </button>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 px-4 py-2 border-b border-[#394145] overflow-x-auto no-scrollbar bg-[#202427]">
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
                  'min-h-[36px] sm:min-h-0 rounded-full px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border',
                  active
                    ? 'bg-[#10B981]/16 border-[#10B981]/40 text-[#34D399] font-semibold'
                    : 'bg-transparent border-[#394145]/80 text-[#A1A9AD] hover:text-[#F3F4F6]',
                )}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Recent Searches (when query empty) */}
        {!query.trim() && recentSearches.length > 0 ? (
          <div className="px-4 py-2.5 border-b border-[#394145] bg-[#202427]/60 space-y-2">
            <div className="flex items-center justify-between text-[11px] font-medium text-[#778187]">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3 w-3" />
                Recent searches
              </span>
              <button
                type="button"
                onClick={clearRecentQueries}
                className="text-[#A1A9AD] hover:text-[#F3F4F6] cursor-pointer"
              >
                Clear
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {recentSearches.map((term) => (
                <div
                  key={term}
                  className="inline-flex items-center rounded-lg border border-[#394145] bg-[#2D3437] text-xs text-[#F3F4F6]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      inputRef.current?.focus();
                    }}
                    className="min-h-[36px] sm:min-h-0 px-2.5 py-1 hover:text-[#34D399] transition-colors cursor-pointer"
                  >
                    {term}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove recent search ${term}`}
                    onClick={() => removeRecentQuery(term)}
                    className="min-h-[36px] sm:min-h-0 pr-2 pl-0.5 py-1 text-[#778187] hover:text-[#F87171] cursor-pointer"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {searchError ? (
          <div className="px-4 py-2 text-xs text-[#FBBF24] bg-[#FBBF24]/10 border-b border-[#FBBF24]/25">
            {searchError}
          </div>
        ) : null}

        {/* Result List */}
        <div className="max-h-[55vh] sm:max-h-80 overflow-y-auto p-2 space-y-1">
          {filteredResults.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <Search className="h-8 w-8 mx-auto text-[#52525B] mb-2" />
              <div className="text-sm font-medium text-[#F3F4F6]">
                {loading
                  ? 'Searching...'
                  : query.trim()
                    ? `No matches for "${query.trim()}"`
                    : 'No items in this category'}
              </div>
              <p className="mt-1 text-xs text-[#778187]">
                Try an expense description, group name, friend, or page shortcut.
              </p>
            </div>
          ) : (
            filteredResults.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === selectedIndex;
              return (
                <button
                  key={item.id}
                  ref={selected ? activeItemRef : null}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => handleSelect(item)}
                  className={cn(
                    'w-full min-h-[48px] sm:min-h-[44px] flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer border',
                    selected
                      ? 'bg-[#10B981]/12 border-[#10B981]/30'
                      : 'bg-transparent border-transparent hover:bg-white/[0.04]',
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    {item.category === 'friends' ? (
                      <UserAvatar
                        name={item.avatarName || item.title}
                        avatarUrl={item.avatarUrl}
                        size="sm"
                        tone="default"
                      />
                    ) : (
                      <div
                        className={cn(
                          'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border',
                          TONE_BADGES[item.tone],
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-medium text-[#F3F4F6] truncate">
                        <HighlightMatch text={item.title} query={query} />
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 min-w-0">
                        {item.badge ? (
                          <span className="rounded bg-[#2D3437] border border-[#394145] px-1.5 py-0.5 text-[10px] font-medium text-[#A1A9AD] shrink-0">
                            {item.badge}
                          </span>
                        ) : null}
                        <span className="text-[11px] text-[#A1A9AD] truncate">
                          <HighlightMatch text={item.subtitle} query={query} />
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.amount ? (
                      <span className="text-xs font-semibold text-[#F3F4F6] tabular-nums">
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
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-white/[0.07] bg-[#171A1C] text-[11px] text-[#778187]">
          <div className="hidden sm:flex items-center gap-4">
            <span>↑↓ Navigate</span>
            <span>Enter Open</span>
            <span>ESC Close</span>
          </div>
          <span className="sm:hidden">Tap item to open</span>
          <span className="font-semibold text-[#A1A9AD]">Owino Search</span>
        </div>
      </div>
    </div>,
    overlayRoot,
  );
}
