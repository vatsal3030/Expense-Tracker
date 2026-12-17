'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity as ActivityIcon,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Handshake,
  PiggyBank,
  Receipt,
  RefreshCw,
  Search,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { SegmentedControl, type SegmentedOption } from '@/components/ui/SegmentedControl';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ListRowsSkeleton, PageHeaderSkeleton } from '@/components/ui/Skeletons';
import CategoryIcon from '@/components/common/CategoryIcon';
import UserAvatar from '@/components/common/UserAvatar';
import { useAuth } from '@/providers/AuthProvider';
import { activityApi } from '@/lib/api';
import { useDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import { readUrlEnumParam, readUrlIntParam, updateUrlParams } from '@/lib/useUrlState';
import { cn, formatINR, shortName } from '@/lib/utils';

type ActivityCategory =
  | 'ALL'
  | 'EXPENSES'
  | 'SETTLEMENTS'
  | 'GROUPS'
  | 'BUDGETS';

interface ActivityChange {
  from?: unknown;
  to?: unknown;
}

interface ActivityRecord {
  id: string;
  type: string;
  message: string;
  createdAt: string;
  user?: { id: string; name?: string | null; avatarUrl?: string | null } | null;
  group?: { id: string; name: string } | null;
  expense?: {
    id: string;
    description?: string;
    amount: number | string;
    category?: string;
  } | null;
  metadata?: {
    changes?: Record<string, ActivityChange>;
    snapshot?: {
      amount?: number | string;
      category?: string;
      description?: string;
    };
    category?: string;
  } | null;
}

const FILTER_CHIPS: readonly SegmentedOption<ActivityCategory>[] = [
  { value: 'ALL', label: 'All', icon: <ActivityIcon className="h-3.5 w-3.5" /> },
  { value: 'EXPENSES', label: 'Expenses', icon: <Receipt className="h-3.5 w-3.5" /> },
  { value: 'SETTLEMENTS', label: 'Settlements', icon: <Handshake className="h-3.5 w-3.5" /> },
  { value: 'GROUPS', label: 'Groups', icon: <Users className="h-3.5 w-3.5" /> },
  { value: 'BUDGETS', label: 'Budgets', icon: <PiggyBank className="h-3.5 w-3.5" /> },
];

interface TypeStyleMeta {
  category: Exclude<ActivityCategory, 'ALL'>;
  boxClass: string;
}

const TYPE_STYLE_MAP: Record<string, TypeStyleMeta> = {
  EXPENSE_CREATED: {
    category: 'EXPENSES',
    boxClass: 'bg-[#FBBF24]/12 border-[#FBBF24]/25 text-[#FBBF24]',
  },
  EXPENSE_UPDATED: {
    category: 'EXPENSES',
    boxClass: 'bg-[#818CF8]/12 border-[#818CF8]/25 text-[#818CF8]',
  },
  EXPENSE_DELETED: {
    category: 'EXPENSES',
    boxClass: 'bg-[#FB7185]/12 border-[#FB7185]/25 text-[#FB7185]',
  },
  SETTLEMENT_CREATED: {
    category: 'SETTLEMENTS',
    boxClass: 'bg-[#818CF8]/12 border-[#818CF8]/25 text-[#818CF8]',
  },
  SETTLEMENT_CONFIRMED: {
    category: 'SETTLEMENTS',
    boxClass: 'bg-[#10B981]/12 border-[#10B981]/25 text-[#34D399]',
  },
  GROUP_CREATED: {
    category: 'GROUPS',
    boxClass: 'bg-[#10B981]/12 border-[#10B981]/25 text-[#34D399]',
  },
  GROUP_MEMBER_ADDED: {
    category: 'GROUPS',
    boxClass: 'bg-[#10B981]/12 border-[#10B981]/25 text-[#34D399]',
  },
  GROUP_MEMBER_REMOVED: {
    category: 'GROUPS',
    boxClass: 'bg-white/[0.06] border-[#394145] text-[#A1A9AD]',
  },
  BUDGET_CREATED: {
    category: 'BUDGETS',
    boxClass: 'bg-[#FBBF24]/12 border-[#FBBF24]/25 text-[#FBBF24]',
  },
  BUDGET_ALERT: {
    category: 'BUDGETS',
    boxClass: 'bg-[#FB7185]/12 border-[#FB7185]/25 text-[#FB7185]',
  },
};

function getDayKey(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'unknown';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatDayHeading(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return 'Recent';

  const now = new Date();
  const todayKey = getDayKey(now.toISOString());
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayKey = getDayKey(yesterday.toISOString());
  const targetKey = getDayKey(dateStr);

  if (targetKey === todayKey) return 'Today';
  if (targetKey === yesterdayKey) return 'Yesterday';

  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}

function formatTimeOnly(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatChangesSummary(changes?: Record<string, ActivityChange>): string | null {
  if (!changes || typeof changes !== 'object') return null;
  const entries = Object.entries(changes);
  if (entries.length === 0) return null;
  return entries
    .slice(0, 2)
    .map(([field, val]) => {
      const fromVal =
        typeof val?.from === 'object' ? JSON.stringify(val.from) : val?.from;
      const toVal =
        typeof val?.to === 'object' ? JSON.stringify(val.to) : val?.to;
      return `${field}: ${fromVal} → ${toVal}`;
    })
    .join(' · ');
}

function renderActivityLeadingIcon(activity: ActivityRecord) {
  const meta = TYPE_STYLE_MAP[activity.type];
  const category =
    activity.expense?.category ||
    activity.metadata?.snapshot?.category ||
    activity.metadata?.category;

  let iconNode: React.ReactNode;
  if (activity.type.startsWith('EXPENSE_') && category) {
    iconNode = <CategoryIcon category={category} size={14} />;
  } else if (activity.type.startsWith('EXPENSE_')) {
    iconNode = <Receipt className="h-3.5 w-3.5" />;
  } else if (activity.type === 'SETTLEMENT_CONFIRMED') {
    iconNode = <CheckCircle2 className="h-3.5 w-3.5" />;
  } else if (activity.type.startsWith('SETTLEMENT_')) {
    iconNode = <Handshake className="h-3.5 w-3.5" />;
  } else if (activity.type === 'GROUP_MEMBER_REMOVED') {
    iconNode = <UserMinus className="h-3.5 w-3.5" />;
  } else if (activity.type.startsWith('GROUP_')) {
    iconNode = <Users className="h-3.5 w-3.5" />;
  } else if (activity.type === 'BUDGET_ALERT') {
    iconNode = <AlertTriangle className="h-3.5 w-3.5" />;
  } else if (activity.type.startsWith('BUDGET_')) {
    iconNode = <PiggyBank className="h-3.5 w-3.5" />;
  } else {
    iconNode = <ActivityIcon className="h-3.5 w-3.5" />;
  }

  if (activity.user?.name || activity.user?.avatarUrl) {
    return (
      <div className="relative shrink-0">
        <UserAvatar
          name={activity.user.name}
          avatarUrl={activity.user.avatarUrl}
          size="md"
        />
        <span
          className={cn(
            'absolute -bottom-1 -right-1 flex h-4.5 w-4.5 items-center justify-center rounded-full border bg-[#252B2E]',
            meta?.boxClass ?? 'border-[#394145] text-[#A1A9AD]',
          )}
        >
          {iconNode}
        </span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'h-9 w-9 rounded-xl border flex items-center justify-center shrink-0',
        meta?.boxClass ?? 'bg-[#2D3437] border-[#394145] text-[#A1A9AD]',
      )}
    >
      {iconNode}
    </div>
  );
}

const ACTIVITY_FILTER_VALUES: readonly ActivityCategory[] = [
  'ALL',
  'EXPENSES',
  'SETTLEMENTS',
  'GROUPS',
  'BUDGETS',
];
const ACTIVITY_URL_DEFAULTS = { filter: 'ALL', page: '1' };

function ActivityContent() {
  const searchParams = useSearchParams();
  const { user, profile, loading: authLoading } = useAuth();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(() => readUrlIntParam(searchParams, 'page', 1, 1, 10000));
  const [selectedCategory, setSelectedCategory] = useState<ActivityCategory>(() =>
    readUrlEnumParam(searchParams, 'filter', ACTIVITY_FILTER_VALUES, 'ALL'),
  );
  const [searchQuery, setSearchQuery] = useState('');

  const applyUrlState = useCallback((params: { get: (key: string) => string | null }) => {
    setPage(readUrlIntParam(params, 'page', 1, 1, 10000));
    setSelectedCategory(readUrlEnumParam(params, 'filter', ACTIVITY_FILTER_VALUES, 'ALL'));
  }, []);

  useEffect(() => {
    applyUrlState(searchParams);
  }, [searchParams, applyUrlState]);

  useEffect(() => {
    const onPopState = () => {
      applyUrlState(new URLSearchParams(window.location.search));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyUrlState]);

  const profileId = profile?.id;

  const activitiesQuery = useQuery<{
    items: ActivityRecord[];
    totalPages: number;
  }>({
    queryKey: ['activities', profileId, page],
    enabled: Boolean(profileId),
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await activityApi.list({ page, limit: 30 });
      const items = (Array.isArray(res.data?.data) ? res.data.data : []) as ActivityRecord[];
      const totalPages = Number(res.data?.pagination?.totalPages ?? 1) || 1;
      return { items, totalPages };
    },
  });

  useDataRefresh(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ['activities'] });
    }, [queryClient]),
  );

  const activities = useMemo(
    () => activitiesQuery.data?.items ?? [],
    [activitiesQuery.data?.items],
  );
  const totalPages = activitiesQuery.data?.totalPages ?? 1;

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activities.filter((act) => {
      if (selectedCategory !== 'ALL') {
        const meta = TYPE_STYLE_MAP[act.type];
        if (!meta || meta.category !== selectedCategory) return false;
      }
      if (q) {
        const actor = act.user?.name?.toLowerCase() ?? '';
        const msg = act.message?.toLowerCase() ?? '';
        const grp = act.group?.name?.toLowerCase() ?? '';
        const desc = act.expense?.description?.toLowerCase() ?? '';
        return (
          actor.includes(q) ||
          msg.includes(q) ||
          grp.includes(q) ||
          desc.includes(q)
        );
      }
      return true;
    });
  }, [activities, selectedCategory, searchQuery]);

  const dailyGroups = useMemo(() => {
    const map = new Map<
      string,
      { label: string; items: ActivityRecord[] }
    >();

    for (const act of filteredActivities) {
      const key = getDayKey(act.createdAt);
      const existing = map.get(key);
      if (existing) {
        existing.items.push(act);
      } else {
        map.set(key, {
          label: formatDayHeading(act.createdAt),
          items: [act],
        });
      }
    }

    return Array.from(map.entries()).map(([key, group]) => ({
      key,
      label: group.label,
      items: group.items,
    }));
  }, [filteredActivities]);

  const isBooting = authLoading || (Boolean(user) && !profileId);
  const isLoading = isBooting || activitiesQuery.isLoading;

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="Activity"
          subtitle="Chronological audit trail of shared expenses, settlements, and group changes"
          actions={
            <HeaderActionButton
              icon={RefreshCw}
              label="Refresh"
              variant="secondary"
              hideLabelOnMobile
              onClick={() => void activitiesQuery.refetch()}
              disabled={activitiesQuery.isFetching}
              className={
                activitiesQuery.isFetching ? '[&_svg]:animate-spin' : undefined
              }
            />
          }
        />

        {/* Search & Category Filter Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="w-full sm:max-w-xs">
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search person, expense, or group..."
              aria-label="Search activity feed"
              leadingIcon={<Search className="h-4 w-4" />}
              containerClassName="h-10"
              trailingElement={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="p-1 text-[#778187] hover:text-[#F3F4F6] transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null
              }
            />
          </div>

          <SegmentedControl
            options={FILTER_CHIPS}
            value={selectedCategory}
            onChange={(next) => {
              setSelectedCategory(next);
              setPage(1);
              updateUrlParams(
                { filter: next, page: 1 },
                { mode: 'push', defaults: ACTIVITY_URL_DEFAULTS },
              );
            }}
            size="sm"
            fullWidthOnMobile
            aria-label="Filter activity by category"
          />
        </div>

        {/* Feed Content */}
        {isLoading ? (
          <ListRowsSkeleton rows={6} />
        ) : activitiesQuery.isError ? (
          <ErrorState
            title="Unable to load activity feed"
            message="We couldn't fetch your recent ledger events. Please try again."
            onRetry={() => void activitiesQuery.refetch()}
            retrying={activitiesQuery.isFetching}
          />
        ) : activities.length === 0 ? (
          <EmptyState
            icon={ActivityIcon}
            title="No activity yet"
            description="Events will appear here automatically as you add expenses, record settlements, and update groups."
            actionLabel="Add Expense"
            actionHref={routes.expenseNew}
          />
        ) : filteredActivities.length === 0 ? (
          <EmptyState
            compact
            tone="neutral"
            icon={Search}
            title="No matching activity"
            description="Try a different search term or switch back to all event types."
            actionLabel="Clear Filters"
            onAction={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
              setPage(1);
              updateUrlParams(
                { filter: 'ALL', page: 1 },
                { mode: 'push', defaults: ACTIVITY_URL_DEFAULTS },
              );
            }}
          />
        ) : (
          <div className="space-y-4">
            {dailyGroups.map((group) => (
              <section key={group.key} className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-[12px] font-medium text-[#A1A9AD]">
                    {group.label}
                  </h2>
                  <span className="text-[11px] text-[#778187] tabular-nums">
                    {group.items.length}{' '}
                    {group.items.length === 1 ? 'event' : 'events'}
                  </span>
                </div>

                <Card className="overflow-hidden">
                  <div className="divide-y divide-white/[0.07]">
                    {group.items.map((activity) => {
                      const actorName =
                        shortName(activity.user?.name) || 'Someone';
                      const diffSummary = formatChangesSummary(
                        activity.metadata?.changes,
                      );
                      const isDeleted = activity.type === 'EXPENSE_DELETED';
                      const rawAmount =
                        activity.expense?.amount ??
                        activity.metadata?.snapshot?.amount;
                      const hasAmount =
                        rawAmount !== undefined && rawAmount !== null;

                      const rowHref =
                        activity.expense?.id && !isDeleted
                          ? routes.expenseDetail(activity.expense.id)
                          : activity.group?.id
                            ? routes.groupDetail(activity.group.id)
                            : undefined;

                      const subtitleParts = [
                        actorName,
                        activity.group?.name,
                        diffSummary,
                      ].filter(Boolean);

                      return (
                        <ListRow
                          key={activity.id}
                          href={rowHref}
                          showDesktopChevron={false}
                          leading={renderActivityLeadingIcon(activity)}
                          title={
                            <span>
                              <span className="font-semibold text-[#F3F4F6]">
                                {actorName}
                              </span>{' '}
                              <span className="text-[#A1A9AD] font-normal">
                                {activity.message}
                              </span>
                            </span>
                          }
                          badges={
                            isDeleted ? (
                              <Badge variant="rose">Deleted</Badge>
                            ) : undefined
                          }
                          subtitle={subtitleParts.join(' · ')}
                          amount={
                            hasAmount ? formatINR(rawAmount) : undefined
                          }
                          amountTone={
                            isDeleted || activity.type === 'BUDGET_ALERT'
                              ? 'rose'
                              : activity.type === 'SETTLEMENT_CONFIRMED'
                                ? 'emerald'
                                : 'default'
                          }
                          meta={formatTimeOnly(activity.createdAt)}
                        />
                      );
                    })}
                  </div>
                </Card>
              </section>
            ))}

            {totalPages > 1 ? (
              <div className="flex items-center justify-between rounded-xl bg-[#252B2E] border border-[#394145] px-4 py-3">
                <span className="text-xs text-[#778187] tabular-nums">
                  Page {page} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={page <= 1}
                    onClick={() => {
                      const nextPage = Math.max(1, page - 1);
                      setPage(nextPage);
                      updateUrlParams(
                        { page: nextPage },
                        { mode: 'replace', defaults: ACTIVITY_URL_DEFAULTS },
                      );
                    }}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Prev</span>
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={page >= totalPages}
                    onClick={() => {
                      const nextPage = Math.min(totalPages, page + 1);
                      setPage(nextPage);
                      updateUrlParams(
                        { page: nextPage },
                        { mode: 'replace', defaults: ACTIVITY_URL_DEFAULTS },
                      );
                    }}
                  >
                    <span>Next</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </AppLayout>
  );
}

export default function ActivityPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <div className="space-y-4 sm:space-y-5">
            <PageHeaderSkeleton />
            <ListRowsSkeleton rows={6} />
          </div>
        </AppLayout>
      }
    >
      <ActivityContent />
    </Suspense>
  );
}
