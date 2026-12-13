'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Download,
  Lock,
  LogOut,
  Save,
  Shield,
  ShieldCheck,
  Target,
  Trash2,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Sheet from '@/components/ui/Sheet';
import { showToast } from '@/components/feedback/Toast';
import { groupApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { routes } from '@/lib/routes';
import { useUnsavedChangesWarning } from '@/lib/useFormDraft';
import { cn } from '@/lib/utils';
import {
  GROUP_TYPES,
  GROUP_TYPE_CONFIG,
  SUPPORTED_CURRENCIES,
  formatGroupMoney,
  type GroupRecord,
} from './groupTypes';

export interface GroupSettingsTabProps {
  group: GroupRecord;
  isGroupAdmin: boolean;
  totalSpent: number;
  onGroupUpdated: () => void;
}

export function GroupSettingsTab({
  group,
  isGroupAdmin,
  totalSpent,
  onGroupUpdated,
}: GroupSettingsTabProps) {
  const router = useRouter();

  const [form, setForm] = useState({
    name: group.name || '',
    description: group.description || '',
    type: group.type || 'OTHER',
    currency: group.currency || 'INR',
    isPasswordProtected: Boolean(group.isPasswordProtected),
    password: '',
    requireAdminApproval: Boolean(group.requireAdminApproval),
    onlyAdminInvite: Boolean(group.onlyAdminInvite),
    onlyAdminEdit: Boolean(group.onlyAdminEdit),
    simplifyDebts: group.simplifyDebts !== false,
    requireSettlementConfirmation: Boolean(group.requireSettlementConfirmation),
  });

  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [leaveSheetOpen, setLeaveSheetOpen] = useState(false);
  const [deleteSheetOpen, setDeleteSheetOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setForm({
      name: group.name || '',
      description: group.description || '',
      type: group.type || 'OTHER',
      currency: group.currency || 'INR',
      isPasswordProtected: Boolean(group.isPasswordProtected),
      password: '',
      requireAdminApproval: Boolean(group.requireAdminApproval),
      onlyAdminInvite: Boolean(group.onlyAdminInvite),
      onlyAdminEdit: Boolean(group.onlyAdminEdit),
      simplifyDebts: group.simplifyDebts !== false,
      requireSettlementConfirmation: Boolean(
        group.requireSettlementConfirmation,
      ),
    });
  }, [group]);

  const adminCount = useMemo(
    () => (group.members ?? []).filter((m) => m.role === 'ADMIN').length,
    [group.members],
  );
  const isOnlyAdmin =
    isGroupAdmin && adminCount <= 1 && (group.members?.length ?? 0) > 1;
  const hasUnsavedSettings =
    form.name.trim() !== (group.name || '').trim() ||
    form.description.trim() !== (group.description || '').trim() ||
    form.type !== (group.type || 'OTHER') ||
    form.currency !== (group.currency || 'INR') ||
    form.requireAdminApproval !== Boolean(group.requireAdminApproval) ||
    form.onlyAdminInvite !== Boolean(group.onlyAdminInvite) ||
    form.onlyAdminEdit !== Boolean(group.onlyAdminEdit) ||
    form.simplifyDebts !== (group.simplifyDebts !== false);

  useUnsavedChangesWarning(isGroupAdmin && hasUnsavedSettings);

  const handleSave = async () => {
    if (saving) return;
    const trimmedName = form.name.trim();
    if (!trimmedName) {
      showToast('Group name is required', 'error');
      return;
    }
    if (trimmedName.length > 100) {
      showToast('Group name cannot exceed 100 characters', 'error');
      return;
    }
    if (form.description.length > 500) {
      showToast('Description cannot exceed 500 characters', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name: trimmedName,
        description: form.description.trim(),
        type: form.type,
        currency: form.currency.trim().toUpperCase(),
        requireAdminApproval: form.requireAdminApproval,
        onlyAdminInvite: form.onlyAdminInvite,
        onlyAdminEdit: form.onlyAdminEdit,
        simplifyDebts: form.simplifyDebts,
      };
      if (form.isPasswordProtected && form.password.trim()) {
        payload.password = form.password.trim();
      } else if (!form.isPasswordProtected) {
        payload.password = null;
      }

      await groupApi.update(group.id, payload);
      showToast('Group settings saved', 'success');
      triggerDataRefresh({ type: 'group' });
      await invalidateAppQueries([
        ['group', group.id],
        ['group-balances', group.id],
        ['groups'],
      ]);
      onGroupUpdated();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Failed to update settings.';
      showToast(msg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = async (format: 'csv' | 'json') => {
    setExporting(true);
    try {
      const res = await groupApi.export(group.id);
      const exportData = res.data?.data;
      if (!exportData) throw new Error('No export data received');

      const cleanName = (exportData.group?.name || 'group')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_');
      const stamp = new Date().toISOString().split('T')[0];

      if (format === 'json') {
        const blob = new Blob([JSON.stringify(exportData, null, 2)], {
          type: 'application/json',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${cleanName}_ledger_${stamp}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Exported ledger as JSON', 'success');
      } else {
        const headers = [
          'Date',
          'Description',
          'Category',
          'Paid By',
          'Amount',
          'Currency',
          'Shares',
        ];
        const rows = (exportData.expenses || []).map(
          (exp: Record<string, unknown>) => {
            const dateStr = exp.date
              ? new Date(String(exp.date)).toISOString().split('T')[0]
              : '';
            const titleText = String(exp.description || exp.title || '');
            const title = `"${titleText.replace(/"/g, '""')}"`;
            const category = String(exp.category || 'GENERAL');
            const paidByRaw =
              typeof exp.paidBy === 'string'
                ? exp.paidBy
                : (exp.paidBy as { name?: string } | undefined)?.name || '';
            const paidBy = `"${paidByRaw.replace(/"/g, '""')}"`;
            const amount = String(exp.amount ?? 0);
            const currency = String(
              exp.currency || exportData.group?.currency || 'INR',
            );
            const shareList = Array.isArray(exp.shares)
              ? exp.shares
              : Array.isArray(exp.splits)
                ? exp.splits
                : [];
            const sharesStr = shareList
              .map((s: { user?: string | { name?: string }; amount?: number }) => {
                const who =
                  typeof s.user === 'string' ? s.user : s.user?.name || 'Member';
                return `${who}: ${s.amount ?? 0}`;
              })
              .join('; ');
            return [
              dateStr,
              title,
              category,
              paidBy,
              amount,
              currency,
              `"${sharesStr.replace(/"/g, '""')}"`,
            ].join(',');
          },
        );
        const csvContent = [headers.join(','), ...rows].join('\n');
        const blob = new Blob([csvContent], {
          type: 'text/csv;charset=utf-8;',
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${cleanName}_ledger_${stamp}.csv`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Exported ledger as CSV', 'success');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Could not export group data.';
      showToast(msg, 'error');
    } finally {
      setExporting(false);
    }
  };

  const handleLeave = async () => {
    setLeaving(true);
    try {
      await groupApi.leave(group.id);
      showToast(`Left "${group.name}"`, 'info');
      triggerDataRefresh({ type: 'group' });
      await invalidateAppQueries([['groups'], ['dashboard']]);
      setLeaveSheetOpen(false);
      router.push(routes.groups);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Could not leave group.';
      showToast(msg, 'error');
      setLeaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await groupApi.delete(group.id);
      showToast(`Deleted "${group.name}"`, 'info');
      triggerDataRefresh({ type: 'group' });
      await invalidateAppQueries([['groups'], ['dashboard']]);
      setDeleteSheetOpen(false);
      router.push(routes.groups);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Could not delete group.';
      showToast(msg, 'error');
      setDeleting(false);
    }
  };

  const policyItems: Array<{
    key:
      | 'requireAdminApproval'
      | 'onlyAdminInvite'
      | 'onlyAdminEdit'
      | 'simplifyDebts';
    title: string;
    description: string;
  }> = [
    {
      key: 'simplifyDebts',
      title: 'Simplify group debts',
      description: 'Combine overlapping debts into fewer payments.',
    },
    {
      key: 'requireAdminApproval',
      title: 'Require admin approval',
      description: 'Admins approve join requests before new members enter.',
    },
    {
      key: 'onlyAdminInvite',
      title: 'Admin-only invites',
      description: 'Only admins can share invite links or add members.',
    },
    {
      key: 'onlyAdminEdit',
      title: 'Lock bill editing',
      description: 'Only admins can edit or delete recorded group expenses.',
    },
  ];

  return (
    <>
      <div className="space-y-4">
        {/* Role Banner */}
        <Card>
          <CardContent className="pt-4 sm:pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] border border-white/[0.10] text-[#F5F5F7]">
                {isGroupAdmin ? (
                  <ShieldCheck className="h-5 w-5 text-[#34D399]" />
                ) : (
                  <Shield className="h-5 w-5 text-[#A1A1AA]" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-semibold text-[#F5F5F7]">
                    {isGroupAdmin ? 'Group Admin Controls' : 'Member View'}
                  </span>
                  <Badge variant={isGroupAdmin ? 'emerald' : 'secondary'}>
                    {isGroupAdmin ? 'ADMIN' : 'READ-ONLY'}
                  </Badge>
                </div>
                <p className="text-xs text-[#71717A] mt-0.5">
                  {isGroupAdmin
                    ? 'Update group name, category, currency, and access controls.'
                    : 'Only group admins can update group settings.'}
                </p>
              </div>
            </div>

            {isGroupAdmin ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={saving}
                disabled={!form.name.trim()}
                onClick={() => void handleSave()}
                className="shrink-0"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Changes</span>
              </Button>
            ) : null}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Identity & Category */}
          <Card>
            <CardHeader>
              <CardTitle>Identity &amp; Category</CardTitle>
              <CardDescription>
                Rename group, switch category, or set base currency
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-group-name"
                  className="block text-xs font-medium text-[#A1A1AA]"
                >
                  Group name
                </label>
                <Input
                  id="settings-group-name"
                  maxLength={100}
                  disabled={!isGroupAdmin}
                  value={form.name}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#A1A1AA]">
                  Category
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {GROUP_TYPES.map((typeKey) => {
                    const cfg = GROUP_TYPE_CONFIG[typeKey];
                    const Icon = cfg.icon;
                    const active = form.type === typeKey;
                    return (
                      <button
                        key={typeKey}
                        type="button"
                        disabled={!isGroupAdmin}
                        onClick={() =>
                          setForm((prev) => ({ ...prev, type: typeKey }))
                        }
                        className={cn(
                          'flex flex-col items-center justify-center gap-1 rounded-xl border py-2 px-1.5 text-[11px] font-medium transition-colors',
                          !isGroupAdmin
                            ? 'opacity-60 cursor-not-allowed'
                            : 'cursor-pointer',
                          active
                            ? 'bg-[#10B981]/16 border-[#10B981]/45 text-[#34D399]'
                            : 'bg-[#141418] border-white/[0.08] text-[#A1A1AA] hover:text-[#F5F5F7]',
                        )}
                      >
                        <Icon className="h-3.5 w-3.5" />
                        <span className="truncate max-w-full">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="settings-group-currency"
                  className="block text-xs font-medium text-[#A1A1AA]"
                >
                  Base currency
                </label>
                <select
                  id="settings-group-currency"
                  disabled={!isGroupAdmin}
                  value={form.currency}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, currency: e.target.value }))
                  }
                  className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] focus:border-[#10B981]/60 focus:outline-none disabled:opacity-50"
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c} value={c} className="bg-[#141418] text-[#F5F5F7]">
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="settings-group-desc"
                  className="block text-xs font-medium text-[#A1A1AA]"
                >
                  Notes
                </label>
                <textarea
                  id="settings-group-desc"
                  rows={2}
                  maxLength={500}
                  disabled={!isGroupAdmin}
                  value={form.description}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, description: e.target.value }))
                  }
                  className="w-full rounded-xl bg-[#141418] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder:text-[#71717A] border border-white/[0.10] focus:border-[#10B981]/60 focus:outline-none resize-none disabled:opacity-50"
                />
              </div>
            </CardContent>
          </Card>

          {/* Privacy & Permissions */}
          <Card>
            <CardHeader>
              <CardTitle>Permissions &amp; Security</CardTitle>
              <CardDescription>
                Control join rules, passcode, and debt simplification
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-3">
              {/* Passcode toggle */}
              <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-3 space-y-2.5">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <div className="text-xs font-medium text-[#F5F5F7]">
                      Require passcode to join
                    </div>
                    <div className="text-[11px] text-[#71717A]">
                      Invitees must enter this PIN to enter
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isGroupAdmin}
                    checked={form.isPasswordProtected}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        isPasswordProtected: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#10B981] rounded cursor-pointer disabled:opacity-50"
                  />
                </label>

                {form.isPasswordProtected && isGroupAdmin ? (
                  <Input
                    type="password"
                    leadingIcon={<Lock className="h-4 w-4" />}
                    placeholder="New passcode (leave blank to keep current)"
                    maxLength={50}
                    value={form.password}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, password: e.target.value }))
                    }
                  />
                ) : null}
              </div>

              {policyItems.map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-xl bg-[#141418] border border-white/[0.08] p-3 cursor-pointer"
                >
                  <div>
                    <div className="text-xs font-medium text-[#F5F5F7]">
                      {item.title}
                    </div>
                    <div className="text-[11px] text-[#71717A]">
                      {item.description}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    disabled={!isGroupAdmin}
                    checked={form[item.key]}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        [item.key]: e.target.checked,
                      }))
                    }
                    className="h-4 w-4 accent-[#10B981] rounded cursor-pointer disabled:opacity-50 shrink-0"
                  />
                </label>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Budget Link & Ledger Export */}
        <Card>
          <CardContent className="pt-4 sm:pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#10B981]/12 border border-[#10B981]/25 text-[#34D399]">
                <Target className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#F5F5F7]">
                  Budgets &amp; Ledger Exports
                </div>
                <p className="text-xs text-[#71717A] mt-0.5">
                  Group spend so far:{' '}
                  <span className="text-[#F5F5F7] font-medium tabular-nums">
                    {formatGroupMoney(totalSpent, group.currency || 'INR')}
                  </span>
                  . Export records or tune your monthly category caps.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Link
                href={routes.budgets}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141418] border border-white/[0.12] px-3 text-xs font-medium text-[#F5F5F7] hover:bg-[#1B1B21] transition-colors"
              >
                <span>Budgets</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#71717A]" />
              </Link>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={exporting}
                onClick={() => void handleExport('csv')}
              >
                <Download className="h-3.5 w-3.5" />
                <span>CSV</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={exporting}
                onClick={() => void handleExport('json')}
              >
                <Download className="h-3.5 w-3.5" />
                <span>JSON</span>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Danger Zone */}
        <Card className="border-[#FB7185]/30 bg-[#110D0F]">
          <CardHeader>
            <CardTitle className="text-[#FB7185]">Danger Zone</CardTitle>
            <CardDescription>
              Leave this group or archive it for everyone
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-black/25 border border-white/[0.07] p-3.5">
              <div>
                <div className="text-sm font-medium text-[#F5F5F7]">
                  Leave group
                </div>
                <div className="text-xs text-[#71717A]">
                  Remove yourself from future splits. Past bills remain recorded.
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setLeaveSheetOpen(true)}
                className="border-[#FB7185]/40 text-[#FB7185] hover:bg-[#FB7185]/12 shrink-0"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Leave Group</span>
              </Button>
            </div>

            {isGroupAdmin ? (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl bg-black/25 border border-[#FB7185]/20 p-3.5">
                <div>
                  <div className="text-sm font-medium text-[#FB7185]">
                    Delete &amp; archive group
                  </div>
                  <div className="text-xs text-[#71717A]">
                    Closes invite links and removes this group from active lists.
                  </div>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  onClick={() => setDeleteSheetOpen(true)}
                  className="shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete Group</span>
                </Button>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      {/* Leave Confirmation Obsidian Sheet */}
      <Sheet
        open={leaveSheetOpen}
        onClose={() => {
          if (!leaving) setLeaveSheetOpen(false);
        }}
        title="Leave group?"
        maxWidth={420}
      >
        <div className="space-y-4 pb-1">
          {isOnlyAdmin ? (
            <div className="rounded-xl bg-[#FBBF24]/12 border border-[#FBBF24]/30 p-3.5 flex items-start gap-2.5 text-xs text-[#FBBF24]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                You are the only admin in this group. Promote another member to
                Admin in the Members tab before leaving.
              </span>
            </div>
          ) : (
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              Leave <strong className="text-[#F5F5F7]">{group.name}</strong>?
              Existing balances and settlement history will remain preserved.
            </p>
          )}

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={leaving}
              onClick={() => setLeaveSheetOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={leaving}
              disabled={isOnlyAdmin}
              onClick={() => void handleLeave()}
            >
              Yes, Leave Group
            </Button>
          </div>
        </div>
      </Sheet>

      {/* Delete Confirmation Obsidian Sheet */}
      <Sheet
        open={deleteSheetOpen}
        onClose={() => {
          if (!deleting) setDeleteSheetOpen(false);
        }}
        title="Delete group?"
        maxWidth={420}
      >
        <div className="space-y-4 pb-1">
          <p className="text-sm text-[#A1A1AA] leading-relaxed">
            Archive <strong className="text-[#F5F5F7]">{group.name}</strong>?
            Invite links will stop working and the group will be removed from
            active dashboards.
          </p>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={deleting}
              onClick={() => setDeleteSheetOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={deleting}
              onClick={() => void handleDelete()}
            >
              Delete Group
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
