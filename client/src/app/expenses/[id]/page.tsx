'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Edit2,
  Trash2,
  Share2,
  Copy,
  Receipt,
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  CreditCard,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { expenseApi } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import { formatINR, shortName } from '@/lib/utils';
import CategoryIcon from '@/components/common/CategoryIcon';
import Sheet from '@/components/ui/Sheet';
import { showToast } from '@/components/feedback/Toast';
import UpiPaymentModal from '@/components/settlement/UpiPaymentModal';
import { routes } from '@/lib/routes';

export default function ExpenseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const expenseId = params?.id as string;

  const [expense, setExpense] = useState<any | null>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [selectedPayee, setSelectedPayee] = useState<any | null>(null);

  const fetchExpense = useCallback(async () => {
    if (!expenseId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await expenseApi.get(expenseId);
      const data = res.data?.data || res.data;
      setExpense(data);

      try {
        const auditRes = await expenseApi.getAuditTrail(expenseId);
        setHistory(auditRes.data?.data || []);
      } catch {
        // Audit trail is optional
      }
    } catch (err: any) {
      console.error('Failed to load expense details:', err);
      setError(err?.response?.data?.error || 'Expense not found or access denied');
    } finally {
      setLoading(false);
    }
  }, [expenseId]);

  useEffect(() => {
    fetchExpense();
  }, [fetchExpense]);

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (['INPUT', 'TEXTAREA'].includes(target.tagName) || target.isContentEditable) return;

      if (e.key === 'Escape') {
        router.back();
      } else if (e.key === 'e' || e.key === 'E') {
        if (expense) router.push(routes.expenseEdit(expense.id, expense.groupId));
      } else if (e.key === 'Delete') {
        setDeleteConfirmOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [expense, router]);

  const handleDelete = async () => {
    if (!expense) return;
    setIsDeleting(true);
    try {
      await expenseApi.delete(expense.id);
      showToast({
        message: `Deleted "${expense.description}"`,
        severity: 'info',
      });
      router.push(routes.expenses);
    } catch (err) {
      console.error('Delete expense error:', err);
      showToast({
        message: 'Could not delete expense',
        severity: 'error',
      });
    } finally {
      setIsDeleting(false);
      setDeleteConfirmOpen(false);
    }
  };

  const handleCopyBreakdown = () => {
    if (!expense) return;
    const text = `Expense: ${expense.description} (${formatINR(expense.amount)})\n` +
      `Date: ${new Date(expense.date).toLocaleDateString()}\n` +
      `Paid by: ${shortName(expense.paidBy?.name || 'Someone')}\n` +
      (expense.shares || [])
        .map((s: any) => `• ${shortName(s.user?.name)}: ${formatINR(s.amount)}`)
        .join('\n');
    navigator.clipboard?.writeText(text);
    showToast({ message: 'Breakdown copied to clipboard', severity: 'success' });
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="max-w-5xl mx-auto py-6 space-y-4 animate-pulse">
          <div className="h-6 w-32 bg-white/10 rounded-lg" />
          <div className="h-44 bg-white/5 rounded-3xl border border-white/10" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 h-64 bg-white/5 rounded-3xl border border-white/10" />
            <div className="lg:col-span-4 h-64 bg-white/5 rounded-3xl border border-white/10" />
          </div>
        </div>
      </AppLayout>
    );
  }

  if (error || !expense) {
    return (
      <AppLayout>
        <div className="max-w-md mx-auto py-16 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 mx-auto grid place-items-center">
            <AlertCircle className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-white">Expense Not Found</h2>
          <p className="text-sm text-slate-400">{error || 'This expense does not exist or has been removed.'}</p>
          <div className="pt-2">
            <Link
              href={routes.expenses}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-white/10 hover:bg-white/15 text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to expenses</span>
            </Link>
          </div>
        </div>
      </AppLayout>
    );
  }

  const isPayer = user?.id === expense.paidById;
  const userShare = (expense.shares || []).find((s: any) => s.userId === user?.id);
  const userOwesAmount = !isPayer && userShare ? Number(userShare.amount) : 0;
  const youAreOwedAmount = isPayer ? Number(expense.amount) - (userShare ? Number(userShare.amount) : 0) : 0;

  // Involved shares only (non-zero share)
  const involvedShares = (expense.shares || []).filter((s: any) => Number(s.amount) > 0);

  return (
    <AppLayout>
      <div className="max-w-5xl mx-auto py-4 space-y-5">
        {/* Navigation Breadcrumb & Actions Bar */}
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={() => router.back()}
            className="inline-flex items-center gap-2 text-xs font-semibold text-slate-400 hover:text-slate-200 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
            {expense.group && (
              <>
                <span className="text-slate-600">/</span>
                <span className="text-emerald-400 truncate max-w-[180px]">{expense.group.name}</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyBreakdown}
              className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 border border-white/10 transition-colors"
              title="Copy breakdown"
            >
              <Copy className="w-4 h-4" />
            </button>

            <Link
              href={routes.expenseEdit(expense.id, expense.groupId)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 border border-white/10 transition-colors"
            >
              <Edit2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Edit</span>
            </Link>

            <button
              onClick={() => setDeleteConfirmOpen(true)}
              className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 transition-colors"
              title="Delete expense"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* HERO CARD (Liquid Glass Raised Panel) */}
        <div className="p-6 rounded-3xl bg-white/[0.04] border border-white/12 backdrop-blur-2xl shadow-[0_16px_40px_rgba(0,0,0,0.4)] flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/[0.06] border border-white/15 grid place-items-center shrink-0">
              <CategoryIcon category={expense.category} size={28} />
            </div>
            <div className="space-y-1">
              <h1 className="text-2xl font-bold text-white tracking-tight">{expense.description}</h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>{new Date(expense.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                <span>•</span>
                <span className="capitalize">{expense.splitType?.toLowerCase() || 'Equal'} split</span>
                {expense.group && (
                  <>
                    <span>•</span>
                    <span className="text-slate-300">{expense.group.name}</span>
                  </>
                )}
              </div>
              <p className="text-xs text-slate-400 pt-0.5">
                Paid by <strong className="text-slate-200">{shortName(expense.paidBy?.name || 'Someone')}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-col md:items-end justify-center pt-2 md:pt-0 border-t md:border-t-0 border-white/8">
            <span className="text-xs uppercase tracking-wider font-bold text-slate-400">Total Bill</span>
            <span className="text-3xl font-extrabold text-white num tracking-tight">
              {formatINR(expense.amount)}
            </span>
            {userShare && (
              <span className={`text-xs font-bold pt-1 ${isPayer ? 'text-emerald-400' : 'text-rose-400'}`}>
                {isPayer
                  ? `You lent ${formatINR(youAreOwedAmount)}`
                  : `You owe ${formatINR(userOwesAmount)}`}
              </span>
            )}
          </div>
        </div>

        {/* 8 | 4 GRID: INVOLVED SPLITS & SIDEBAR */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Main Column (8 cols): Participants & Details */}
          <div className="lg:col-span-8 space-y-4">
            {/* Split List Card */}
            <div className="p-5 rounded-3xl bg-white/[0.03] border border-white/8 backdrop-blur-xl space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-white/6">
                <span className="text-sm font-bold text-slate-200">
                  Split Details · {involvedShares.length} {involvedShares.length === 1 ? 'person' : 'people'}
                </span>
                <span className="text-xs text-slate-400">Involved participants</span>
              </div>

              <div className="space-y-2">
                {involvedShares.map((share: any) => {
                  const isSharePayer = share.userId === expense.paidById;
                  const isMe = share.userId === user?.id;

                  return (
                    <div
                      key={share.id || share.userId}
                      className="p-3 rounded-xl bg-white/[0.02] border border-white/5 flex items-center justify-between gap-3 hover:bg-white/[0.04] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-emerald-600/25 border border-emerald-500/30 text-emerald-300 font-bold text-xs grid place-items-center">
                          {share.user?.name?.charAt(0) || 'M'}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-semibold text-slate-100">
                              {shortName(share.user?.name || 'Member')}
                            </span>
                            {isMe && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-bold">
                                You
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-slate-400">
                            {isSharePayer ? 'Paid full bill' : `Owes ${formatINR(share.amount)}`}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-right">
                        <span className="text-sm font-bold num text-slate-200">
                          {formatINR(share.amount)}
                        </span>
                        {!isSharePayer && isMe && (
                          <button
                            onClick={() => {
                              setSelectedPayee(expense.paidBy);
                              setPayModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 transition-colors"
                          >
                            <CreditCard className="w-3 h-3" />
                            <span>Settle</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Notes / Receipt Card */}
            {(expense.notes || expense.receiptUrl) && (
              <div className="p-5 rounded-3xl bg-white/[0.03] border border-white/8 backdrop-blur-xl space-y-3">
                <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-400" />
                  <span>Notes & Receipt</span>
                </span>
                {expense.notes && <p className="text-sm text-slate-300">{expense.notes}</p>}
                {expense.receiptUrl && (
                  <div className="pt-2">
                    <a
                      href={expense.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-slate-200 transition-colors"
                    >
                      <Receipt className="w-3.5 h-3.5" />
                      <span>View Receipt Attachment</span>
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* Audit History (if available) */}
            {history.length > 0 && (
              <div className="p-5 rounded-3xl bg-white/[0.03] border border-white/8 backdrop-blur-xl space-y-3">
                <span className="text-sm font-bold text-slate-200 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  <span>Activity History</span>
                </span>
                <div className="space-y-2 text-xs text-slate-400">
                  {history.map((h: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between py-1 border-b border-white/5">
                      <span>{h.action || 'Updated'} by {shortName(h.user?.name || 'Someone')}</span>
                      <span className="text-slate-500">{new Date(h.createdAt).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Rail (4 cols, sticky on desktop) */}
          <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
            {/* Impact Summary Card */}
            <div className="p-5 rounded-3xl bg-white/[0.03] border border-white/8 backdrop-blur-xl space-y-3">
              <span className="text-xs uppercase tracking-wider font-bold text-slate-400">
                Your Financial Standing
              </span>
              <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Your Net Impact</span>
                  <span className={`font-bold num ${isPayer ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {isPayer ? `+${formatINR(youAreOwedAmount)}` : `-${formatINR(userOwesAmount)}`}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Category</span>
                  <span className="font-semibold text-slate-200">{expense.category}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-400">
                  <span>Split Formula</span>
                  <span className="font-semibold text-slate-200 uppercase text-[10px]">
                    {expense.splitType || 'EQUAL'}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions Card */}
            <div className="p-5 rounded-3xl bg-white/[0.03] border border-white/8 backdrop-blur-xl space-y-2.5">
              <span className="text-xs uppercase tracking-wider font-bold text-slate-400">
                Manage Expense
              </span>
              <Link
                href={routes.expenseEdit(expense.id, expense.groupId)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/15 text-slate-200 transition-colors"
              >
                <Edit2 className="w-3.5 h-3.5 text-emerald-400" />
                <span>Edit Details</span>
              </Link>
              <button
                onClick={() => setDeleteConfirmOpen(true)}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Expense</span>
              </button>
            </div>
          </div>
        </div>

        {/* Delete Confirmation Sheet/Dialog */}
        <Sheet
          open={deleteConfirmOpen}
          onClose={() => setDeleteConfirmOpen(false)}
          title="Delete Expense?"
          maxWidth={400}
        >
          <div className="p-5 space-y-4">
            <p className="text-sm text-slate-300">
              Are you sure you want to delete <strong>&ldquo;{expense.description}&rdquo;</strong> ({formatINR(expense.amount)})?
              This will update balances for all involved members.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteConfirmOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-white/10 text-slate-200 hover:bg-white/15 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white transition-colors"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </Sheet>

        {/* Direct UPI Settle Modal */}
        {selectedPayee && (
          <UpiPaymentModal
            open={payModalOpen}
            onClose={() => {
              setPayModalOpen(false);
              setSelectedPayee(null);
            }}
            amount={userOwesAmount}
            currency="INR"
            payeeName={selectedPayee.name}
            payeeUpiId={selectedPayee.upiId}
          />
        )}
      </div>
    </AppLayout>
  );
}
