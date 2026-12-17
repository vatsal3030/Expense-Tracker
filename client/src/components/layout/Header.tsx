'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Bell,
  CheckCheck,
  CheckCircle2,
  Receipt,
  Users,
  AlertTriangle,
  Settings,
  BarChart3,
  Shield,
  LogOut,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/providers/AuthProvider';
import { notificationApi, groupApi } from '@/lib/api';
import { useDataRefresh } from '@/lib/events';
import { resolveNotificationHref } from '@/lib/notifications';
import { routes } from '@/lib/routes';
import BrandLogo from '@/components/brand/BrandLogo';
import UserAvatar from '@/components/common/UserAvatar';
import GlobalSearchModal from '@/components/search/GlobalSearchModal';
import { showToast } from '@/components/feedback/Toast';
import { cn } from '@/lib/utils';

export interface HeaderProps {
  onMenuToggle?: () => void;
  drawerWidth?: number;
}

interface HeaderNotification {
  id: string;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
  type: string;
  data?: {
    groupId?: string;
    expenseId?: string;
    settlementId?: string;
    requesterId?: string;
    url?: string;
    href?: string;
    actionUrl?: string;
  };
  actionUrl: string;
}

function formatTimeAgo(dateString: string): string {
  const date = new Date(dateString);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'Just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

export default function Header({ onMenuToggle: _onMenuToggle }: HeaderProps) {
  const { user, profile, signOut } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const queryKey = ['header-notifications', profile?.id] as const;

  const { data: notifications = [] } = useQuery<HeaderNotification[]>({
    queryKey,
    enabled: Boolean(profile?.id),
    staleTime: 30_000,
    queryFn: async () => {
      const res = await notificationApi.list(20);
      const serverNotifs = res.data?.data?.notifications;
      if (!Array.isArray(serverNotifs)) return [];
      return serverNotifs.map((n: Record<string, unknown>) => {
        const data = (n.data ?? undefined) as HeaderNotification['data'];
        const type = String(n.type ?? 'GENERAL');
        return {
          id: String(n.id),
          title: String(n.title ?? 'Notification'),
          message: String(n.message ?? ''),
          time: n.createdAt ? formatTimeAgo(String(n.createdAt)) : '',
          isRead: Boolean(n.isRead),
          type,
          data,
          actionUrl: resolveNotificationHref({
            type,
            actionUrl: typeof n.actionUrl === 'string' ? n.actionUrl : undefined,
            url: typeof n.url === 'string' ? n.url : undefined,
            link: typeof n.link === 'string' ? n.link : undefined,
            data,
          }),
        };
      });
    },
  });

  useDataRefresh(() => {
    void queryClient.invalidateQueries({ queryKey });
  });

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setNotifOpen(false);
        setProfileOpen(false);
      } else if (
        (e.key === 'n' || e.key === 'e') &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
        if (
          tag !== 'input' &&
          tag !== 'textarea' &&
          !(e.target as HTMLElement)?.isContentEditable
        ) {
          e.preventDefault();
          router.push(routes.expenseNew);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router]);

  useEffect(() => {
    if (!notifOpen && !profileOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifOpen && notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (profileOpen && profileRef.current && !profileRef.current.contains(target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [notifOpen, profileOpen]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const displayName =
    profile?.name || user?.email?.split('@')[0] || 'Account';
  const displayEmail = profile?.email || user?.email || '';

  const updateLocalNotifications = (
    updater: (prev: HeaderNotification[]) => HeaderNotification[],
  ) => {
    queryClient.setQueryData<HeaderNotification[]>(queryKey, (prev) =>
      updater(prev ?? []),
    );
  };

  const handleMarkAllRead = async () => {
    updateLocalNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await notificationApi.markAllRead();
    } catch {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  const handleClearNotifs = async () => {
    updateLocalNotifications(() => []);
    setNotifOpen(false);
    try {
      await notificationApi.clear();
    } catch {
      void queryClient.invalidateQueries({ queryKey });
    }
  };

  const handleNotifClick = (item: HeaderNotification) => {
    updateLocalNotifications((prev) =>
      prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n)),
    );
    setNotifOpen(false);
    if (!item.isRead) {
      void notificationApi.markRead(item.id).catch(() => {
        // Non-critical read marker failure
      });
    }
    router.push(resolveNotificationHref(item));
  };

  const handleApproveJoin = async (
    e: React.MouseEvent,
    item: HeaderNotification,
  ) => {
    e.stopPropagation();
    try {
      if (item.data?.groupId && item.data?.requesterId) {
        await groupApi.addMember(item.data.groupId, {
          userId: item.data.requesterId,
        });
      }
      await notificationApi.markRead(item.id);
      updateLocalNotifications((prev) =>
        prev.map((n) =>
          n.id === item.id
            ? { ...n, isRead: true, message: `${n.message} (Approved)` }
            : n,
        ),
      );
      showToast('Member request approved', 'success');
    } catch {
      showToast('Unable to approve member request', 'error');
    }
  };

  const handleRejectJoin = async (
    e: React.MouseEvent,
    item: HeaderNotification,
  ) => {
    e.stopPropagation();
    try {
      await notificationApi.markRead(item.id);
      updateLocalNotifications((prev) =>
        prev.map((n) =>
          n.id === item.id
            ? { ...n, isRead: true, message: `${n.message} (Declined)` }
            : n,
        ),
      );
    } catch {
      showToast('Unable to update notification', 'error');
    }
  };

  const handleLogout = async () => {
    setProfileOpen(false);
    await signOut();
    router.replace(routes.auth.login);
  };

  const renderNotifIcon = (type: string) => {
    if (type.includes('SETTLEMENT')) {
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#10B981]/15 text-[#34D399]">
          <CheckCircle2 className="h-4 w-4" />
        </div>
      );
    }
    if (type.includes('GROUP')) {
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#818CF8]/15 text-[#818CF8]">
          <Users className="h-4 w-4" />
        </div>
      );
    }
    if (type.includes('BUDGET')) {
      return (
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FBBF24]/15 text-[#FBBF24]">
          <AlertTriangle className="h-4 w-4" />
        </div>
      );
    }
    return (
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[#E4E4E7]">
        <Receipt className="h-4 w-4" />
      </div>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-[#060608]/88 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="h-full max-w-[1220px] mx-auto px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          {/* Mobile Brand Mark (no duplicate hamburger menu — Bottom Nav owns mobile nav) */}
          <div className="flex items-center md:hidden">
            <BrandLogo size="sm" showText={true} asLink={true} href={routes.dashboard} />
          </div>

          {/* Desktop Command Search Trigger */}
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className={cn(
              'hidden md:flex items-center justify-between gap-3 h-10 w-full max-w-md px-3.5 rounded-full',
              'bg-[#0D0D10] border border-white/[0.09] hover:border-white/[0.18] transition-colors cursor-pointer text-left',
            )}
          >
            <span className="flex items-center gap-2.5 text-[13px] text-[#71717A] truncate">
              <Search className="h-4 w-4 text-[#71717A] shrink-0" />
              <span>Search expenses, groups...</span>
            </span>
            <kbd className="inline-flex items-center gap-0.5 rounded-md border border-white/[0.12] bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-mono text-[#A1A1AA]">
              ⌘K
            </kbd>
          </button>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Mobile Search Button */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search expenses, groups, friends"
              className="flex md:hidden h-9 w-9 items-center justify-center rounded-xl bg-[#0D0D10] border border-white/[0.09] text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Desktop Quick Expense Button */}
            <Link
              href={routes.expenseNew}
              className="hidden sm:inline-flex md:hidden items-center gap-1.5 h-9 px-3 rounded-xl bg-[#10B981]/15 border border-[#10B981]/35 text-[#34D399] text-xs font-semibold hover:bg-[#10B981]/22 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Expense</span>
            </Link>

            {/* Notifications Menu */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  setNotifOpen((prev) => !prev);
                }}
                aria-label="Open notifications"
                aria-expanded={notifOpen}
                className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-[#0D0D10] border border-white/[0.09] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.18] transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 ? (
                  <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#10B981] px-1 text-[10px] font-bold text-[#04110B] tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                ) : null}
              </button>

              {notifOpen ? (
                <div className="fixed top-[68px] inset-x-3 sm:inset-x-auto sm:absolute sm:right-0 sm:top-auto sm:mt-2 w-auto sm:w-[376px] max-w-[calc(100vw-24px)] rounded-xl bg-[#101014] border border-white/[0.12] shadow-[0_24px_48px_-8px_rgba(0,0,0,0.85)] overflow-hidden z-50">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-white/[0.08]">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#F5F5F7]">
                        Notifications
                      </span>
                      {unreadCount > 0 ? (
                        <span className="rounded-full bg-[#10B981]/15 border border-[#10B981]/30 px-2 py-0.5 text-[10px] font-semibold text-[#34D399] tabular-nums">
                          {unreadCount} new
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={handleMarkAllRead}
                      title="Mark all as read"
                      aria-label="Mark all notifications as read"
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      <CheckCheck className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-white/[0.06]">
                    {notifications.length === 0 ? (
                      <div className="py-8 px-4 text-center text-xs text-[#71717A]">
                        All caught up. No pending notifications.
                      </div>
                    ) : (
                      notifications.map((item) => (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          onClick={() => handleNotifClick(item)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleNotifClick(item);
                          }}
                          className={cn(
                            'flex items-start gap-3 px-4 py-3 text-left transition-colors cursor-pointer hover:bg-white/[0.04]',
                            !item.isRead && 'bg-[#10B981]/[0.05]',
                          )}
                        >
                          {renderNotifIcon(item.type)}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={cn(
                                  'text-xs truncate',
                                  item.isRead
                                    ? 'font-medium text-[#E4E4E7]'
                                    : 'font-semibold text-[#F5F5F7]',
                                )}
                              >
                                {item.title}
                              </span>
                              <span className="text-[10px] text-[#71717A] tabular-nums shrink-0">
                                {item.time}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11.5px] text-[#A1A1AA] leading-snug line-clamp-2">
                              {item.message}
                            </p>
                            {item.type === 'GROUP_INVITE' &&
                            !item.isRead &&
                            item.data?.groupId ? (
                              <div className="mt-2 flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={(e) => handleApproveJoin(e, item)}
                                  className="rounded-lg bg-[#10B981] px-2.5 py-1 text-[11px] font-semibold text-[#04110B] hover:bg-[#34D399] cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => handleRejectJoin(e, item)}
                                  className="rounded-lg border border-white/[0.14] px-2.5 py-1 text-[11px] font-medium text-[#A1A1AA] hover:text-[#F5F5F7] cursor-pointer"
                                >
                                  Decline
                                </button>
                              </div>
                            ) : null}
                          </div>
                          {!item.isRead ? (
                            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-[#10B981] shrink-0" />
                          ) : null}
                        </div>
                      ))
                    )}
                  </div>

                  <div className="p-2.5 border-t border-white/[0.08] space-y-1.5 bg-[#0B0B0E]">
                    <Link
                      href={routes.notifications}
                      onClick={() => setNotifOpen(false)}
                      className="flex h-8 w-full items-center justify-center rounded-lg bg-[#10B981] text-[#04110B] text-xs font-semibold hover:bg-[#34D399] transition-colors"
                    >
                      View All Notifications
                    </Link>
                    {notifications.length > 0 ? (
                      <button
                        type="button"
                        onClick={handleClearNotifs}
                        className="w-full py-1 text-[11px] font-medium text-[#71717A] hover:text-[#A1A1AA] transition-colors cursor-pointer"
                      >
                        Clear all notifications
                      </button>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </div>

            {/* User Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                data-tour="fairscore-badge"
                onClick={() => {
                  setNotifOpen(false);
                  setProfileOpen((prev) => !prev);
                }}
                aria-label="Open account menu"
                aria-expanded={profileOpen}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#141418] border border-white/[0.14] hover:border-[#10B981]/50 transition-colors cursor-pointer overflow-hidden"
              >
                <UserAvatar
                  name={displayName}
                  avatarUrl={
                    profile?.avatarUrl ||
                    (user?.user_metadata?.avatar_url as string | undefined)
                  }
                  size="md"
                  className="h-9 w-9 border-0"
                />
              </button>

              {profileOpen ? (
                <div className="absolute right-0 mt-2 w-60 rounded-xl bg-[#101014] border border-white/[0.12] shadow-[0_24px_48px_-8px_rgba(0,0,0,0.85)] overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-white/[0.08]">
                    <div className="text-sm font-semibold text-[#F5F5F7] truncate">
                      {displayName}
                    </div>
                    {displayEmail ? (
                      <div className="text-[11px] text-[#71717A] truncate">
                        {displayEmail}
                      </div>
                    ) : null}
                  </div>

                  <div className="p-1.5 space-y-0.5">
                    <Link
                      href={routes.settings()}
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#E4E4E7] hover:bg-white/[0.06] transition-colors"
                    >
                      <Settings className="h-4 w-4 text-[#71717A]" />
                      <span>Settings & UPI</span>
                    </Link>

                    <Link
                      href={routes.reports}
                      onClick={() => setProfileOpen(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#E4E4E7] hover:bg-white/[0.06] transition-colors"
                    >
                      <BarChart3 className="h-4 w-4 text-[#71717A]" />
                      <span>Reports & Exports</span>
                    </Link>

                    {profile?.isAdmin ? (
                      <Link
                        href="/admin"
                        onClick={() => setProfileOpen(false)}
                        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium text-[#E4E4E7] hover:bg-white/[0.06] transition-colors"
                      >
                        <Shield className="h-4 w-4 text-[#71717A]" />
                        <span>Admin Console</span>
                      </Link>
                    ) : null}
                  </div>

                  <div className="p-1.5 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold text-[#FB7185] hover:bg-[#FB7185]/10 transition-colors cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
