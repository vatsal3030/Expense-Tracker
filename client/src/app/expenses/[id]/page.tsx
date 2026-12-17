'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  Copy,
  CreditCard,
  FileText,
  Pencil,
  Receipt,
  Trash2,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { HeaderActionButton, PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageHeaderSkeleton, Skeleton } from '@/components/ui/Skeletons';
import Sheet from '@/components/ui/Sheet';
import CategoryIcon from '@/components/common/CategoryIcon';
import UserAvatar from '@/components/common/UserAvatar';
import UpiPaymentModal from '@/components/settlement/UpiPaymentModal';
import {
  formatCategoryName,
  formatExpenseMoney,
  getCategoryIconStyle,
  isSelfUser,
} from '@/components/expense/editor/expenseEditorTypes';
import { showToast } from '@/components/feedback/Toast';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { applyOptimisticQueries } from '@/lib/optimistic';
import { haptic } from '@/components/feedback/haptic';
import { expenseApi } from '@/lib/api';
import { triggerDataRefresh, useDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import { cn, formatINR } from '@/lib/utils';

function formatSafeDate(raw: unknown, withYear = true): string {
  if (!raw) return 'Date unavailable';
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) return 'Date unavailable';
  return d.toLocaleDateString(
    'en-IN',
    withYear
      ? { day: 'numeric', month: 'short', year: 'numeric' }
      : { day: 'numeric', month: 'short' },
  );
}

function safeFormatMoney(amount: number | string, currency?: string | null): string {
  const code = (currency || 'INR').trim().toUpperCase() || 'INR';
  try {
    return formatExpenseMoney(amount, code);
  } catch {
    return formatINR(amount);
  }
}

function isSafeAttachmentUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  return /^https?:\/\//i.test(trimmed) || (trimmed.startsWith('/') && !trimmed.startsWith('//'));
}

