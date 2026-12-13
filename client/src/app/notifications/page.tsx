'use client';

import React, { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Bell,
  BellDot,
  Check,
  CheckCheck,
  CheckCircle2,
  Handshake,
  Receipt,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ListRowsSkeleton } from '@/components/ui/Skeletons';
import Sheet from '@/components/ui/Sheet';
import { showToast } from '@/components/feedback/Toast';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { groupApi, notificationApi } from '@/lib/api';
import { triggerDataRefresh, useDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

type NotificationFilter = 'all' | 'unread';

interface NotificationRecord {
  id: string;
  type: string;
  title?: string | null;
  message: string;
  isRead: boolean;
  createdAt: string;
  data?: {
    groupId?: string;
    requesterId?: string;
    friendshipId?: string;
    settlementId?: string;
    expenseId?: string;
  } | null;
}

interface NotificationsPayload {
  notifications: NotificationRecord[];
  unreadCount: number;
}

function formatNotifTimestamp(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return '';
  const diffSecs = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSecs < 60) return 'Just now';
  const mins = Math.floor(diffSecs / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function resolveNotificationTarget(item: NotificationRecord): string | null {
  if (item.data?.groupId) return routes.groupDetail(item.data.groupId);
  if (item.data?.expenseId && !item.type?.includes('DELETED')) {
    return routes.expenseDetail(item.data.expenseId);
  }
  if (item.type === 'FRIEND_REQUEST') return `${routes.friends}?tab=incoming`;
  if (item.type?.includes('FRIEND')) return routes.friends;
  if (item.type?.includes('SETTLEMENT')) return routes.settlements;
  if (item.type?.includes('EXPENSE')) return routes.expenses;
  if (item.type?.includes('BUDGET')) return routes.budgets;
  if (item.type?.includes('RECURRING')) return routes.recurring;
  if (item.type?.includes('GROUP')) return routes.groups;
  return null;
}

function renderNotifBadge(type: string) {
  if (type === 'FRIEND_REQUEST') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399]">
        <UserPlus className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'SETTLEMENT_CONFIRMED') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/12 border border-[#10B981]/30 text-[#34D399]">
        <CheckCircle2 className="h-4 w-4" />
      </span>
    );
  }
  if (type.includes('SETTLEMENT')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBBF24]/12 border border-[#FBBF24]/30 text-[#FBBF24]">
        <Handshake className="h-4 w-4" />
      </span>
    );
  }
  if (type.includes('GROUP')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#818CF8]/12 border border-[#818CF8]/30 text-[#818CF8]">
        <Users className="h-4 w-4" />
      </span>
    );
  }
  if (type.includes('BUDGET')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/30 text-[#FB7185]">
        <AlertTriangle className="h-4 w-4" />
      </span>
    );
  }
  if (type.includes('EXPENSE') || type.includes('RECURRING')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBBF24]/12 border border-[#FBBF24]/30 text-[#FBBF24]">
        <Receipt className="h-4 w-4" />
      </span>
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] border border-white/[0.10] text-[#A1A1AA]">
      <Bell className="h-4 w-4" />
    </span>
  );
}

