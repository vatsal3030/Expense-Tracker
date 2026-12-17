'use client';

import React from 'react';
import { Check, Clock, Inbox, X } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ListRow } from '@/components/ui/ListRow';
import { EmptyState } from '@/components/ui/EmptyState';
import { FriendAvatar } from './FriendAvatar';
import { cn } from '@/lib/utils';
import {
  formatFriendName,
  formatFriendSubtitle,
  type FriendRequestItem,
} from './friendTypes';

export interface FriendRequestsTabProps {
  mode: 'incoming' | 'sent';
  requests: FriendRequestItem[];
  busyId?: string | null;
  highlightId?: string | null;
  onAccept: (id: string) => void;
  onDeclineOrCancel: (id: string, isSent: boolean) => void;
  onOpenAdd: () => void;
}

export function FriendRequestsTab({
  mode,
  requests,
  busyId,
  highlightId,
  onAccept,
  onDeclineOrCancel,
  onOpenAdd,
}: FriendRequestsTabProps) {
  const isIncoming = mode === 'incoming';

  if (requests.length === 0) {
    return isIncoming ? (
      <EmptyState
        tone="neutral"
        icon={Inbox}
        title="No incoming friend requests"
        description="When someone sends you a connection request or scans your QR, you can accept or decline it here."
        actionLabel="Add Friend"
        onAction={onOpenAdd}
      />
    ) : (
      <EmptyState
        tone="neutral"
        icon={Clock}
        title="No active outgoing requests"
        description="Invitations you send by email, phone, or search will appear here until accepted."
        actionLabel="Send an Invite"
        onAction={onOpenAdd}
      />
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="divide-y divide-[#394145]/75">
        {requests.map((req) => {
          const person = isIncoming ? req.user : req.friend;
          const isHighlighted = Boolean(
            highlightId && (req.id === highlightId || person?.id === highlightId),
          );
          const displayName = formatFriendName(person?.name);
          const subtitle = formatFriendSubtitle(
            person?.email,
            isIncoming ? 'Wants to connect on Owino' : 'Invited user',
          );
          const dateStr = req.createdAt
            ? new Date(req.createdAt).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
              })
            : null;
          const isBusy = busyId === req.id;

          return (
            <ListRow
              key={req.id}
              accent={isIncoming ? 'emerald' : 'amber'}
              className={cn(
                isHighlighted && 'bg-[#10B981]/10 ring-1 ring-inset ring-[#10B981]/50',
              )}
              leading={
                <FriendAvatar
                  name={person?.name}
                  avatarUrl={person?.avatarUrl}
                  tone={isIncoming ? 'emerald' : 'amber'}
                />
              }
              title={displayName}
              badges={
                !isIncoming ? <Badge variant="amber">Pending</Badge> : undefined
              }
              subtitle={dateStr ? `${subtitle} · ${dateStr}` : subtitle}
              trailing={
                isIncoming ? (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="primary"
                      size="xs"
                      disabled={isBusy}
                      onClick={() => onAccept(req.id)}
                      aria-label={`Accept friend request from ${displayName}`}
                      title="Accept"
                      className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-3 rounded-full shrink-0"
                    >
                      <Check className="h-3.5 w-3.5 shrink-0" />
                      <span className="hidden sm:inline">Accept</span>
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="xs"
                      disabled={isBusy}
                      onClick={() => onDeclineOrCancel(req.id, false)}
                      aria-label={`Decline friend request from ${displayName}`}
                      title="Decline"
                      className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-3 rounded-full shrink-0"
                    >
                      <X className="h-3.5 w-3.5 shrink-0" />
                      <span className="hidden sm:inline">Decline</span>
                    </Button>
                  </div>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    size="xs"
                    disabled={isBusy}
                    onClick={() => onDeclineOrCancel(req.id, true)}
                    aria-label={`Cancel request to ${displayName}`}
                    title="Cancel request"
                    className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-3 rounded-full shrink-0 hover:text-[#FB7185] hover:border-[#FB7185]/40"
                  >
                    <X className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden sm:inline">Cancel</span>
                  </Button>
                )
              }
            />
          );
        })}
      </div>
    </Card>
  );
}
