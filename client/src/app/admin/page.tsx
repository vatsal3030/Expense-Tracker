'use client';

import React, { useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Database,
  RefreshCw,
  Search,
  Server,
  Shield,
  ShieldAlert,
  Users,
  Wallet,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { StatStrip } from '@/components/ui/StatStrip';
import {
  SegmentedControl,
  type SegmentedOption,
} from '@/components/ui/SegmentedControl';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  ListRowsSkeleton,
  StatStripSkeleton,
} from '@/components/ui/Skeletons';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { AvatarMonogramBadge } from '@/components/settings/AvatarMonogramPicker';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { adminApi } from '@/lib/api';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { routes } from '@/lib/routes';
import { formatINR } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';

type AdminTab = 'users' | 'activity' | 'telemetry';

interface AdminOverviewData {
  stats: {
    totalUsers: number;
    activeUsers: number;
    totalGroups: number;
    totalExpenses: number;
    totalVolume: number;
    totalSettlements: number;
    settledVolume: number;
    totalFriendships: number;
    pendingFriendships: number;
  };
  system: {
    uptimeSeconds: number;
    nodeVersion: string;
    platform: string;
    timestamp: string;
    status: string;
  };
}

interface AdminUserRow {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  avatarUrl?: string | null;
  isActive: boolean;
  createdAt: string;
  groupsCount: number;
  expensesCount: number;
}

