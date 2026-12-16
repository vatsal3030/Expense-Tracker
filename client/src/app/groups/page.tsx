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
import { readUrlEnumParam, updateUrlParams } from '@/lib/useUrlState';
import { sortGroups } from '@/lib/utils';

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
                    className="p-1 text-[#71717A] hover:text-[#F5F5F7] transition-colors cursor-pointer"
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
              <Link
                href={`${routes.expenses}?groupId=personal`}
                className="group/link flex items-center justify-between gap-3 rounded-xl bg-[#0D0D10] border border-white/[0.08] px-4 py-3 hover:bg-[#141418] hover:border-white/[0.16] active:scale-[0.995] transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/[0.06] border border-white/[0.10] text-[#A1A1AA]">
                    <Receipt className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F5F5F7] truncate">
                      Non-group &amp; personal bills
                    </div>
                    <div className="text-xs text-[#71717A] truncate">
                      Individual splits and personal spending ledger
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-4 w-4 text-[#71717A] group-hover/link:text-[#F5F5F7] group-hover/link:translate-x-0.5 transition-all shrink-0" />
              </Link>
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
