'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Plus,
  Handshake,
  Target,
  Repeat,
  TrendingUp,
  BarChart3,
  Award,
  Coins,
  UserCheck,
  Activity,
  Bell,
  FileSpreadsheet,
  Settings,
  Sparkles,
  Trash2,
  LogOut,
  ChevronRight,
  type LucideIcon,
} from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import UserAvatar from '@/components/common/UserAvatar';
import { useAuth } from '@/providers/AuthProvider';
import { useOnboarding } from '@/providers/OnboardingProvider';
import { dashboardApi } from '@/lib/api';
import { normalizeDashboardSummary } from '@/lib/normalizers';
import { routes } from '@/lib/routes';
import { haptic } from '@/components/feedback/haptic';
import { cn } from '@/lib/utils';

interface MoreSheetProps {
  open: boolean;
  onClose: () => void;
}

interface HubLinkItem {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  tone?: 'default' | 'emerald' | 'rose' | 'indigo' | 'amber';
  count?: number;
}

const ICON_TONES = {
  default: 'bg-white/[0.06] text-[#A1A1AA] border-white/[0.08]',
  emerald: 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30',
  rose: 'bg-[#FB7185]/14 text-[#FB7185] border-[#FB7185]/30',
  indigo: 'bg-[#818CF8]/14 text-[#818CF8] border-[#818CF8]/30',
  amber: 'bg-[#FBBF24]/14 text-[#FBBF24] border-[#FBBF24]/30',
};

