'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  MessageCircle,
  QrCode,
  Receipt,
  Shield,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeletons';
import { showToast } from '@/components/feedback/Toast';
import { groupApi, userApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { FriendAvatar } from './FriendAvatar';
import {
  formatFriendName,
  type FriendListItem,
  type FriendPublicProfile,
} from './friendTypes';

interface BasicGroupItem {
  id: string;
  name: string;
  type?: string;
  isPersonal?: boolean;
  _count?: { members?: number };
}

export interface FriendDetailSheetProps {
  open: boolean;
  onClose: () => void;
  friendItem: FriendListItem | null;
  currentUserId?: string;
  fallbackNetBalance?: number;
  onSettle: (friendItem: FriendListItem, amount: number) => void;
  onRemind: (friendItem: FriendListItem, amount: number) => void;
  onRequestRemove: (target: { id: string; name: string }) => void;
}

export function FriendDetailSheet({
  open,
  onClose,
  friendItem,
  currentUserId,
  fallbackNetBalance = 0,
  onSettle,
  onRemind,
  onRequestRemove,
}: FriendDetailSheetProps) {
  const router = useRouter();
  const [invitingGroupId, setInvitingGroupId] = useState<string | null>(null);
  const [invitedGroupIds, setInvitedGroupIds] = useState<string[]>([]);

  const friendId = friendItem?.friend?.id;

  const profileQuery = useQuery<FriendPublicProfile>({
    queryKey: ['friend-profile', currentUserId, friendId],
    enabled: open && Boolean(friendId),
    queryFn: async () => {
      const res = await userApi.getPublicProfile(friendId!);
      return res.data?.data as FriendPublicProfile;
    },
  });

  const groupsQuery = useQuery<BasicGroupItem[]>({
    queryKey: ['groups', currentUserId],
    enabled: open && Boolean(currentUserId),
    queryFn: async () => {
      const res = await groupApi.list();
      return (Array.isArray(res.data?.data) ? res.data.data : []) as BasicGroupItem[];
    },
  });

  const profileData = profileQuery.data;

  const invitableGroups = useMemo(() => {
    const all = groupsQuery.data ?? [];
    const mutualIds = new Set(
      (profileData?.mutualGroups ?? []).map((g) => g.id),
    );
    return all.filter(
      (g) =>
        !g.isPersonal &&
        g.type !== 'PERSONAL' &&
        g.name?.toLowerCase() !== 'personal' &&
        !mutualIds.has(g.id) &&
        !invitedGroupIds.includes(g.id),
    );
  }, [groupsQuery.data, profileData?.mutualGroups, invitedGroupIds]);

  const handleInviteToGroup = async (group: BasicGroupItem) => {
    if (!friendId) return;
    setInvitingGroupId(group.id);
    try {
      await groupApi.addMember(group.id, { userId: friendId });
      setInvitedGroupIds((prev) => [...prev, group.id]);
      showToast(
        `Added ${formatFriendName(profileData?.name || friendItem?.friend?.name)} to ${group.name}`,
        'success',
      );
      triggerDataRefresh({ type: 'group' });
      await invalidateAppQueries([
        ['friend-profile', currentUserId ?? '', friendId],
        ['group', group.id],
        ['groups'],
      ]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Unable to add friend to group.';
      showToast(msg, 'error');
    } finally {
      setInvitingGroupId(null);
    }
  };

  const displayName =
    profileData?.name || friendItem?.friend?.name || 'Friend';
  const shortDisplay = formatFriendName(displayName);
  const netBalance =
    profileData?.netBalance !== undefined
      ? Number(profileData.netBalance)
      : fallbackNetBalance;
  const isOwedToMe = netBalance > 0.01;
  const iOwe = netBalance < -0.01;
  const absBalance = Math.abs(netBalance);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={shortDisplay}
      subtitle="Shared balances, mutual groups & quick actions"
      maxWidth={540}
    >
      {profileQuery.isLoading ? (
        <div className="space-y-4 py-1">
          <div className="flex items-center gap-3.5">
            <Skeleton className="h-14 w-14 rounded-full shrink-0" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-5 w-44 rounded" />
              <Skeleton className="h-3.5 w-32 rounded" />
            </div>
          </div>
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-28 w-full rounded-2xl" />
        </div>
      ) : profileQuery.isError || !profileData ? (
        <ErrorState
          compact
          title="Could not load friend profile"
          message="Please retry to inspect shared balances and groups."
          onRetry={() => void profileQuery.refetch()}
          retrying={profileQuery.isFetching}
        />
      ) : (
        <div className="space-y-4 pb-1">
          {/* Header Identity */}
          <div className="flex items-center gap-3.5">
            <FriendAvatar
              name={profileData.name}
              avatarUrl={profileData.avatarUrl}
              tone={isOwedToMe ? 'emerald' : iOwe ? 'rose' : 'default'}
              size="lg"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <h3 className="text-base sm:text-lg font-bold text-[#F5F5F7] truncate">
                {profileData.name}
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="emerald">
                  {profileData.fairScoreTier} Member
                </Badge>
                <span className="text-xs text-[#71717A]">
                  Since{' '}
                  {new Date(profileData.memberSince).toLocaleDateString('en-IN', {
                    month: 'short',
                    year: 'numeric',
                  })}
                </span>
              </div>
            </div>
          </div>

          {/* Direct Balance Status */}
          <div className="rounded-2xl bg-[#141418] border border-white/[0.09] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
                Direct Balance
              </div>
              <div
                className={cn(
                  'mt-1 text-lg sm:text-xl font-bold tabular-nums',
                  isOwedToMe
                    ? 'text-[#34D399]'
                    : iOwe
                      ? 'text-[#FB7185]'
                      : 'text-[#A1A1AA]',
                )}
              >
                {isOwedToMe
                  ? `Owes you ${formatINR(absBalance)}`
                  : iOwe
                    ? `You owe ${formatINR(absBalance)}`
                    : 'Settled up'}
              </div>
            </div>

            {friendItem ? (
              iOwe ? (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onSettle(friendItem, absBalance);
                  }}
                >
                  <QrCode className="h-3.5 w-3.5" />
                  <span>Settle</span>
                </Button>
              ) : isOwedToMe ? (
                <Button
                  type="button"
                  variant="emerald-outline"
                  size="sm"
                  onClick={() => onRemind(friendItem, absBalance)}
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Remind</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    onClose();
                    router.push(`${routes.expenseNew}?friendId=${profileData.id}`);
                  }}
                >
                  <Receipt className="h-3.5 w-3.5" />
                  <span>Split Bill</span>
                </Button>
              )
            ) : null}
          </div>

          {/* Mutual Shared Groups */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F5F7]">
              <Users className="h-3.5 w-3.5 text-[#34D399]" />
              <span>
                Mutual Groups ({profileData.mutualGroups?.length || 0})
              </span>
            </div>

            {profileData.mutualGroups?.length > 0 ? (
              <div className="rounded-xl bg-[#141418] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
                {profileData.mutualGroups.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      router.push(routes.groupDetail(g.id));
                    }}
                    className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="h-8 w-8 rounded-lg bg-[#1B1B21] border border-white/[0.10] flex items-center justify-center text-xs font-semibold text-[#F5F5F7] shrink-0">
                        {g.name?.charAt(0).toUpperCase() || 'G'}
                      </span>
                      <span className="text-sm font-medium text-[#F5F5F7] truncate">
                        {g.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[#71717A] shrink-0">
                      <span>{g.memberCount} members</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[#71717A] rounded-xl bg-[#141418] border border-white/[0.07] px-3.5 py-3">
                No mutual groups shared yet. Add {shortDisplay} to one of your groups below.
              </p>
            )}
          </div>

          {/* Quick Invite to Existing Groups */}
          {invitableGroups.length > 0 ? (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#A1A1AA]">
                Invite to a Group
              </div>
              <div className="rounded-xl bg-[#141418] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden max-h-44 overflow-y-auto">
                {invitableGroups.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <span className="text-xs sm:text-sm font-medium text-[#F5F5F7] truncate">
                      {g.name}
                    </span>
                    <Button
                      type="button"
                      variant="emerald-outline"
                      size="xs"
                      loading={invitingGroupId === g.id}
                      onClick={() => void handleInviteToGroup(g)}
                      className="shrink-0"
                    >
                      <UserPlus className="h-3 w-3" />
                      <span>Invite</span>
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {/* Privacy Shield Note */}
          <div className="rounded-xl bg-[#0D0D10] border border-white/[0.07] px-3.5 py-2.5 flex items-start gap-2.5">
            <Shield className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
            <p className="text-[11px] text-[#71717A] leading-relaxed">
              <strong className="text-[#A1A1AA]">Owino Privacy Shield:</strong>{' '}
              Private personal budgets, passwords, and non-shared transactions stay hidden.
            </p>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
            {profileData.friendshipId ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={() =>
                  onRequestRemove({
                    id: profileData.friendshipId!,
                    name: profileData.name,
                  })
                }
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Remove</span>
              </Button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onClose}
              >
                Close
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  onClose();
                  router.push(`${routes.expenseNew}?friendId=${profileData.id}`);
                }}
              >
                <Receipt className="h-3.5 w-3.5" />
                <span>Split Bill</span>
              </Button>
            </div>
          </div>
        </div>
      )}
    </Sheet>
  );
}
