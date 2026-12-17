'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/ui/PageHeader';
import { ErrorState } from '@/components/ui/ErrorState';
import { ListRowsSkeleton } from '@/components/ui/Skeletons';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { showToast } from '@/components/feedback/Toast';
import { haptic } from '@/components/feedback/haptic';
import { exportApi, settlementApi, userApi } from '@/lib/api';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { routes } from '@/lib/routes';
import { formatINR } from '@/lib/utils';
import { useAuth } from '@/providers/AuthProvider';

interface SimplifiedDebtRow {
  from?: { id?: string; name?: string };
  to?: { id?: string; name?: string };
  amount: number;
}

export default function DeleteAccountPage() {
  const router = useRouter();
  const { profile, user, signOut } = useAuth();
  const currentUserId = profile?.id ?? user?.id;

  const [confirmText, setConfirmText] = useState('');
  const [exporting, setExporting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const balancesQuery = useQuery<SimplifiedDebtRow[]>({
    queryKey: ['settings', 'delete-debt-check', currentUserId],
    enabled: Boolean(currentUserId),
    queryFn: async () => {
      const res = await settlementApi.getSimplified();
      const raw = res.data?.data?.simplifiedDebts;
      return Array.isArray(raw) ? (raw as SimplifiedDebtRow[]) : [];
    },
  });

  const outgoingDebts = useMemo(() => {
    if (!currentUserId || !balancesQuery.data) return [];
    return balancesQuery.data.filter(
      (debt) => debt.from?.id === currentUserId && Number(debt.amount) > 0.05,
    );
  }, [balancesQuery.data, currentUserId]);

  const totalOwed = useMemo(
    () =>
      outgoingDebts.reduce((sum, debt) => sum + (Number(debt.amount) || 0), 0),
    [outgoingDebts],
  );

  const hasDebt = outgoingDebts.length > 0;

  const deleteMutation = useMutation({
    mutationFn: async (vars: { idempotencyKey: string }) => {
      const res = await userApi.deleteAccount(
        idempotencyConfig(vars.idempotencyKey),
      );
      if (!res.data?.success) {
        throw new Error(res.data?.error || 'Failed to erase account.');
      }
      return res.data;
    },
    onSuccess: async () => {
      setDeleteError(null);
      await signOut();
      showToast(
        'Your account and personal data have been permanently erased.',
        'success',
      );
      router.replace(routes.auth.login);
    },
    onError: (err: unknown) => {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error ||
        (err instanceof Error
          ? err.message
          : 'Failed to delete account. Ensure all balances are settled.');
      setDeleteError(msg);
      showToast(msg, 'error');
    },
  });

  const handleExportData = async () => {
    try {
      setExporting(true);
      haptic('light');
      const res = await exportApi.personalCsv();
      const blob = new Blob([res.data], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `owino-archive-${new Date().toISOString().slice(0, 10)}.csv`;
      anchor.click();
      window.URL.revokeObjectURL(url);
      showToast('Personal CSV data archive downloaded.', 'success');
    } catch {
      showToast('Failed to download personal data archive.', 'error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <AppLayout>
      <div className="max-w-2xl mx-auto space-y-5 pb-12">
        <PageHeader
          backHref="/settings"
          backLabel="Settings"
          title="Delete Account & Data"
          subtitle="Permanent erasure workflow compliant with India's Digital Personal Data Protection (DPDP) Act 2023"
          badge={<Badge variant="rose">Irreversible</Badge>}
        />

        {balancesQuery.isLoading ? (
          <ListRowsSkeleton rows={3} />
        ) : balancesQuery.isError ? (
          <ErrorState
            title="Could not verify settlement balances"
            message="We must verify zero unpaid group balances before allowing account deletion."
            onRetry={() => void balancesQuery.refetch()}
            retrying={balancesQuery.isRefetching}
          />
        ) : hasDebt ? (
          <Card className="border-[#FB7185]/40 bg-[#110D0F]">
            <CardContent className="pt-6 space-y-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FB7185]/14 border border-[#FB7185]/35 text-[#FB7185]">
                <ShieldAlert className="h-6 w-6" />
              </div>

              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-[#F3F4F6]">
                  Account Deletion Blocked
                </h2>
                <p className="text-xs text-[#A1A9AD] leading-relaxed">
                  You currently have{' '}
                  <span className="font-semibold text-[#FB7185] tabular-nums">
                    {formatINR(totalOwed)}
                  </span>{' '}
                  in unsettled balances across {outgoingDebts.length} member
                  {outgoingDebts.length === 1 ? '' : 's'}. Settle all balances to ₹0.00 before erasing your account.
                </p>
              </div>

              <div className="rounded-xl bg-black/30 border border-[#394145]/80 divide-y divide-white/[0.06] overflow-hidden">
                {outgoingDebts.map((debt, idx) => (
                  <div
                    key={`${debt.to?.id || idx}`}
                    className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                  >
                    <span className="text-[#F3F4F6] font-medium">
                      Owed to {debt.to?.name || 'Group Member'}
                    </span>
                    <span className="font-semibold text-[#FB7185] tabular-nums">
                      {formatINR(debt.amount)}
                    </span>
                  </div>
                ))}
              </div>

              <Link
                href={routes.settlements}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#087F5B] text-[#F3F4F6] text-xs font-semibold hover:bg-[#34D399] transition-colors"
              >
                <span>Settle {formatINR(totalOwed)} Now</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5">
            {deleteError ? (
              <ErrorState
                title="Account deletion blocked"
                message={deleteError}
                onRetry={() => setDeleteError(null)}
              />
            ) : null}

            {/* Data Archive Card */}
            <Card>
              <CardHeader>
                <CardTitle>Download Personal Data Archive</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#A1A9AD]">
                  Export all expenses, bills, and personal ledger rows as CSV before erasing your account.
                </p>
                <Button
                  type="button"
                  variant="emerald-outline"
                  size="sm"
                  loading={exporting}
                  onClick={() => void handleExportData()}
                  className="shrink-0"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>
                    {exporting ? 'Preparing Archive...' : 'Download Archive (.csv)'}
                  </span>
                </Button>
              </CardContent>
            </Card>

            {/* Erasure Audit List */}
            <Card>
              <CardHeader>
                <CardTitle>What Will Be Permanently Erased</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-xs text-[#A1A9AD]">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#F3F4F6]">
                        Profile &amp; Credentials:
                      </strong>{' '}
                      Your name, email, phone number, and authentication sessions.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#F3F4F6]">
                        Financial Profile &amp; Rules:
                      </strong>{' '}
                      Your Safe-to-Spend setup, fixed bills, budgets, and learned merchant rules.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
                    <span>
                      <strong className="text-[#F3F4F6]">
                        Notifications &amp; Activity Logs:
                      </strong>{' '}
                      Personal alert history, push subscriptions, and friendship links.
                    </span>
                  </li>
                </ul>
              </CardContent>
            </Card>

            {/* Confirmation Input */}
            <Card className="border-[#FB7185]/35 bg-[#110D0F]">
              <CardContent className="pt-5 space-y-4">
                <div className="space-y-1">
                  <label
                    htmlFor="delete-confirm-input"
                    className="block text-xs font-semibold text-[#F3F4F6]"
                  >
                    Type{' '}
                    <span className="font-mono text-[#FB7185]">DELETE</span> to confirm permanent erasure
                  </label>
                  <p className="text-[11px] text-[#778187]">
                    This action is irreversible and immediately signs you out.
                  </p>
                </div>

                <Input
                  id="delete-confirm-input"
                  value={confirmText}
                  onChange={(e) =>
                    setConfirmText(e.target.value.trim().toUpperCase())
                  }
                  placeholder="Type DELETE"
                  className="font-mono"
                />

                <Button
                  type="button"
                  variant="destructive"
                  size="lg"
                  className="w-full"
                  loading={deleteMutation.isPending}
                  disabled={
                    confirmText !== 'DELETE' || deleteMutation.isPending
                  }
                  onClick={() => {
                    haptic('light');
                    deleteMutation.mutate({
                      idempotencyKey: createIdempotencyKey('acct-delete'),
                    });
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                  <span>
                    {deleteMutation.isPending
                      ? 'Erasing Account...'
                      : 'Permanently Delete My Account'}
                  </span>
                </Button>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  );
}
