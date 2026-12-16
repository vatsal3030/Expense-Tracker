'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Lock,
  Plus,
  QrCode,
  Receipt,
  Scale,
  Settings,
  Share2,
  Users,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader, HeaderActionButton } from '@/components/ui/PageHeader';
import { StatStrip } from '@/components/ui/StatStrip';
import { SegmentedControl, type SegmentedOption } from '@/components/ui/SegmentedControl';
import { Badge } from '@/components/ui/badge';
import { ErrorState } from '@/components/ui/ErrorState';
import {
  ListRowsSkeleton,
  PageHeaderSkeleton,
  StatStripSkeleton,
} from '@/components/ui/Skeletons';
import UpiPaySheet from '@/components/settlement/UpiPaySheet';
import { GroupExpensesTab } from '@/components/groups/GroupExpensesTab';
import { GroupBalancesTab } from '@/components/groups/GroupBalancesTab';
import { GroupMembersTab } from '@/components/groups/GroupMembersTab';
import { GroupSettingsTab } from '@/components/groups/GroupSettingsTab';
import { GroupSettleRail } from '@/components/groups/GroupSettleRail';
import { GroupQrSheet } from '@/components/groups/GroupQrSheet';
import {
  GROUP_TYPE_CONFIG,
  cleanMemberName,
  formatGroupMoney,
  getInviteUrl,
  isCurrentUserTarget,
  type GroupBalancesData,
  type GroupExpenseRecord,
  type GroupRecord,
  type SimplifiedDebt,
} from '@/components/groups/groupTypes';
import { showToast } from '@/components/feedback/Toast';
import { useAuth } from '@/providers/AuthProvider';
import { useSocket } from '@/providers/SocketProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { expenseApi, groupApi } from '@/lib/api';
import { triggerDataRefresh, useDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import { readUrlEnumParam, updateUrlParams } from '@/lib/useUrlState';
import { cn } from '@/lib/utils';

type GroupTabKey = 'expenses' | 'balances' | 'members' | 'settings';
type ExpFilterParam = 'mine' | 'all';

const VALID_TABS: readonly GroupTabKey[] = [
  'expenses',
  'balances',
  'members',
  'settings',
];
const VALID_EXP_FILTERS: readonly ExpFilterParam[] = ['mine', 'all'];
const GROUP_URL_DEFAULTS = { tab: 'expenses' };

function readExpFilterMode(params: { get: (key: string) => string | null }): 'involving' | 'all' | null {
  const raw = params.get('expFilter');
  if (raw === 'mine') return 'involving';
  if (raw === 'all') return 'all';
  return null;
}

function GroupDetailSkeleton() {
  return (
    <div className="space-y-5">
      <PageHeaderSkeleton />
      <StatStripSkeleton columns={3} />
      <ListRowsSkeleton rows={5} />
    </div>
  );
}

function GroupDetailContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const groupId = params?.id as string;

  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const { joinGroup, leaveGroup } = useSocket();
  const deletingExpenseIdsRef = useRef<Set<string>>(new Set());

  const [activeTab, setActiveTab] = useState<GroupTabKey>(() =>
    readUrlEnumParam(searchParams, 'tab', VALID_TABS, 'expenses'),
  );
  const [expFilterMode, setExpFilterMode] = useState<'involving' | 'all' | null>(() =>
    readExpFilterMode(searchParams),
  );

  const [extraExpenses, setExtraExpenses] = useState<GroupExpenseRecord[] | null>(
    null,
  );
  const [expensePage, setExpensePage] = useState(1);
  const [hasMoreOverride, setHasMoreOverride] = useState<boolean | null>(null);
  const [totalCountOverride, setTotalCountOverride] = useState<number | null>(
    null,
  );
  const [loadingMore, setLoadingMore] = useState(false);

  const [qrOpen, setQrOpen] = useState(false);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [payDebt, setPayDebt] = useState<SimplifiedDebt | null>(null);

  const applyUrlState = useCallback((params: { get: (key: string) => string | null }) => {
    setActiveTab(readUrlEnumParam(params, 'tab', VALID_TABS, 'expenses'));
    const rawFilter = params.get('expFilter');
    setExpFilterMode(
      rawFilter && (VALID_EXP_FILTERS as readonly string[]).includes(rawFilter)
        ? rawFilter === 'mine'
          ? 'involving'
          : 'all'
        : null,
    );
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

  const handleTabChange = useCallback((next: GroupTabKey) => {
    setActiveTab(next);
    updateUrlParams({ tab: next }, { mode: 'push', defaults: GROUP_URL_DEFAULTS });
  }, []);

  const handleExpFilterChange = useCallback((mode: 'involving' | 'all') => {
    setExpFilterMode(mode);
    updateUrlParams(
      { expFilter: mode === 'involving' ? 'mine' : 'all' },
      { mode: 'push', defaults: GROUP_URL_DEFAULTS },
    );
  }, []);

  useEffect(() => {
    if (!groupId) return;
    joinGroup(groupId);
    return () => {
      leaveGroup(groupId);
    };
  }, [groupId, joinGroup, leaveGroup]);

  const groupQuery = useQuery<GroupRecord>({
    queryKey: ['group', groupId],
    enabled: Boolean(user?.id && groupId),
    queryFn: async () => {
      const res = await groupApi.get(groupId, { page: 1, limit: 50 });
      return res.data?.data as GroupRecord;
    },
  });

  const balancesQuery = useQuery<GroupBalancesData>({
    queryKey: ['group-balances', groupId],
    enabled: Boolean(user?.id && groupId),
    queryFn: async () => {
      const res = await groupApi.getBalances(groupId);
      return (res.data?.data ?? {
        balances: [],
        simplifiedDebts: [],
      }) as GroupBalancesData;
    },
  });

  useDataRefresh(
    useCallback(
      (detail) => {
        if (
          !detail?.type ||
          detail.type === 'expense' ||
          detail.type === 'settlement' ||
          detail.type === 'group' ||
          detail.type === 'all'
        ) {
          setExtraExpenses(null);
          setExpensePage(1);
          setHasMoreOverride(null);
          setTotalCountOverride(null);
          void invalidateAppQueries([
            ['group', groupId],
            ['group-balances', groupId],
          ]);
        }
      },
      [groupId],
    ),
  );

  const group = groupQuery.data;
  const balances = balancesQuery.data ?? null;

  const expenses = useMemo(
    () => extraExpenses ?? group?.expenses ?? [],
    [extraExpenses, group?.expenses],
  );

  const totalExpensesCount =
    totalCountOverride ?? group?.totalExpensesCount ?? expenses.length;
  const hasMoreExpenses =
    hasMoreOverride ?? Boolean(group?.hasMore);

  const currency = group?.currency || 'INR';

  const totalSpent = useMemo(
    () =>
      expenses.reduce((sum, exp) => sum + Number(exp.amount || 0), 0),
    [expenses],
  );

  const myBalance = useMemo(() => {
    const list = balances?.balances ?? [];
    const mine = list.find((b) =>
      isCurrentUserTarget(b.user ?? b, user, profile),
    );
    return mine ? Number(mine.balance || 0) : 0;
  }, [balances?.balances, user, profile]);

  const globalNetBalance =
    typeof balances?.globalNetBalanceForUser === 'number' &&
    Number.isFinite(balances.globalNetBalanceForUser)
      ? balances.globalNetBalanceForUser
      : null;

  const showCrossGroupMismatch =
    globalNetBalance !== null &&
    (Math.abs(myBalance - globalNetBalance) > 1 ||
      (myBalance < -0.01 && globalNetBalance >= -0.01));

  const isGroupAdmin = useMemo(() => {
    if (profile?.isAdmin) return true;
    const members = group?.members ?? [];
    const mine = members.find((m) => isCurrentUserTarget(m, user, profile));
    return mine?.role === 'ADMIN';
  }, [group?.members, profile, user]);

  const myPayDebtsCount = useMemo(() => {
    const list = balances?.simplifiedDebts ?? [];
    return list.filter((d) => isCurrentUserTarget(d.from, user, profile)).length;
  }, [balances?.simplifiedDebts, user, profile]);

  const handleLoadMore = async () => {
    if (!group?.id || loadingMore) return;
    setLoadingMore(true);
    const nextPage = expensePage + 1;
    try {
      const res = await groupApi.getExpenses(group.id, {
        page: nextPage,
        limit: 50,
      });
      const nextRows: GroupExpenseRecord[] = res.data?.data?.expenses || [];
      const total = Number(res.data?.data?.total ?? totalExpensesCount);
      const hasMore = Boolean(res.data?.data?.hasMore);

      setExtraExpenses((prev) => {
        const base = prev ?? group.expenses ?? [];
        const seen = new Set(base.map((e) => e.id));
        return [...base, ...nextRows.filter((e) => !seen.has(e.id))];
      });
      setExpensePage(nextPage);
      setTotalCountOverride(total);
      setHasMoreOverride(hasMore);
    } catch {
      showToast('Could not load older expenses', 'error');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleLoadAll = async () => {
    if (!group?.id || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await groupApi.getExpenses(group.id, { limit: 'all' });
      const allRows: GroupExpenseRecord[] = res.data?.data?.expenses || [];
      const total = Number(res.data?.data?.total ?? allRows.length);
      setExtraExpenses(allRows);
      setTotalCountOverride(total);
      setHasMoreOverride(false);
    } catch {
      showToast('Could not load all expenses', 'error');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (deletingExpenseIdsRef.current.has(expenseId)) return;
    deletingExpenseIdsRef.current.add(expenseId);

    const previousExtra = extraExpenses;
    const previousGroup = queryClient.getQueryData<GroupRecord>(['group', groupId]);

    if (extraExpenses) {
      setExtraExpenses(extraExpenses.filter((e) => e.id !== expenseId));
    }
    queryClient.setQueryData<GroupRecord>(['group', groupId], (old) => {
      if (!old) return old;
      return {
        ...old,
        expenses: (old.expenses ?? []).filter((e) => e.id !== expenseId),
        totalExpensesCount: Math.max(0, (old.totalExpensesCount ?? 1) - 1),
      };
    });

    try {
      await expenseApi.delete(expenseId);
      showToast('Expense removed', 'info');
      triggerDataRefresh({ type: 'expense' });
      void invalidateAppQueries([
        ['group', groupId],
        ['group-balances', groupId],
        ['groups'],
        ['dashboard'],
      ]);
    } catch (err: unknown) {
      if (previousExtra) setExtraExpenses(previousExtra);
      if (previousGroup !== undefined) {
        queryClient.setQueryData(['group', groupId], previousGroup);
      }
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Could not delete expense.';
      showToast(msg, 'error');
    } finally {
      deletingExpenseIdsRef.current.delete(expenseId);
    }
  };

  const handleRemindDebt = (debt: SimplifiedDebt) => {
    const debtorName = cleanMemberName(debt.from?.name);
    const amountLabel = formatGroupMoney(debt.amount, currency);
    const url =
      typeof window !== 'undefined'
        ? `${window.location.origin}${routes.groupDetail(groupId, 'balances')}`
        : '';
    const msg = `Hi ${debtorName}, friendly reminder to settle ${amountLabel} in "${group?.name || 'our group'}" on Owino: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const tabOptions: SegmentedOption<GroupTabKey>[] = useMemo(
    () => [
      { value: 'expenses', label: 'Expenses', icon: <Receipt className="h-3.5 w-3.5" /> },
      { value: 'balances', label: 'Balances', icon: <Scale className="h-3.5 w-3.5" /> },
      { value: 'members', label: 'Members', icon: <Users className="h-3.5 w-3.5" /> },
      { value: 'settings', label: 'Settings', icon: <Settings className="h-3.5 w-3.5" /> },
    ],
    [],
  );

  if (groupQuery.isLoading && !group) {
    return (
      <AppLayout>
        <GroupDetailSkeleton />
      </AppLayout>
    );
  }

  if (groupQuery.isError || !group) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <PageHeader title="Group" backHref={routes.groups} backLabel="All groups" />
          <ErrorState
            title="Could not open this group"
            message="You may not have access, or the group could not be reached."
            onRetry={() => void groupQuery.refetch()}
            retrying={groupQuery.isFetching}
          />
        </div>
      </AppLayout>
    );
  }

  const typeCfg =
    GROUP_TYPE_CONFIG[(group.type || 'OTHER').toUpperCase()] ||
    GROUP_TYPE_CONFIG.OTHER;
  const TypeIcon = typeCfg.icon;
  const pendingCount = balances?.simplifiedDebts?.length ?? 0;
  const canInvite = !group.onlyAdminInvite || isGroupAdmin;

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5">
        <PageHeader
          backHref={routes.groups}
          backLabel="All groups"
          title={group.name}
          subtitle={group.description || undefined}
          badge={
            <div className="flex items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                  typeCfg.badgeClass,
                )}
              >
                <TypeIcon className="h-3 w-3" />
                <span>{typeCfg.label}</span>
              </span>
              {(group.isPasswordProtected || group.requireAdminApproval) ? (
                <Badge variant="outline">
                  <Lock className="h-3 w-3" />
                  <span>Protected</span>
                </Badge>
              ) : null}
            </div>
          }
          actions={
            <>
              <HeaderActionButton
                icon={QrCode}
                label="Group QR"
                variant="secondary"
                onClick={() => setQrOpen(true)}
              />
              {canInvite ? (
                <HeaderActionButton
                  icon={Share2}
                  label="Invite"
                  variant="secondary"
                  onClick={() => {
                    handleTabChange('members');
                    setAddMemberOpen(true);
                  }}
                />
              ) : null}
              <HeaderActionButton
                icon={Plus}
                label="Add expense"
                variant="primary"
                href={`${routes.expenseNew}?groupId=${group.id}`}
              />
            </>
          }
        />

        <StatStrip
          columns={3}
          items={[
            {
              label: 'In this group',
              value:
                Math.abs(myBalance) < 0.01
                  ? formatGroupMoney(0, currency)
                  : formatGroupMoney(myBalance, currency, { signed: true }),
              tone:
                myBalance > 0.01
                  ? 'emerald'
                  : myBalance < -0.01
                    ? 'rose'
                    : 'muted',
              hint:
                myBalance > 0.01
                  ? 'Owed back to you'
                  : myBalance < -0.01
                    ? 'You owe the group'
                    : 'All settled up',
              highlight: myBalance > 0.01,
            },
            {
              label: 'Group spend',
              value: formatGroupMoney(totalSpent, currency),
              hint: `${totalExpensesCount} ${totalExpensesCount === 1 ? 'bill' : 'bills'} · ${group.members?.length ?? 0} ${(group.members?.length ?? 0) === 1 ? 'member' : 'members'}`,
            },
            {
              label: 'Settlements',
              value:
                pendingCount === 0
                  ? 'All settled'
                  : `${pendingCount} ${pendingCount === 1 ? 'transfer' : 'transfers'}`,
              tone: pendingCount === 0 ? 'emerald' : 'default',
              hint: 'Simplified payments',
            },
          ]}
        />

        {showCrossGroupMismatch ? (
          <div className="rounded-xl bg-[#231B09]/70 border border-[#FFC247]/30 px-3.5 py-2.5 flex items-start gap-2.5 text-xs sm:text-[13px] text-[#FFC247]">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Cross-group net balance is{' '}
              <strong className="tabular-nums font-semibold">
                {formatGroupMoney(globalNetBalance, currency, { signed: true })}
              </strong>{' '}
              (simplified across all groups). Pay here only if settling this group separately.
            </span>
          </div>
        ) : null}

        <div className="flex justify-start">
          <SegmentedControl
            options={tabOptions}
            value={activeTab}
            onChange={handleTabChange}
            fullWidthOnMobile
            aria-label="Group sections"
          />
        </div>

        {/* Tab Views */}
        {activeTab === 'expenses' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-8">
              <GroupExpensesTab
                group={group}
                expenses={expenses}
                totalExpensesCount={totalExpensesCount}
                hasMoreExpenses={hasMoreExpenses}
                loadingMore={loadingMore}
                isGroupAdmin={isGroupAdmin}
                authUser={user}
                profile={profile}
                onLoadMore={() => void handleLoadMore()}
                onLoadAll={() => void handleLoadAll()}
                onEditExpense={(expenseId) =>
                  router.push(`${routes.expenseNew}?edit=${expenseId}&groupId=${group.id}`)
                }
                onDeleteExpense={(expenseId) => void handleDeleteExpense(expenseId)}
                filterMode={expFilterMode}
                onFilterModeChange={handleExpFilterChange}
              />
            </div>

            <div className="lg:col-span-4">
              <GroupSettleRail
                group={group}
                balances={balances}
                myBalance={myBalance}
                isGroupAdmin={isGroupAdmin}
                authUser={user}
                profile={profile}
                onPayDebt={(debt) => setPayDebt(debt)}
                onRemindDebt={handleRemindDebt}
                onOpenBalancesTab={() => handleTabChange('balances')}
                onOpenMembersTab={() => handleTabChange('members')}
                onOpenInvite={() => {
                  handleTabChange('members');
                  setAddMemberOpen(true);
                }}
              />
            </div>
          </div>
        ) : null}

        {activeTab === 'balances' ? (
          <GroupBalancesTab
            balances={balances}
            currency={currency}
            authUser={user}
            profile={profile}
            onPayDebt={(debt) => setPayDebt(debt)}
            onRemindDebt={handleRemindDebt}
          />
        ) : null}

        {activeTab === 'members' ? (
          <GroupMembersTab
            group={group}
            isGroupAdmin={isGroupAdmin}
            authUser={user}
            profile={profile}
            onOpenQr={() => setQrOpen(true)}
            addSheetOpen={addMemberOpen}
            onOpenAddSheet={() => setAddMemberOpen(true)}
            onCloseAddSheet={() => setAddMemberOpen(false)}
            onRefreshGroup={() => {
              void groupQuery.refetch();
              void balancesQuery.refetch();
            }}
          />
        ) : null}

        {activeTab === 'settings' ? (
          <GroupSettingsTab
            group={group}
            isGroupAdmin={isGroupAdmin}
            totalSpent={totalSpent}
            onGroupUpdated={() => {
              void groupQuery.refetch();
              void balancesQuery.refetch();
            }}
          />
        ) : null}
      </div>

      {/* Group Invite QR Sheet */}
      <GroupQrSheet
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        title={`Join ${group.name}`}
        value={getInviteUrl(group.id)}
        downloadFileName={`owino-${group.name.toLowerCase().replace(/\s+/g, '-')}-qr`}
      />

      {/* UPI Settlement Sheet */}
      <UpiPaySheet
        open={Boolean(payDebt)}
        onClose={() => setPayDebt(null)}
        payeeName={cleanMemberName(payDebt?.to?.name)}
        payeeId={payDebt?.to?.id}
        payeeUpiId={payDebt?.to?.upiId || undefined}
        amount={Number(payDebt?.amount || 0)}
        groupName={group.name}
        groupId={group.id}
        currency={currency}
        isLastDebt={myPayDebtsCount <= 1}
        onSettledSuccess={() => {
          triggerDataRefresh({ type: 'settlement' });
          void invalidateAppQueries([
            ['group', groupId],
            ['group-balances', groupId],
            ['groups'],
            ['settlements'],
            ['dashboard'],
          ]);
        }}
      />
    </AppLayout>
  );
}

export default function GroupDetailPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <GroupDetailSkeleton />
        </AppLayout>
      }
    >
      <GroupDetailContent />
    </Suspense>
  );
}