export default function MoreSheet({ open, onClose }: MoreSheetProps) {
  const { user, profile, signOut } = useAuth();
  const { startTour } = useOnboarding();
  const router = useRouter();
  const [navigatingHref, setNavigatingHref] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) {
      setNavigatingHref(null);
    }
  }, [open]);

  const handleNavigate = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    haptic('tick');

    const current =
      typeof window !== 'undefined'
        ? `${window.location.pathname}${window.location.search}`
        : '';
    if (current === href) {
      onClose();
      return;
    }

    setNavigatingHref(href);
    router.push(href);
    // Close smoothly after push begins; Sheet uses pushHistory={false} so navigation is never reverted
    window.setTimeout(() => {
      onClose();
    }, 90);
  };

  const { data: stats } = useQuery({
    queryKey: ['more-sheet-summary', profile?.id],
    enabled: open && Boolean(profile?.id),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await dashboardApi.getOverview();
      const summary = normalizeDashboardSummary(res.data?.data);
      return {
        groupsCount: summary.groupsCount,
        settlementsCount: summary.pendingSettlements,
      };
    },
  });

  const handleLogout = async () => {
    haptic('medium');
    onClose();
    await signOut();
    router.replace(routes.auth.login);
  };

  const displayName =
    profile?.name || user?.email?.split('@')[0] || 'Account';
  const displayEmail = profile?.email || user?.email || '';

  const sections: Array<{ title: string; items: HubLinkItem[] }> = [
    {
      title: 'PLANNING & INSIGHTS',
      items: [
        {
          label: 'Budgets',
          description: 'Monthly caps & spending alerts',
          href: routes.budgets,
          icon: Target,
          tone: 'emerald',
        },
        {
          label: 'Recurring Expenses',
          description: 'Subscriptions & fixed bills',
          href: routes.recurring,
          icon: Repeat,
          tone: 'indigo',
        },
        {
          label: 'Analytics',
          description: 'Category trends & velocity',
          href: routes.analytics,
          icon: TrendingUp,
          tone: 'emerald',
        },
        {
          label: 'Reports & Exports',
          description: 'CSV ledgers & printable sheets',
          href: routes.reports,
          icon: BarChart3,
          tone: 'default',
        },
        {
          label: 'FairScore',
          description: 'Reliability index & streak',
          href: routes.fairscore,
          icon: Award,
          tone: 'amber',
        },
        {
          label: 'Multi-Currency',
          description: 'Live INR FX conversion rates',
          href: routes.currency,
          icon: Coins,
          tone: 'default',
        },
      ],
    },
    {
      title: 'LEDGER & SOCIAL',
      items: [
        {
          label: 'Settlements',
          description: 'Simplified payouts & UPI QR',
          href: routes.settlements,
          icon: Handshake,
          tone: 'emerald',
          count:
            stats && stats.settlementsCount > 0
              ? stats.settlementsCount
              : undefined,
        },
        {
          label: 'Friends',
          description: 'Direct balances & invites',
          href: routes.friends,
          icon: UserCheck,
          tone: 'indigo',
        },
        {
          label: 'Activity Feed',
          description: 'Audit trail of shared edits',
          href: routes.activity,
          icon: Activity,
          tone: 'default',
        },
        {
          label: 'Notifications',
          description: 'Settlement & group updates',
          href: routes.notifications,
          icon: Bell,
          tone: 'amber',
        },
      ],
    },
    {
      title: 'ACCOUNT & DATA',
      items: [
        {
          label: 'Splitwise Migration',
          description: 'Import CSV exports cleanly',
          href: '/settings/migration/splitwise',
          icon: FileSpreadsheet,
          tone: 'emerald',
        },
        {
          label: 'App Settings & Security',
          description: 'UPI VPA, currency & profile',
          href: routes.settings(),
          icon: Settings,
          tone: 'default',
        },
        {
          label: 'Delete Account & Data',
          description: 'Permanent erasure controls',
          href: '/settings/delete',
          icon: Trash2,
          tone: 'rose',
        },
      ],
    },
  ];

  return (
    <Sheet open={open} onClose={onClose} title="Hub" snapPoint="90%" pushHistory={false}>
      <div className="space-y-5 pb-4">
        {/* Profile Header */}
        <Link
          href={routes.settings()}
          onClick={(e) => handleNavigate(e, routes.settings())}
          className={cn(
            'owino-stagger-enter flex items-center justify-between gap-3 rounded-xl bg-[#111915] border border-[var(--line,rgba(232,245,238,0.12))] p-3.5 hover:border-white/[0.18] active:scale-[0.99] transition-all',
            navigatingHref === routes.settings() && 'opacity-70',
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            <UserAvatar
              name={displayName}
              avatarUrl={profile?.avatarUrl}
              size="md"
              tone="emerald"
              className="h-10 w-10"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-[#F5F5F7] truncate">
                {displayName}
              </div>
              {displayEmail ? (
                <div className="text-xs text-[#71717A] truncate">
                  {displayEmail}
                </div>
              ) : null}
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-[#52525B] shrink-0" />
        </Link>

        {/* Primary Two-Action Row */}
        <div className="owino-stagger-enter grid grid-cols-2 gap-2.5" style={{ animationDelay: '35ms' }}>
          <Link
            href={routes.expenseNew}
            onClick={(e) => handleNavigate(e, routes.expenseNew)}
            className={cn(
              'flex items-center justify-center gap-2 h-11 rounded-xl bg-[#2FD39A] text-[#04130D] text-xs font-semibold hover:bg-[#4BE0AC] active:scale-[0.98] transition-all',
              navigatingHref === routes.expenseNew && 'opacity-80',
            )}
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Add Expense</span>
          </Link>
          <Link
            href={routes.settlements}
            onClick={(e) => handleNavigate(e, routes.settlements)}
            className={cn(
              'flex items-center justify-center gap-2 h-11 rounded-xl bg-[#111915] border border-[var(--line,rgba(232,245,238,0.12))] text-[#F2F7F4] text-xs font-medium hover:bg-[#18221D] active:scale-[0.98] transition-all',
              navigatingHref === routes.settlements && 'opacity-80',
            )}
          >
            <Handshake className="h-4 w-4 text-[#2FD39A]" />
            <span>Settle Debts</span>
          </Link>
        </div>

        {/* Navigation Sections */}
        {sections.map((section, sectionIdx) => (
          <div
            key={section.title}
            className="owino-stagger-enter space-y-2"
            style={{ animationDelay: `${60 + sectionIdx * 40}ms` }}
          >
            <div className="px-1 text-[12px] font-medium text-[#B6C2BB]">
              {section.title}
            </div>
            <div className="rounded-xl bg-[#111915] border border-[var(--line,rgba(232,245,238,0.12))] divide-y divide-white/[0.07] overflow-hidden">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isNavigating = navigatingHref === item.href;
                return (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    onClick={(e) => handleNavigate(e, item.href)}
                    className={cn(
                      'flex items-center justify-between gap-3 px-3.5 py-3 hover:bg-white/[0.04] active:bg-white/[0.07] transition-colors',
                      isNavigating && 'bg-[#2FD39A]/10',
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                          ICON_TONES[item.tone ?? 'default'],
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-medium text-[#F5F5F7] truncate">
                          {item.label}
                        </div>
                        <div className="text-[11px] text-[#71717A] truncate">
                          {item.description}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {item.count !== undefined ? (
                        <span className="rounded-full bg-[#10B981]/15 border border-[#10B981]/30 px-2 py-0.5 text-[10px] font-semibold text-[#34D399] tabular-nums">
                          {item.count}
                        </span>
                      ) : null}
                      <ChevronRight className="h-4 w-4 text-[#52525B]" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}

        {/* Sign Out & Interactive Setup Wizard */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              haptic('light');
              onClose();
              startTour(0, false);
            }}
            className="flex w-full items-center justify-center gap-2 h-11 rounded-xl border border-[#10B981]/35 bg-[#10B981]/12 text-[#34D399] text-xs font-semibold hover:bg-[#10B981]/18 transition-colors cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>Launch Interactive Setup Wizard</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center justify-center gap-2 h-11 rounded-full border border-[#FB7185]/35 bg-[#FB7185]/10 text-[#FB7185] text-xs font-semibold hover:bg-[#FB7185]/18 transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign out of Owino</span>
          </button>
        </div>
      </div>
    </Sheet>
  );
}
