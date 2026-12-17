'use client';

import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  MessageCircle,
  QrCode,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { cn, formatINR } from '@/lib/utils';
import { FriendAvatar } from './FriendAvatar';
import {
  formatFriendName,
  formatFriendSubtitle,
  type FriendBalanceInfo,
  type FriendListItem,
} from './friendTypes';

export interface FriendsListTabProps {
  friends: FriendListItem[];
  balanceMap: Map<string, FriendBalanceInfo>;
  highlightId?: string | null;
  onSelectFriend: (item: FriendListItem) => void;
  onSettleFriend: (item: FriendListItem, amount: number, balance?: FriendBalanceInfo) => void;
  onRemindFriend: (item: FriendListItem, amount: number) => void;
  onInviteFriend: (item: FriendListItem) => void;
  onOpenAdd: () => void;
}

export function FriendsListTab({
  friends,
  balanceMap,
  highlightId,
  onSelectFriend,
  onSettleFriend,
  onRemindFriend,
  onInviteFriend,
  onOpenAdd,
}: FriendsListTabProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredFriends = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? friends.filter(
          (f) =>
            f.friend?.name?.toLowerCase().includes(q) ||
            f.friend?.email?.toLowerCase().includes(q),
        )
      : friends;

    // Sort open balances first (largest absolute net balance first), then alphabetically
    return [...list].sort((a, b) => {
      const aNet = Math.abs(balanceMap.get(a.friend?.id)?.net ?? 0);
      const bNet = Math.abs(balanceMap.get(b.friend?.id)?.net ?? 0);
      if (aNet > 0.01 && bNet <= 0.01) return -1;
      if (aNet <= 0.01 && bNet > 0.01) return 1;
      if (Math.abs(aNet - bNet) > 0.01) return bNet - aNet;
      return (a.friend?.name || '').localeCompare(b.friend?.name || '');
    });
  }, [friends, searchQuery, balanceMap]);

  if (friends.length === 0) {
    return (
      <EmptyState
        icon={Users}
        title="No friends added yet"
        description="Add friends by email, phone, or QR invite to split expenses and settle balances in one tap."
        actionLabel="Add Your First Friend"
        onAction={onOpenAdd}
      />
    );
  }

  return (
    <div className="space-y-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="w-full sm:max-w-xs">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter friends by name or email..."
            aria-label="Filter friends"
            leadingIcon={<Search className="h-4 w-4" />}
            containerClassName="h-10"
            trailingElement={
              searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear filter"
                  className="p-1 text-[#778187] hover:text-[#F3F4F6] transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : null
            }
          />
        </div>

        <span className="text-xs text-[#778187] tabular-nums px-1">
          {filteredFriends.length} of {friends.length}{' '}
          {friends.length === 1 ? 'friend' : 'friends'}
        </span>
      </div>

      {filteredFriends.length === 0 ? (
        <EmptyState
          compact
          tone="neutral"
          icon={Search}
          title="No matching friends"
          description="Try searching with a different name or email address."
          actionLabel="Clear Search"
          onAction={() => setSearchQuery('')}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="divide-y divide-white/[0.07]">
            {filteredFriends.map((item) => {
              const friend = item.friend;
              const displayName = formatFriendName(friend?.name);
              const subtitle = formatFriendSubtitle(friend?.email);
              const balanceInfo = friend?.id ? balanceMap.get(friend.id) : undefined;
              const net = balanceInfo?.net ?? 0;
              const isOwedToMe = net > 0.01;
              const iOwe = net < -0.01;
              const absNet = Math.abs(net);
              const isHighlighted = Boolean(
                highlightId && (item.friendshipId === highlightId || friend?.id === highlightId),
              );

              return (
                <ListRow
                  key={item.friendshipId || friend?.id}
                  accent={isOwedToMe ? 'emerald' : iOwe ? 'rose' : 'default'}
                  className={cn(
                    'hover:bg-white/[0.025] transition-colors',
                    isHighlighted && 'bg-[#10B981]/10 ring-1 ring-inset ring-[#10B981]/50',
                  )}
                  leading={
                    <button
                      type="button"
                      onClick={() => onSelectFriend(item)}
                      aria-label={`View ${displayName} details`}
                      className="block rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]/60"
                    >
                      <FriendAvatar
                        name={friend?.name}
                        avatarUrl={friend?.avatarUrl}
                        tone={isOwedToMe ? 'emerald' : iOwe ? 'rose' : 'default'}
                      />
                    </button>
                  }
                  title={
                    <button
                      type="button"
                      onClick={() => onSelectFriend(item)}
                      className="text-left max-w-full truncate font-medium text-[#F3F4F6] hover:text-[#34D399] transition-colors cursor-pointer focus-visible:outline-none"
                    >
                      {displayName}
                    </button>
                  }
                  subtitle={subtitle}
                  amount={
                    isOwedToMe
                      ? formatINR(net, { signed: true })
                      : iOwe
                        ? formatINR(net)
                        : 'Settled'
                  }
                  amountTone={
                    isOwedToMe ? 'emerald' : iOwe ? 'rose' : 'muted'
                  }
                  meta={
                    isOwedToMe
                      ? 'Owes you'
                      : iOwe
                        ? 'You owe'
                        : balanceInfo?.groupName || undefined
                  }
                  trailing={
                    <div className="flex items-center gap-1.5 shrink-0">
                      {iOwe ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="xs"
                          onClick={() => onSettleFriend(item, absNet, balanceInfo)}
                          aria-label={`Settle ${formatINR(absNet)} with ${displayName}`}
                          title={`Settle with ${displayName}`}
                          className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-3 rounded-full shrink-0"
                        >
                          <QrCode className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:inline">Settle</span>
                        </Button>
                      ) : isOwedToMe ? (
                        <Button
                          type="button"
                          variant="emerald-outline"
                          size="xs"
                          onClick={() => onRemindFriend(item, absNet)}
                          aria-label={`Remind ${displayName} on WhatsApp`}
                          title={`Remind ${displayName}`}
                          className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-3 rounded-full shrink-0"
                        >
                          <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:inline">Remind</span>
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          onClick={() => onInviteFriend(item)}
                          aria-label={`Invite ${displayName} to group or split`}
                          title={`Invite ${displayName}`}
                          className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-3 rounded-full shrink-0"
                        >
                          <UserPlus className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:inline">Invite</span>
                        </Button>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectFriend(item)}
                        aria-label={`Inspect ${displayName}`}
                        className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#778187] hover:text-[#F3F4F6] hover:bg-white/[0.06] transition-colors cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  }
                />
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
