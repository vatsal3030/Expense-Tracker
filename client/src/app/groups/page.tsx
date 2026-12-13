'use client';

import React, { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Plus,
  Receipt,
  Search,
  UploadCloud,
  Users,
  X,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { Input } from '@/components/ui/input';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { CardGridSkeleton } from '@/components/ui/Skeletons';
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
import { cn, sortGroups } from '@/lib/utils';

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

export default function GroupsPage() {
  const { user, profile } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [splitwiseModalOpen, setSplitwiseModalOpen] = useState(false);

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
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search groups..."
              aria-label="Search groups"
              leadingIcon={<Search className="h-4 w-4" />}
              trailingElement={
                searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="p-1 text-[#71717A] hover:text-[#F5F5F7] transition-colors cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null
              }
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
            {FILTER_TYPES.map((typeKey) => {
              const active = selectedType === typeKey;
              const label =
                typeKey === 'ALL'
                  ? 'All'
                  : GROUP_TYPE_CONFIG[typeKey]?.label || typeKey;
              return (
                <button
                  key={typeKey}
                  type="button"
                  onClick={() => setSelectedType(typeKey)}
                  className={cn(
                    'h-8 px-3 rounded-lg text-xs whitespace-nowrap transition-colors cursor-pointer shrink-0 border',
                    active
                      ? 'bg-[#10B981] text-[#04110B] border-[#10B981] font-semibold'
                      : 'bg-[#141418] text-[#A1A1AA] border-white/[0.08] hover:text-[#F5F5F7] hover:border-white/[0.16] font-medium',
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>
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
                className="flex items-center justify-between gap-3 rounded-2xl bg-[#0D0D10] border border-white/[0.08] px-4 py-3 hover:bg-[#141418] hover:border-white/[0.16] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] border border-white/[0.10] text-[#A1A1AA]">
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
                <ArrowRight className="h-4 w-4 text-[#71717A] shrink-0" />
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