function ExpenseDetailSkeleton() {
  return (
    <div className="space-y-5">
      <PageHeaderSkeleton />
      <div className="rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <Skeleton className="h-12 w-12 rounded-xl shrink-0" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48 rounded-lg" />
            <Skeleton className="h-3.5 w-60 rounded" />
          </div>
        </div>
        <div className="space-y-1.5 sm:text-right">
          <Skeleton className="h-3 w-16 rounded sm:ml-auto" />
          <Skeleton className="h-8 w-28 rounded-lg sm:ml-auto" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-5 space-y-3">
          <Skeleton className="h-4 w-36 rounded" />
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
        <div className="lg:col-span-4 rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-5 space-y-3">
          <Skeleton className="h-4 w-28 rounded" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}

export default function ExpenseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, profile, loading: authLoading } = useAuth();
  const expenseId = Array.isArray(params?.id) ? params.id[0] : ((params?.id as string) || '');
  const userKey = profile?.id || user?.id || null;

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedPayee, setSelectedPayee] = useState<any | null>(null);

  const expenseQuery = useQuery({
    queryKey: ['expense', expenseId, userKey],
    enabled: Boolean(userKey && expenseId),
    retry: false,
    queryFn: async () => {
      const res = await expenseApi.get(expenseId);
      return res.data?.data || res.data;
    },
  });

  const auditQuery = useQuery({
    queryKey: ['expense-audit', expenseId, userKey],
    enabled: Boolean(userKey && expenseId && expenseQuery.data),
    queryFn: async () => {
      try {
        const res = await expenseApi.getAuditTrail(expenseId);
        return Array.isArray(res.data?.data) ? res.data.data : [];
      } catch {
        return [];
      }
    },
  });

  useDataRefresh(
    useCallback(() => {
      void invalidateAppQueries([
        ['expense', expenseId],
        ['expense-audit', expenseId],
      ]);
    }, [expenseId]),
  );

  const expense = expenseQuery.data;
  const history = auditQuery.data ?? [];

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (
        ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
        target.isContentEditable
      ) {
        return;
      }

      if (e.key === 'Escape' && !deleteConfirmOpen && !payModalOpen) {
        router.back();
      } else if ((e.key === 'e' || e.key === 'E') && expense) {
        router.push(routes.expenseEdit(expense.id, expense.groupId));
      } else if (e.key === 'Delete' && expense) {
        setDeleteConfirmOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expense, router, deleteConfirmOpen, payModalOpen]);

  const handleDelete = async () => {
    if (!expense) return;
    const target = expense;
    setIsDeleting(true);
    setDeleteConfirmOpen(false);
    haptic('light');

    const rollback = await applyOptimisticQueries<{
      items: any[];
      totalPages: number;
      totalCount: number;
    }>(queryClient, ['expenses'], (old) => {
      if (!old) return old;
      const nextItems = old.items.filter((item) => item.id !== target.id);
      return {
        ...old,
        items: nextItems,
        totalCount: Math.max(0, old.totalCount - (old.items.length - nextItems.length)),
      };
    });

    showToast(`Deleted "${target.description}"`, 'info');
    if (target.groupId) {
      router.push(routes.groupDetail(target.groupId));
    } else {
      router.push(routes.expenses);
    }

    try {
      await expenseApi.delete(target.id);
      triggerDataRefresh({ type: 'expense' });
      void invalidateAppQueries([
        ['expenses'],
        ['groups'],
        ['group'],
        ['group-balances'],
        ['dashboard'],
        ['spending'],
        ['settlements'],
      ]);
    } catch (err: any) {
      rollback();
      showToast(
        err?.response?.data?.error || 'Could not delete expense — restored.',
        'error',
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyBreakdown = () => {
    if (!expense) return;
    const curr = expense.currency || expense.group?.currency || 'INR';
    const shares = Array.isArray(expense.shares) ? expense.shares : [];
    const desc = expense.description || 'Untitled Expense';
    const text =
      `Expense: ${desc} (${safeFormatMoney(expense.amount, curr)})\n` +
      `Date: ${formatSafeDate(expense.date)}\n` +
      `Paid by: ${expense.paidBy?.name?.trim() || 'Someone'}\n` +
      shares
        .map(
          (s: any) =>
            `• ${s.user?.name?.trim() || 'Member'}: ${safeFormatMoney(s.amount, curr)}`,
        )
        .join('\n');
    try {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(text);
        showToast('Breakdown copied to clipboard', 'success');
      } else {
        showToast('Clipboard unavailable on this device', 'error');
      }
    } catch {
      showToast('Could not copy breakdown', 'error');
    }
  };

  if (
    authLoading ||
    (Boolean(user) && !profile?.id) ||
    (expenseQuery.isLoading && !expense)
  ) {
    return (
      <AppLayout>
        <ExpenseDetailSkeleton />
      </AppLayout>
    );
  }

  if (expenseQuery.isError || !expense) {
    const errStatus = (expenseQuery.error as any)?.response?.status;
    const isMissing = errStatus === 404;
    return (
      <AppLayout>
        <div className="space-y-4">
          <PageHeader
            title="Expense Details"
            backHref={routes.expenses}
            backLabel="All expenses"
          />
          <ErrorState
            title={isMissing ? 'Expense unavailable or deleted' : 'Expense not found'}
            message={
              isMissing
                ? 'This expense was removed from the ledger or is no longer accessible.'
                : (expenseQuery.error as any)?.response?.data?.error ||
                  'This expense does not exist or you do not have access to view it.'
            }
            onRetry={isMissing ? undefined : () => void expenseQuery.refetch()}
            retrying={expenseQuery.isFetching}
            action={
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => router.back()}
                >
                  Go Back
                </Button>
                <Link
                  href={routes.expenses}
                  className={buttonVariants({ variant: 'primary', size: 'sm' })}
                >
                  All expenses
                </Link>
              </div>
            }
          />
        </div>
      </AppLayout>
    );
  }

  const currency = expense.currency || expense.group?.currency || 'INR';
  const myId = profile?.id;
  const mySupaId = user?.id;
  const myEmail = profile?.email || user?.email || undefined;
  const sharesList = Array.isArray(expense.shares) ? expense.shares : [];
  const description = expense.description || 'Untitled Expense';

  const isPayer = isSelfUser(
    expense.paidBy ?? expense.paidById,
    myId,
    mySupaId,
    myEmail,
  );
  const userShare = sharesList.find((s: any) =>
    isSelfUser(s.user ?? s.userId, myId, mySupaId, myEmail),
  );
  const myShareAmt = userShare ? Number(userShare.amount || 0) : 0;
  const totalAmount = Number(expense.amount || 0);
  const userOwesAmount = !isPayer && userShare ? myShareAmt : 0;
  const youAreOwedAmount = isPayer ? Math.max(0, totalAmount - myShareAmt) : 0;

  const involvedShares = sharesList.filter(
    (s: any) => Number(s?.amount) > 0,
  );

  const payerName = isPayer
    ? 'You'
    : expense.paidBy?.name?.trim() || 'Someone';

  const backHref = expense.groupId
    ? routes.groupDetail(expense.groupId)
    : routes.expenses;
  const backLabel = expense.group?.name || 'All expenses';

  return (
    <AppLayout>
      <div className="space-y-5">
        <PageHeader
          title={description}
          subtitle={`${formatSafeDate(expense.date)} · ${(expense.splitType || 'EQUAL').toLowerCase()} split · Paid by ${payerName}`}
          backHref={backHref}
          backLabel={backLabel}
          badge={
            expense.group?.name ? (
              <Badge variant="emerald">{expense.group.name}</Badge>
            ) : (
              <Badge variant="secondary">Personal</Badge>
            )
          }
          actions={
            <>
              <HeaderActionButton
                icon={Copy}
                label="Copy"
                variant="secondary"
                hideLabelOnMobile
                onClick={handleCopyBreakdown}
              />
              <HeaderActionButton
                icon={Pencil}
                label="Edit"
                variant="secondary"
                href={routes.expenseEdit(expense.id, expense.groupId)}
                hideLabelOnMobile
              />
              <HeaderActionButton
                icon={Trash2}
                label="Delete"
                variant="destructive"
                hideLabelOnMobile
                onClick={() => setDeleteConfirmOpen(true)}
              />
            </>
          }
        />

        {/* Hero Summary Card */}
        <Card className="p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className={cn(
                'flex h-12 w-12 items-center justify-center rounded-2xl border shrink-0',
                getCategoryIconStyle(expense.category),
              )}
            >
              <CategoryIcon category={expense.category || 'GENERAL'} size={22} />
            </div>
            <div className="min-w-0">
              <span className="text-[12px] font-medium text-[#A1A1AA]">
                {formatCategoryName(expense.category)}
              </span>
              <p className="mt-0.5 text-sm text-[#A1A1AA]">
                Paid in full by <strong className="text-[#F5F5F7]">{payerName}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:items-end pt-3 sm:pt-0 border-t sm:border-t-0 border-white/[0.08] shrink-0">
            <span className="text-[12px] font-medium text-[#A1A1AA]">
              Total Bill
            </span>
            <span className="mt-0.5 text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-[#F5F5F7] tabular-nums">
              {safeFormatMoney(totalAmount, currency)}
            </span>
            {isPayer ? (
              youAreOwedAmount > 0.01 ? (
                <span className="mt-1 text-xs font-semibold text-[#34D399] tabular-nums">
                  You lent {safeFormatMoney(youAreOwedAmount, currency)}
                </span>
              ) : (
                <span className="mt-1 text-xs font-medium text-[#A1A1AA]">
                  Personal expense
                </span>
              )
            ) : userOwesAmount > 0.01 ? (
              <span className="mt-1 text-xs font-semibold text-[#FB7185] tabular-nums">
                You owe {safeFormatMoney(userOwesAmount, currency)}
              </span>
            ) : (
              <span className="mt-1 text-xs font-medium text-[#71717A]">
                Not involved
              </span>
            )}
          </div>
        </Card>

        {/* Main 8/4 Split Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Participants, Notes, History */}
          <div className="lg:col-span-8 space-y-4">
            <Card className="overflow-hidden">
              <div className="px-4 py-3 sm:px-5 border-b border-white/[0.08] flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#F5F5F7]">
                  Split Details · {involvedShares.length}{' '}
                  {involvedShares.length === 1 ? 'person' : 'people'}
                </h2>
                <span className="text-xs text-[#71717A]">Participant shares</span>
              </div>

              <div className="divide-y divide-white/[0.07]">
                {involvedShares.map((share: any, idx: number) => {
                  const shareUid = share.userId || share.user?.id;
                  const isSharePayer = Boolean(
                    (shareUid && expense.paidById && shareUid === expense.paidById) ||
                      (shareUid && expense.paidBy?.id && shareUid === expense.paidBy.id),
                  );
                  const isMe = isSelfUser(
                    share.user ?? share.userId,
                    myId,
                    mySupaId,
                    myEmail,
                  );
                  const rawName = share.user?.name?.trim() || (isMe ? (profile?.name || 'You') : 'Member');
                  const display = isMe ? 'You' : rawName;

                  return (
                    <div
                      key={share.id || shareUid || idx}
                      className="px-4 py-3 sm:px-5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <UserAvatar
                          name={isMe ? (profile?.name || rawName) : rawName}
                          avatarUrl={isMe ? (profile?.avatarUrl ?? share.user?.avatarUrl) : share.user?.avatarUrl}
                          size="sm"
                          tone={isMe ? 'emerald' : 'default'}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-medium text-[#F5F5F7] truncate">
                              {display}
                            </span>
                            {isMe ? <Badge variant="emerald">You</Badge> : null}
                            {isSharePayer ? (
                              <Badge variant="secondary">Payer</Badge>
                            ) : null}
                          </div>
                          <p className="text-xs text-[#71717A] tabular-nums">
                            {isSharePayer
                              ? 'Paid the bill'
                              : `Owes ${safeFormatMoney(share.amount, currency)}`}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 shrink-0">
                        <span className="text-sm font-semibold text-[#F5F5F7] tabular-nums">
                          {safeFormatMoney(share.amount, currency)}
                        </span>
                        {!isSharePayer && isMe && userOwesAmount > 0.01 && (expense.paidBy?.id || expense.paidById) ? (
                          <Button
                            type="button"
                            variant="emerald-outline"
                            size="xs"
                            onClick={() => {
                              setSelectedPayee(
                                expense.paidBy || {
                                  id: expense.paidById,
                                  name: 'Member',
                                },
                              );
                              setPayModalOpen(true);
                            }}
                          >
                            <CreditCard className="h-3 w-3" />
                            <span>Settle</span>
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {(expense.notes || isSafeAttachmentUrl(expense.receiptUrl)) ? (
              <Card className="p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F7]">
                  <FileText className="h-4 w-4 text-[#34D399]" />
                  <span>Notes &amp; Receipt</span>
                </div>
                {expense.notes ? (
                  <p className="text-sm text-[#A1A1AA] leading-relaxed">
                    {expense.notes}
                  </p>
                ) : null}
                {isSafeAttachmentUrl(expense.receiptUrl) ? (
                  <div>
                    <a
                      href={expense.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonVariants({ variant: 'secondary', size: 'sm' })}
                    >
                      <Receipt className="h-3.5 w-3.5" />
                      <span>View Receipt Attachment</span>
                    </a>
                  </div>
                ) : null}
              </Card>
            ) : null}

            {history.length > 0 ? (
              <Card className="p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#F5F5F7]">
                  <Clock className="h-4 w-4 text-[#818CF8]" />
                  <span>Activity History</span>
                </div>
                <div className="divide-y divide-white/[0.07]">
                  {history.map((h: any, idx: number) => {
                    const actorName =
                      h.actor?.name?.trim() || h.user?.name?.trim() || 'Someone';
                    const rawDate = h.timestamp || h.createdAt;
                    const dateStr = rawDate ? formatSafeDate(rawDate) : '';
                    return (
                      <div
                        key={h.id || idx}
                        className="py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-[#A1A1AA]">
                          <strong className="text-[#F5F5F7]">{actorName}</strong>{' '}
                          {h.message || h.action || 'updated this expense'}
                        </span>
                        <span className="text-[#71717A] tabular-nums shrink-0">
                          {dateStr}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Card>
            ) : null}
          </div>

          {/* Right Rail: Financial Standing & Manage Actions */}
          <div className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
            <Card className="p-4 sm:p-5 space-y-3">
              <h2 className="text-[12px] font-semibold text-[#A1A1AA]">
                Your Financial Standing
              </h2>
              <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3.5 space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#A1A1AA]">Net Impact</span>
                  <span
                    className={cn(
                      'font-bold tabular-nums',
                      isPayer
                        ? youAreOwedAmount > 0.01
                          ? 'text-[#34D399]'
                          : 'text-[#A1A1AA]'
                        : userOwesAmount > 0.01
                          ? 'text-[#FB7185]'
                          : 'text-[#A1A1AA]',
                    )}
                  >
                    {isPayer
                      ? youAreOwedAmount > 0.01
                        ? `+${safeFormatMoney(youAreOwedAmount, currency)}`
                        : safeFormatMoney(0, currency)
                      : userOwesAmount > 0.01
                        ? `−${safeFormatMoney(userOwesAmount, currency)}`
                        : safeFormatMoney(0, currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#A1A1AA]">Category</span>
                  <span className="font-medium text-[#F5F5F7]">
                    {formatCategoryName(expense.category)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[#A1A1AA]">Split Method</span>
                  <span className="font-medium text-[#F5F5F7] uppercase text-[11px]">
                    {expense.splitType || 'EQUAL'}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="p-4 sm:p-5 space-y-2.5">
              <h2 className="text-[12px] font-semibold text-[#A1A1AA]">
                Manage Expense
              </h2>
              <Link
                href={routes.expenseEdit(expense.id, expense.groupId)}
                className={buttonVariants({
                  variant: 'secondary',
                  size: 'md',
                  className: 'w-full',
                })}
              >
                <Pencil className="h-3.5 w-3.5" />
                <span>Edit Details</span>
              </Link>
              <Button
                type="button"
                variant="destructive"
                size="md"
                onClick={() => setDeleteConfirmOpen(true)}
                className="w-full"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Expense</span>
              </Button>
            </Card>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Sheet */}
      <Sheet
        open={deleteConfirmOpen}
        onClose={() => !isDeleting && setDeleteConfirmOpen(false)}
        title="Delete Expense?"
        subtitle="All participant balances will be updated"
        maxWidth={400}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={isDeleting}
              onClick={() => setDeleteConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={isDeleting}
              onClick={() => void handleDelete()}
            >
              {isDeleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        }
      >
        <p className="text-sm text-[#A1A1AA] leading-relaxed">
          Are you sure you want to delete{' '}
          <strong className="text-[#F5F5F7]">
            &ldquo;{description}&rdquo;
          </strong>{' '}
          (
          <span className="font-semibold text-[#F5F5F7] tabular-nums">
            {safeFormatMoney(totalAmount, currency)}
          </span>
          )? This cannot be undone.
        </p>
      </Sheet>

      {selectedPayee ? (
        <UpiPaymentModal
          open={payModalOpen}
          onClose={() => {
            setPayModalOpen(false);
            setSelectedPayee(null);
          }}
          amount={userOwesAmount}
          currency={currency}
          payeeId={selectedPayee.id || expense.paidById}
          payeeName={selectedPayee.name?.trim() || 'Member'}
          payeeUpiId={selectedPayee.upiId}
          groupId={expense.groupId ?? undefined}
          groupName={expense.group?.name ?? undefined}
          onSettledSuccess={async () => {
            triggerDataRefresh({ type: 'settlement' });
            await invalidateAppQueries();
          }}
        />
      ) : null}
    </AppLayout>
  );
}