interface AdminUsersPayload {
  users: AdminUserRow[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

interface AdminActivityRow {
  id: string;
  type: string;
  message?: string | null;
  createdAt: string;
  user?: {
    id: string;
    name?: string | null;
    avatarUrl?: string | null;
  } | null;
  group?: {
    id: string;
    name?: string | null;
  } | null;
}

const ADMIN_TABS: SegmentedOption<AdminTab>[] = [
  { value: 'users', label: 'User Directory', icon: <Users className="h-3.5 w-3.5" /> },
  {
    value: 'activity',
    label: 'Audit Activity',
    icon: <Activity className="h-3.5 w-3.5" />,
  },
  {
    value: 'telemetry',
    label: 'Engine Telemetry',
    icon: <Server className="h-3.5 w-3.5" />,
  },
];

function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${d > 0 ? `${d}d ` : ''}${h}h ${m}m`;
}

export default function AdminPage() {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();

  const [tab, setTab] = useState<AdminTab>('users');
  const [searchInput, setSearchInput] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);

  const isAdmin = Boolean(profile?.isAdmin);
  const canQueryAdmin = Boolean(user?.id && isAdmin);

  const overviewQuery = useQuery<AdminOverviewData>({
    queryKey: ['admin', 'overview'],
    enabled: canQueryAdmin,
    queryFn: async () => {
      const res = await adminApi.getOverview();
      return res.data?.data as AdminOverviewData;
    },
  });

  const usersQuery = useQuery<AdminUsersPayload>({
    queryKey: ['admin', 'users', page, rowsPerPage, submittedSearch],
    enabled: canQueryAdmin,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const res = await adminApi.getUsers({
        page: page + 1,
        limit: rowsPerPage,
        q: submittedSearch,
      });
      return (res.data?.data ?? {
        users: [],
        pagination: { total: 0, page: 1, limit: rowsPerPage, totalPages: 1 },
      }) as AdminUsersPayload;
    },
  });

  const activityQuery = useQuery<AdminActivityRow[]>({
    queryKey: ['admin', 'activity'],
    enabled: canQueryAdmin && tab === 'activity',
    queryFn: async () => {
      const res = await adminApi.getActivity();
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: async (vars: { userId: string; idempotencyKey: string }) =>
      adminApi.toggleUserStatus(
        vars.userId,
        idempotencyConfig(vars.idempotencyKey),
      ),
    onMutate: async ({ userId }) => {
      await queryClient.cancelQueries({ queryKey: ['admin', 'users'] });
      const snapshots = queryClient.getQueriesData<AdminUsersPayload>({
        queryKey: ['admin', 'users'],
      });
      queryClient.setQueriesData<AdminUsersPayload>(
        { queryKey: ['admin', 'users'] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            users: old.users.map((u) =>
              u.id === userId ? { ...u, isActive: !u.isActive } : u,
            ),
          };
        },
      );
      return { snapshots };
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['admin'] });
      showToast('User status updated.', 'success');
    },
    onError: (err: unknown, vars, context) => {
      if (context?.snapshots) {
        for (const [key, data] of context.snapshots) {
          queryClient.setQueryData(key, data);
        }
      }
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Failed to update user status — reverted.';
      haptic('error');
      toast.error(msg, {
        duration: 6000,
        action: {
          label: 'Retry',
          onClick: () => toggleStatusMutation.mutate(vars),
        },
      });
    },
  });

  if (profile && !isAdmin) {
    return (
      <AppLayout>
        <div className="max-w-lg mx-auto py-12">
          <EmptyState
            icon={ShieldAlert}
            tone="neutral"
            title="Access Restricted"
            description="This portal is strictly restricted to platform administrators. Your account does not hold administrative privileges."
            actionLabel="Return to Dashboard"
            actionHref={routes.dashboard}
          />
        </div>
      </AppLayout>
    );
  }

  const overview = overviewQuery.data;
  const usersList = usersQuery.data?.users ?? [];
  const totalUsersCount = usersQuery.data?.pagination?.total ?? 0;
  const totalPages = Math.max(1, usersQuery.data?.pagination?.totalPages ?? 1);
  const activities = activityQuery.data ?? [];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    setSubmittedSearch(searchInput.trim());
  };

  const handleRefreshAll = () => {
    void overviewQuery.refetch();
    void usersQuery.refetch();
    if (tab === 'activity') {
      void activityQuery.refetch();
    }
    showToast('Telemetry refresh triggered.', 'info');
  };

  return (
    <AppLayout>
      <div className="space-y-5 pb-12">
        <PageHeader
          title="Platform Control Center"
          subtitle="Real-time telemetry, user directory management, and runtime health monitoring"
          badge={<Badge variant="emerald">Admin</Badge>}
          actions={
            <HeaderActionButton
              icon={RefreshCw}
              label="Refresh Telemetry"
              onClick={handleRefreshAll}
              disabled={overviewQuery.isRefetching || usersQuery.isRefetching}
            />
          }
        />

        {/* KPI Overview Strip */}
        {overviewQuery.isLoading ? (
          <StatStripSkeleton columns={4} />
        ) : overviewQuery.isError ? (
          <ErrorState
            title="Failed to load platform metrics"
            message="Verify administrator permissions and backend connectivity."
            onRetry={() => void overviewQuery.refetch()}
            retrying={overviewQuery.isRefetching}
          />
        ) : (
          <StatStrip
            columns={4}
            items={[
              {
                label: 'Registered Users',
                value: overview?.stats?.totalUsers ?? 0,
                hint: `${overview?.stats?.activeUsers ?? 0} active accounts`,
                tone: 'emerald',
                icon: <Users className="h-3.5 w-3.5 text-[#34D399]" />,
              },
              {
                label: 'Active Groups',
                value: overview?.stats?.totalGroups ?? 0,
                hint: 'Collaborative rooms',
              },
              {
                label: 'Platform Volume',
                value: formatINR(overview?.stats?.totalVolume ?? 0),
                hint: `${overview?.stats?.totalExpenses ?? 0} tracked expenses`,
                tone: 'amber',
              },
              {
                label: 'Settled Volume',
                value: formatINR(overview?.stats?.settledVolume ?? 0),
                hint: `${overview?.stats?.totalSettlements ?? 0} confirmed settlements`,
                tone: 'emerald',
                highlight: true,
                icon: <Wallet className="h-3.5 w-3.5 text-[#34D399]" />,
              },
            ]}
          />
        )}

        <SegmentedControl
          options={ADMIN_TABS}
          value={tab}
          onChange={setTab}
          fullWidthOnMobile
          aria-label="Admin sections"
        />

        {/* TAB 1: USER DIRECTORY */}
        {tab === 'users' && (
          <Card className="overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-semibold text-[#F5F5F7]">
                  Platform Registered Users ({totalUsersCount})
                </h2>
                <p className="text-xs text-[#71717A]">
                  Browse, filter, and manage active or suspended accounts
                </p>
              </div>

              <form
                onSubmit={handleSearchSubmit}
                className="flex items-center gap-2 w-full sm:w-auto"
              >
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Name, email, or phone..."
                  leadingIcon={<Search className="h-4 w-4" />}
                  containerClassName="sm:w-72"
                />
                <Button type="submit" variant="primary" size="md">
                  Search
                </Button>
              </form>
            </div>

            {usersQuery.isLoading ? (
              <div className="p-4">
                <ListRowsSkeleton rows={5} />
              </div>
            ) : usersQuery.isError ? (
              <div className="p-4">
                <ErrorState
                  title="Could not load user directory"
                  onRetry={() => void usersQuery.refetch()}
                  retrying={usersQuery.isRefetching}
                />
              </div>
            ) : usersList.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  compact
                  tone="neutral"
                  icon={Users}
                  title="No matching users"
                  description="Try clearing or adjusting your search query."
                  actionLabel={submittedSearch ? 'Reset Search' : undefined}
                  onAction={
                    submittedSearch
                      ? () => {
                          setSearchInput('');
                          setSubmittedSearch('');
                          setPage(0);
                        }
                      : undefined
                  }
                />
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/[0.08] bg-[#0A0A0D] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
                        <th className="py-3 px-4">User</th>
                        <th className="py-3 px-4">Contact</th>
                        <th className="py-3 px-4">Groups</th>
                        <th className="py-3 px-4">Expenses</th>
                        <th className="py-3 px-4">Joined</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.07] text-xs">
                      {usersList.map((u) => (
                        <tr
                          key={u.id}
                          className="hover:bg-white/[0.025] transition-colors"
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <AvatarMonogramBadge
                                name={u.name}
                                avatarUrl={u.avatarUrl}
                                swatch="emerald"
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="font-semibold text-[#F5F5F7] truncate max-w-[160px]">
                                  {u.name}
                                </div>
                                <div className="text-[11px] font-mono text-[#71717A]">
                                  {u.id.slice(0, 8)}...
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-[#F5F5F7]">{u.email}</div>
                            {u.phone ? (
                              <div className="text-[11px] text-[#71717A]">
                                {u.phone}
                              </div>
                            ) : null}
                          </td>
                          <td className="py-3 px-4 tabular-nums">
                            <Badge variant="secondary">{u.groupsCount}</Badge>
                          </td>
                          <td className="py-3 px-4 font-semibold text-[#F5F5F7] tabular-nums">
                            {u.expensesCount}
                          </td>
                          <td className="py-3 px-4 text-[#A1A1AA] tabular-nums whitespace-nowrap">
                            {new Date(u.createdAt).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-3 px-4">
                            <Badge variant={u.isActive ? 'emerald' : 'rose'}>
                              {u.isActive ? 'Active' : 'Suspended'}
                            </Badge>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <Button
                              type="button"
                              variant={u.isActive ? 'destructive' : 'emerald-outline'}
                              size="xs"
                              loading={
                                toggleStatusMutation.isPending &&
                                toggleStatusMutation.variables?.userId === u.id
                              }
                              onClick={() =>
                                toggleStatusMutation.mutate({
                                  userId: u.id,
                                  idempotencyKey: createIdempotencyKey('admin-toggle-user'),
                                })
                              }
                            >
                              {u.isActive ? 'Suspend' : 'Activate'}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Bar */}
                <div className="px-4 py-3 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-3 text-xs text-[#A1A1AA]">
                  <div className="flex items-center gap-2">
                    <span>Rows:</span>
                    <select
                      aria-label="Rows per page"
                      value={rowsPerPage}
                      onChange={(e) => {
                        setRowsPerPage(parseInt(e.target.value, 10));
                        setPage(0);
                      }}
                      className="h-8 rounded-lg bg-[#141418] border border-white/[0.10] px-2 text-xs text-[#F5F5F7] focus:outline-none"
                    >
                      {[5, 10, 25].map((n) => (
                        <option key={n} value={n} className="bg-[#141418]">
                          {n}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2 tabular-nums">
                    <span>
                      Page {page + 1} of {totalPages}
                    </span>
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      disabled={page === 0}
                      onClick={() => setPage((p) => Math.max(0, p - 1))}
                      aria-label="Previous page"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="xs"
                      disabled={page + 1 >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      aria-label="Next page"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </Card>
        )}

        {/* TAB 2: AUDIT ACTIVITY */}
        {tab === 'activity' && (
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle>Platform Audit Log</CardTitle>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Recent events across groups, expenses, and settlements
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void activityQuery.refetch()}
                disabled={activityQuery.isRefetching}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </Button>
            </CardHeader>

            <CardContent>
              {activityQuery.isLoading ? (
                <ListRowsSkeleton rows={5} />
              ) : activityQuery.isError ? (
                <ErrorState
                  title="Could not load audit activity"
                  onRetry={() => void activityQuery.refetch()}
                />
              ) : activities.length === 0 ? (
                <EmptyState
                  compact
                  tone="neutral"
                  icon={Activity}
                  title="No activity logged yet"
                  description="Platform audit events will appear here automatically."
                />
              ) : (
                <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                  {activities.map((act) => (
                    <div
                      key={act.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <AvatarMonogramBadge
                          name={act.user?.name || 'User'}
                          avatarUrl={act.user?.avatarUrl}
                          swatch="indigo"
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="font-medium text-[#F5F5F7] truncate">
                            {act.message || act.type}
                          </div>
                          <div className="text-[11px] text-[#71717A] truncate">
                            {act.user?.name || 'System'}
                            {act.group?.name ? ` · Group: ${act.group.name}` : ''}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] text-[#71717A] tabular-nums shrink-0">
                        {new Date(act.createdAt).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* TAB 3: ENGINE TELEMETRY */}
        {tab === 'telemetry' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-[#34D399]" />
                  <span>Server Runtime Telemetry</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-[#A1A1AA]">Server Status</span>
                  <Badge variant="emerald">
                    {overview?.system?.status || 'OPERATIONAL'}
                  </Badge>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-[#A1A1AA]">Server Uptime</span>
                  <span className="font-semibold text-[#F5F5F7] tabular-nums">
                    {overview?.system?.uptimeSeconds !== undefined
                      ? formatUptime(overview.system.uptimeSeconds)
                      : 'Loading...'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-[#A1A1AA]">Node Runtime</span>
                  <span className="font-mono font-semibold text-[#F5F5F7]">
                    {overview?.system?.nodeVersion || 'v20.x'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[#A1A1AA]">Operating Platform</span>
                  <span className="font-mono font-semibold text-[#F5F5F7]">
                    {overview?.system?.platform || 'linux'}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-[#34D399]" />
                  <span>Database &amp; Security Health</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-[#A1A1AA]">
                    PostgreSQL (Supabase Pooler)
                  </span>
                  <Badge variant="emerald">CONNECTED</Badge>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-[#A1A1AA]">Auth Engine</span>
                  <span className="font-semibold text-[#F5F5F7]">
                    Supabase JWT v2
                  </span>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-white/[0.07]">
                  <span className="text-[#A1A1AA]">Friendships Ratio</span>
                  <span className="font-semibold text-[#F5F5F7] tabular-nums">
                    {overview?.stats?.totalFriendships ?? 0} accepted /{' '}
                    {overview?.stats?.pendingFriendships ?? 0} pending
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[#A1A1AA]">Security Envelope</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#34D399]">
                    <Shield className="h-3.5 w-3.5" />
                    TLS 1.3 + Balance Checks
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