export default function NotificationsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, profile, loading: authLoading } = useAuth();

  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [clearSheetOpen, setClearSheetOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);

  const profileId = profile?.id;
  const queryKey = useMemo(
    () => ['notifications', profileId] as const,
    [profileId],
  );

  const notificationsQuery = useQuery<NotificationsPayload>({
    queryKey,
    enabled: Boolean(profileId),
    queryFn: async () => {
      const res = await notificationApi.list(100);
      const data = res.data?.data;
      const list = Array.isArray(data?.notifications)
        ? (data.notifications as NotificationRecord[])
        : [];
      const unreadCount =
        typeof data?.unreadCount === 'number'
          ? data.unreadCount
          : list.filter((n) => !n.isRead).length;
      return { notifications: list, unreadCount };
    },
  });

  useDataRefresh(
    useCallback(() => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    }, [queryClient]),
  );

  const notifications = useMemo(
    () => notificationsQuery.data?.notifications ?? [],
    [notificationsQuery.data?.notifications],
  );
  const unreadCount = useMemo(
    () =>
      notificationsQuery.data?.unreadCount ??
      notifications.filter((n) => !n.isRead).length,
    [notificationsQuery.data?.unreadCount, notifications],
  );

  const filteredNotifications = useMemo(() => {
    if (filter === 'unread') {
      return notifications.filter((n) => !n.isRead);
    }
    return notifications;
  }, [notifications, filter]);

  const updateCache = (
    updater: (prev: NotificationsPayload) => NotificationsPayload,
  ) => {
    queryClient.setQueryData<NotificationsPayload>(queryKey, (prev) =>
      updater(prev ?? { notifications: [], unreadCount: 0 }),
    );
  };

  const handleMarkAsRead = async (item: NotificationRecord) => {
    if (item.isRead) return;
    const prev = queryClient.getQueryData<NotificationsPayload>(queryKey);
    updateCache((cur) => ({
      notifications: cur.notifications.map((n) =>
        n.id === item.id ? { ...n, isRead: true } : n,
      ),
      unreadCount: Math.max(0, cur.unreadCount - 1),
    }));

    try {
      await notificationApi.markRead(item.id);
      await invalidateAppQueries([['header-notifications']]);
    } catch {
      if (prev) queryClient.setQueryData(queryKey, prev);
    }
  };

  const handleMarkAllRead = async () => {
    const prev = queryClient.getQueryData<NotificationsPayload>(queryKey);
    setMarkingAll(true);
    updateCache((cur) => ({
      notifications: cur.notifications.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    }));

    try {
      await notificationApi.markAllRead();
      showToast('All notifications marked as read.', 'success');
      triggerDataRefresh({ type: 'notification' });
      await invalidateAppQueries([['notifications'], ['header-notifications']]);
    } catch {
      if (prev) queryClient.setQueryData(queryKey, prev);
      showToast('Could not mark notifications as read.', 'error');
    } finally {
      setMarkingAll(false);
    }
  };

  const handleDelete = async (
    e: React.MouseEvent,
    item: NotificationRecord,
  ) => {
    e.stopPropagation();
    const prev = queryClient.getQueryData<NotificationsPayload>(queryKey);
    setBusyId(item.id);
    updateCache((cur) => ({
      notifications: cur.notifications.filter((n) => n.id !== item.id),
      unreadCount: !item.isRead
        ? Math.max(0, cur.unreadCount - 1)
        : cur.unreadCount,
    }));

    try {
      await notificationApi.delete(item.id);
      showToast('Notification removed.', 'info');
      triggerDataRefresh({ type: 'notification' });
      await invalidateAppQueries([['notifications'], ['header-notifications']]);
    } catch {
      if (prev) queryClient.setQueryData(queryKey, prev);
      showToast('Failed to remove notification.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleClearAll = async () => {
    const prev = queryClient.getQueryData<NotificationsPayload>(queryKey);
    setClearingAll(true);
    updateCache(() => ({ notifications: [], unreadCount: 0 }));

    try {
      await notificationApi.clear();
      setClearSheetOpen(false);
      showToast('All notifications cleared.', 'info');
      triggerDataRefresh({ type: 'notification' });
      await invalidateAppQueries([['notifications'], ['header-notifications']]);
    } catch {
      if (prev) queryClient.setQueryData(queryKey, prev);
      showToast('Failed to clear notifications.', 'error');
    } finally {
      setClearingAll(false);
    }
  };

  const handleApproveJoin = async (
    e: React.MouseEvent,
    item: NotificationRecord,
  ) => {
    e.stopPropagation();
    if (!item.data?.groupId || !item.data?.requesterId) return;

    setBusyId(item.id);
    try {
      await groupApi.addMember(item.data.groupId, {
        userId: item.data.requesterId,
      });
      await notificationApi.markRead(item.id);
      updateCache((cur) => ({
        notifications: cur.notifications.map((n) =>
          n.id === item.id
            ? {
                ...n,
                isRead: true,
                message: n.message.includes('(Approved)')
                  ? n.message
                  : `${n.message} (Approved)`,
              }
            : n,
        ),
        unreadCount: !item.isRead
          ? Math.max(0, cur.unreadCount - 1)
          : cur.unreadCount,
      }));
      showToast('Member request approved.', 'success');
      triggerDataRefresh({ type: 'group' });
      await invalidateAppQueries([
        ['notifications'],
        ['header-notifications'],
        ['groups'],
        ['group', item.data.groupId],
      ]);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Unable to approve member request.';
      showToast(msg, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeclineJoin = async (
    e: React.MouseEvent,
    item: NotificationRecord,
  ) => {
    e.stopPropagation();
    setBusyId(item.id);
    try {
      await notificationApi.markRead(item.id);
      updateCache((cur) => ({
        notifications: cur.notifications.map((n) =>
          n.id === item.id
            ? {
                ...n,
                isRead: true,
                message: n.message.includes('(Declined)')
                  ? n.message
                  : `${n.message} (Declined)`,
              }
            : n,
        ),
        unreadCount: !item.isRead
          ? Math.max(0, cur.unreadCount - 1)
          : cur.unreadCount,
      }));
      showToast('Join request declined.', 'info');
      triggerDataRefresh({ type: 'notification' });
      await invalidateAppQueries([['notifications'], ['header-notifications']]);
    } catch {
      showToast('Unable to update notification.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleActionClick = async (item: NotificationRecord) => {
    await handleMarkAsRead(item);
    const target = resolveNotificationTarget(item);
    if (target) router.push(target);
  };

  const filterOptions = useMemo(
    () => [
      { value: 'all' as const, label: 'All', icon: <Bell className="h-3.5 w-3.5" /> },
      {
        value: 'unread' as const,
        label: 'Unread',
        icon: <BellDot className="h-3.5 w-3.5" />,
        badge: unreadCount > 0 ? unreadCount : undefined,
      },
    ],
    [unreadCount],
  );

  const isBooting = authLoading || (Boolean(user) && !profileId);
  const isLoading = isBooting || notificationsQuery.isLoading;

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          title="Notifications"
          subtitle="Friend requests, group join approvals, and settlement alerts"
          badge={
            unreadCount > 0 ? (
              <Badge variant="emerald">{unreadCount} unread</Badge>
            ) : undefined
          }
          actions={
            <>
              <HeaderActionButton
                icon={CheckCheck}
                label="Mark All Read"
                variant="secondary"
                hideLabelOnMobile
                onClick={() => void handleMarkAllRead()}
                disabled={unreadCount === 0 || markingAll}
              />
              <HeaderActionButton
                icon={Trash2}
                label="Clear"
                variant="destructive"
                hideLabelOnMobile
                onClick={() => setClearSheetOpen(true)}
                disabled={notifications.length === 0 || clearingAll}
              />
            </>
          }
        />

        <SegmentedControl
          options={filterOptions}
          value={filter}
          onChange={setFilter}
          size="sm"
          fullWidthOnMobile
          aria-label="Filter notifications"
        />

        {isLoading ? (
          <ListRowsSkeleton rows={5} />
        ) : notificationsQuery.isError ? (
          <ErrorState
            title="Unable to load notifications"
            message="Could not fetch your latest alerts. Please retry."
            onRetry={() => void notificationsQuery.refetch()}
            retrying={notificationsQuery.isFetching}
          />
        ) : filteredNotifications.length === 0 ? (
          <EmptyState
            tone={filter === 'unread' ? 'emerald' : 'neutral'}
            icon={filter === 'unread' ? CheckCircle2 : Bell}
            title={
              filter === 'unread'
                ? "You're all caught up"
                : 'No notifications yet'
            }
            description={
              filter === 'unread'
                ? 'No unread notifications right now. Switch to All to review past activity.'
                : 'Friend requests, settlement confirmations, and group updates will appear here.'
            }
            actionLabel={filter === 'unread' && notifications.length > 0 ? 'Show All' : undefined}
            onAction={
              filter === 'unread' && notifications.length > 0
                ? () => setFilter('all')
                : undefined
            }
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="divide-y divide-white/[0.07]">
              {filteredNotifications.map((item) => {
                const isJoinRequest =
                  item.type === 'GROUP_INVITE' &&
                  Boolean(item.data?.groupId) &&
                  Boolean(item.data?.requesterId) &&
                  !item.message.includes('(Approved)') &&
                  !item.message.includes('(Declined)');
                const isBusy = busyId === item.id;

                return (
                  <div
                    key={item.id}
                    className={cn(
                      'flex items-start sm:items-center justify-between gap-3 px-3.5 py-3.5 sm:px-4 transition-colors',
                      !item.isRead
                        ? 'bg-[#10B981]/[0.04] hover:bg-[#10B981]/[0.07]'
                        : 'hover:bg-white/[0.025]',
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => void handleActionClick(item)}
                      className="flex items-start gap-3 min-w-0 flex-1 text-left cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#10B981]/50"
                    >
                      {renderNotifBadge(item.type)}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={cn(
                              'text-[13.5px] sm:text-sm truncate',
                              item.isRead
                                ? 'font-medium text-[#F5F5F7]'
                                : 'font-semibold text-[#F5F5F7]',
                            )}
                          >
                            {item.title || 'Notification'}
                          </span>
                          {!item.isRead ? (
                            <span
                              className="h-2 w-2 rounded-full bg-[#10B981] shrink-0 shadow-[0_0_8px_rgba(16,185,129,0.75)]"
                              aria-label="Unread notification"
                            />
                          ) : null}
                        </div>

                        <p className="mt-0.5 text-xs text-[#A1A1AA] line-clamp-2 leading-relaxed">
                          {item.message}
                        </p>

                        <div className="mt-1 text-[11px] text-[#71717A] tabular-nums">
                          {formatNotifTimestamp(item.createdAt)}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5 sm:pt-0">
                      {isJoinRequest ? (
                        <>
                          <Button
                            type="button"
                            variant="primary"
                            size="xs"
                            disabled={isBusy}
                            onClick={(e) => void handleApproveJoin(e, item)}
                            aria-label="Approve group join request"
                            title="Approve"
                            className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-2.5 rounded-full shrink-0"
                          >
                            <Check className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden sm:inline">Approve</span>
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            size="xs"
                            disabled={isBusy}
                            onClick={(e) => void handleDeclineJoin(e, item)}
                            aria-label="Decline group join request"
                            title="Decline"
                            className="h-8 w-8 px-0 sm:h-8 sm:w-auto sm:px-2.5 rounded-full shrink-0 hover:text-[#FB7185] hover:border-[#FB7185]/40"
                          >
                            <X className="h-3.5 w-3.5 shrink-0" />
                            <span className="hidden sm:inline">Decline</span>
                          </Button>
                        </>
                      ) : null}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={(e) => void handleDelete(e, item)}
                        aria-label="Delete notification"
                        title="Delete"
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-[#71717A] hover:text-[#FB7185] hover:bg-[#FB7185]/12 transition-colors cursor-pointer disabled:opacity-45"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}
      </div>

      {/* Clear All Confirmation Sheet */}
      <Sheet
        open={clearSheetOpen}
        onClose={() => {
          if (!clearingAll) setClearSheetOpen(false);
        }}
        title="Clear all notifications?"
        subtitle="Permanently remove all alerts from your history"
        maxWidth={420}
      >
        <div className="space-y-4 pb-1">
          <div className="flex items-start gap-3 rounded-xl bg-[#FB7185]/[0.08] border border-[#FB7185]/25 p-3.5">
            <AlertTriangle className="h-4 w-4 text-[#FB7185] shrink-0 mt-0.5" />
            <p className="text-xs sm:text-[13px] text-[#A1A1AA] leading-relaxed">
              This will permanently remove all{' '}
              <strong className="text-[#F5F5F7] tabular-nums">
                {notifications.length}
              </strong>{' '}
              notifications from your inbox. This cannot be undone.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={clearingAll}
              onClick={() => setClearSheetOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={clearingAll}
              onClick={() => void handleClearAll()}
            >
              Clear All
            </Button>
          </div>
        </div>
      </Sheet>
    </AppLayout>
  );
}
