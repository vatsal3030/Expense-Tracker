'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  LayoutGrid,
  Plus,
  Receipt,
  Search,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { StatStrip } from '@/components/ui/StatStrip';
import { SegmentedControl, type SegmentedOption } from '@/components/ui/SegmentedControl';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { CardGridSkeleton, PageHeaderSkeleton } from '@/components/ui/Skeletons';
import { GroupCard } from '@/components/groups/GroupCard';
import { CreateGroupSheet } from '@/components/groups/CreateGroupSheet';
import SplitwiseImportModal from '@/components/groups/SplitwiseImportModal';
import {
  GROUP_TYPE_CONFIG,
  type GroupRecord,
} from '@/components/groups/groupTypes';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { groupApi } from '@/lib/api';
import { useDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import {
  loadPageFilters,
  readUrlEnumParam,
  savePageFilters,
  updateUrlParams,
} from '@/lib/useUrlState';
import { formatINR, sortGroups } from '@/lib/utils';

const FILTER_TYPES = [
  'ALL',
  'FRIENDS',
  'TRIP',
  'HOME',
  'OFFICE',
  'COUPLE',
  'FAMILY',
  'PROJECT',
] as const;

const FILTER_TYPE_OPTIONS: SegmentedOption<string>[] = FILTER_TYPES.map((typeKey) => {
  if (typeKey === 'ALL') {
    return {
      value: 'ALL',
      label: 'All',
      icon: <LayoutGrid className="h-3.5 w-3.5" />,
    };
  }
  const cfg = GROUP_TYPE_CONFIG[typeKey];
  const TypeIcon = cfg?.icon || Users;
  return {
    value: typeKey,
    label: cfg?.label || typeKey,
    icon: <TypeIcon className="h-3.5 w-3.5" />,
  };
});

const GROUPS_URL_DEFAULTS = { type: 'ALL' };

function GroupsContent() {
  const searchParams = useSearchParams();
  const { user, profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get('q') || '');
  const [selectedType, setSelectedType] = useState<string>(() =>
    readUrlEnumParam(searchParams, 'type', FILTER_TYPES, 'ALL'),
  );
  const [createOpen, setCreateOpen] = useState(false);
  const [splitwiseModalOpen, setSplitwiseModalOpen] = useState(false);
  const lastSyncedSearchRef = useRef(searchParams.toString());
  const restoredSavedRef = useRef(false);
  const filterUserId = profile?.id || user?.id;

  const applyUrlState = useCallback((params: { get: (key: string) => string | null }) => {
    setSearchQuery(params.get('q') || '');
    setSelectedType(readUrlEnumParam(params, 'type', FILTER_TYPES, 'ALL'));
  }, []);

  const syncUrl = useCallback(
    (updates: Record<string, string | null>, mode: 'push' | 'replace') => {
      updateUrlParams(updates, { mode, defaults: GROUPS_URL_DEFAULTS });
      if (typeof window !== 'undefined') {
        lastSyncedSearchRef.current = window.location.search.replace(/^\?/, '');
      }
    },
    [],
  );

  // Restore last-used filters on return visit when URL carries no explicit filter
  useEffect(() => {
    if (!filterUserId || restoredSavedRef.current) return;
    restoredSavedRef.current = true;
    if (searchParams.has('q') || searchParams.has('type')) return;
    const saved = loadPageFilters<{ q?: string; type?: string }>('groups', filterUserId);
    if (!saved) return;
    const restoredType =
      saved.type && (FILTER_TYPES as readonly string[]).includes(saved.type)
        ? saved.type
        : 'ALL';
    const restoredQ = typeof saved.q === 'string' ? saved.q : '';
    if (restoredType !== 'ALL' || restoredQ.trim()) {
      setSelectedType(restoredType);
      setSearchQuery(restoredQ);
      syncUrl({ type: restoredType, q: restoredQ.trim() ? restoredQ : null }, 'replace');
    }
  }, [filterUserId, searchParams, syncUrl]);

  useEffect(() => {
    if (!filterUserId || !restoredSavedRef.current) return;
    savePageFilters('groups', filterUserId, { q: searchQuery, type: selectedType });
  }, [filterUserId, searchQuery, selectedType]);

  useEffect(() => {
    const nextStr = searchParams.toString();
    if (nextStr === lastSyncedSearchRef.current) return;
    lastSyncedSearchRef.current = nextStr;
    applyUrlState(searchParams);
  }, [searchParams, applyUrlState]);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      lastSyncedSearchRef.current = params.toString();
      applyUrlState(params);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [applyUrlState]);

  const {
    data: groups = [],
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery<GroupRecord[]>({
    queryKey: ['groups', profile?.id || user?.id],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const res = await groupApi.list();
      const raw: GroupRecord[] = Array.isArray(res.data?.data)
        ? res.data.data
        : [];
      const normalized = raw.map((g) => ({
        ...g,
        isPersonal:
          g.isPersonal ??
          (g.type === 'PERSONAL' || g.name?.toLowerCase() === 'personal'),
        lastActivityAt: g.lastActivityAt ?? g.updatedAt ?? g.createdAt,
      }));
      return sortGroups(normalized);
    },
  });

  useDataRefresh(
    useCallback((detail) => {
      if (
        !detail?.type ||
        detail.type === 'group' ||
        detail.type === 'expense' ||
        detail.type === 'settlement' ||
        detail.type === 'all'
      ) {
        void invalidateAppQueries([['groups']]);
      }
    }, []),
  );

  const filteredGroups = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return groups.filter((g) => {
      const matchesSearch =
        !q ||
        g.name?.toLowerCase().includes(q) ||
        g.description?.toLowerCase().includes(q);
      const matchesType =
        selectedType === 'ALL' ||
        (g.type || 'OTHER').toUpperCase() === selectedType;
      return matchesSearch && matchesType;
    });
  }, [groups, searchQuery, selectedType]);

  const summaryStats = useMemo(() => {
    let totalOwed = 0;
    let totalOwing = 0;
    let settledCount = 0;
    let totalBills = 0;
    for (const g of groups) {
      const net = Number(g.userNetBalance || 0);
      if (net > 0.01) totalOwing += net;
      else if (net < -0.01) totalOwed += Math.abs(net);
      else settledCount += 1;
      totalBills += Number(g._count?.expenses ?? g.expensesCount ?? 0);
    }
    return {
      totalGroups: groups.length,
      totalOwing: Math.round(totalOwing * 100) / 100,
      totalOwed: Math.round(totalOwed * 100) / 100,
      settledCount,
      totalBills,
    };
  }, [groups]);

  const currentUserName =
    profile?.name ||
    (typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : 'You');

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="Groups"
          subtitle="Split living costs, trips, and shared bills"
          actions={
            <>
              <HeaderActionButton
                icon={Receipt}
                label="Personal Bills"
                variant="secondary"
                hideLabelOnMobile
                href={`${routes.expenses}?groupId=personal`}
              />
              <HeaderActionButton
                icon={UploadCloud}
                label="Import Splitwise"
                variant="secondary"
                hideLabelOnMobile
                onClick={() => setSplitwiseModalOpen(true)}
              />
              <HeaderActionButton
                icon={Plus}
                label="New Group"
                variant="primary"
                hideLabelOnMobile
                onClick={() => setCreateOpen(true)}
              />
            </>
          }
        />

        {groups.length > 0 && !isLoading && !isError ? (
          <StatStrip
            columns={4}
            items={[
              {
                label: 'Active Groups',
                value: summaryStats.totalGroups,
                tone: 'default',
                hint: `${summaryStats.totalBills} total bills`,
              },
              {
                label: 'Owed To You',
                value: formatINR(summaryStats.totalOwing),
                tone: summaryStats.totalOwing > 0.01 ? 'emerald' : 'muted',
                highlight: summaryStats.totalOwing > 0.01,
                hint: summaryStats.totalOwing > 0.01 ? 'Incoming group credit' : 'No pending dues',
              },
              {
                label: 'You Owe',
                value: formatINR(summaryStats.totalOwed),
                tone: summaryStats.totalOwed > 0.01 ? 'rose' : 'muted',
                hint: summaryStats.totalOwed > 0.01 ? 'Outgoing group balance' : 'Nothing owed',
              },
              {
                label: 'Settled Groups',
                value: summaryStats.settledCount,
                tone: 'default',
                hint: `of ${summaryStats.totalGroups} total`,
              },
            ]}
          />
        ) : null}

        {/* Search & Category Filter Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="w-full sm:max-w-xs">
            <Input
              value={searchQuery}
              onChange={(e) => {
                const next = e.target.value;
                setSearchQuery(next);
                syncUrl({ q: next.trim() ? next : null }, 'replace');
              }}
              placeholder="Search groups..."
              aria-label="Search groups"
              leadingIcon={<Search className="h-4 w-4" />}
              trailingElement={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      syncUrl({ q: null }, 'replace');
                    }}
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
            options={FILTER_TYPE_OPTIONS}
            value={selectedType}
            onChange={(next) => {
              setSelectedType(next);
              syncUrl({ type: next }, 'push');
            }}
            size="sm"
            fullWidthOnMobile
            aria-label="Filter groups by category"
          />
        </div>

        {/* Main Content */}
        {isLoading ? (
          <CardGridSkeleton cards={6} />
        ) : isError ? (
          <ErrorState
            title="Could not load your groups"
            message="Please check your connection and try again."
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
        ) : groups.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No groups yet"
            description="Create your first group to split bills, track who paid, and settle up in a single tap."
            actionLabel="New Group"
            onAction={() => setCreateOpen(true)}
            secondaryLabel="Import Splitwise"
            onSecondaryAction={() => setSplitwiseModalOpen(true)}
          />
        ) : filteredGroups.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching groups"
            description="Try a different search term or switch back to all categories."
            actionLabel="Clear filters"
            onAction={() => {
              setSearchQuery('');
              setSelectedType('ALL');
              syncUrl({ q: null, type: 'ALL' }, 'push');
            }}
            tone="neutral"
            compact
          />
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
              {filteredGroups.map((group) => (
                <GroupCard key={group.id} group={group} />
              ))}
            </div>

            {!searchQuery.trim() && selectedType === 'ALL' ? (
              <div className="flex items-center justify-between gap-3 rounded-xl bg-[#252B2E] border border-[#394145] px-4 py-2.5 text-xs text-[#A1A9AD]">
                <span className="truncate">
                  Looking for 1-to-1 friend splits or individual spend?
                </span>
                <Link
                  href={`${routes.expenses}?groupId=personal`}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#34D399] hover:text-[#6EE7B7] shrink-0 transition-colors"
                >
                  <span>Open personal bills</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : null}
          </div>
        )}
      </div>

      <CreateGroupSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
      />

      <SplitwiseImportModal
        open={splitwiseModalOpen}
        onClose={() => setSplitwiseModalOpen(false)}
        onSuccess={() => void invalidateAppQueries([['groups']])}
        currentUserName={currentUserName}
      />
    </AppLayout>
  );
}

export default function GroupsPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <div className="space-y-4 sm:space-y-5">
            <PageHeaderSkeleton />
            <CardGridSkeleton cards={6} />
          </div>
        </AppLayout>
      }
    >
      <GroupsContent />
    </Suspense>
  );
}
