'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Lock, Shield, Users } from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { showToast } from '@/components/feedback/Toast';
import { groupApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { cn } from '@/lib/utils';
import {
  GROUP_TYPES,
  GROUP_TYPE_CONFIG,
  SUPPORTED_CURRENCIES,
  type GroupRecord,
} from './groupTypes';

export interface CreateGroupSheetProps {
  open: boolean;
  onClose: () => void;
  onCreated?: (group: GroupRecord) => void;
}

const INITIAL_FORM = {
  name: '',
  description: '',
  type: 'FRIENDS',
  currency: 'INR',
  requireApproval: false,
  isPasswordProtected: false,
  password: '',
  inviteContacts: '',
};

export function CreateGroupSheet({
  open,
  onClose,
  onCreated,
}: CreateGroupSheetProps) {
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleClose = () => {
    if (submitting) return;
    setErrorMsg('');
    onClose();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      setErrorMsg('Please enter a group name.');
      return;
    }
    if (name.length > 100) {
      setErrorMsg('Group name cannot exceed 100 characters.');
      return;
    }
    if (form.description.length > 500) {
      setErrorMsg('Description cannot exceed 500 characters.');
      return;
    }
    if (form.isPasswordProtected && !form.password.trim()) {
      setErrorMsg('Please enter a passcode or disable passcode protection.');
      return;
    }

    setSubmitting(true);
    setErrorMsg('');

    const optimisticId = `temp_group_${Date.now()}`;
    const optimisticGroup: GroupRecord = {
      id: optimisticId,
      name,
      description: form.description.trim() || null,
      type: form.type,
      currency: form.currency,
      isPasswordProtected: form.isPasswordProtected,
      requireAdminApproval: form.requireApproval,
      userNetBalance: 0,
      _count: { members: 1, expenses: 0 },
      members: profile?.id
        ? [
            {
              id: optimisticId,
              userId: profile.id,
              role: 'ADMIN',
              user: {
                id: profile.id,
                name: profile.name || user?.email?.split('@')[0] || 'You',
                avatarUrl: profile.avatarUrl ?? null,
              },
            },
          ]
        : [],
    };

    const previousGroups = queryClient.getQueriesData<GroupRecord[]>({
      queryKey: ['groups'],
    });
    queryClient.setQueriesData<GroupRecord[]>(
      { queryKey: ['groups'] },
      (old) => (Array.isArray(old) ? [optimisticGroup, ...old] : [optimisticGroup]),
    );

    try {
      const payload = {
        name,
        description: form.description.trim() || undefined,
        type: form.type,
        currency: form.currency,
        password: form.isPasswordProtected ? form.password.trim() : undefined,
        requireAdminApproval: form.requireApproval,
      };

      const res = await groupApi.create(payload);
      const created = res.data?.data as GroupRecord | undefined;

      if (created?.id) {
        queryClient.setQueriesData<GroupRecord[]>(
          { queryKey: ['groups'] },
          (old) =>
            Array.isArray(old)
              ? old.map((g) => (g.id === optimisticId ? { ...optimisticGroup, ...created } : g))
              : [created],
        );
      }

      if (form.inviteContacts.trim() && created?.id) {
        const contacts = form.inviteContacts
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean);

        await Promise.allSettled(
          contacts.map((contact) =>
            contact.includes('@')
              ? groupApi.addMember(created.id, { email: contact })
              : groupApi.addMember(created.id, { phone: contact }),
          ),
        );
      }

      showToast(`Created "${name}"`, 'success');
      triggerDataRefresh({ type: 'group', data: created });
      await invalidateAppQueries([['groups'], ['dashboard']]);
      setForm(INITIAL_FORM);
      onClose();
      if (created) {
        onCreated?.(created);
      }
    } catch (err: unknown) {
      for (const [key, data] of previousGroups) {
        queryClient.setQueryData(key, data);
      }
      const apiErr =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Failed to create group. Please try again.';
      setErrorMsg(apiErr);
      showToast(apiErr, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={handleClose}
      title="New Group"
      subtitle="Split bills, trips, and shared expenses"
      maxWidth={520}
    >
      <form onSubmit={handleCreate} className="space-y-4 pb-1">
        {errorMsg ? (
          <div
            role="alert"
            className="rounded-lg bg-[#FB7185]/12 border border-[#FB7185]/35 px-3.5 py-2.5 text-xs font-medium text-[#FB7185]"
          >
            {errorMsg}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="create-group-name"
            className="block text-xs font-medium text-[#A1A1AA]"
          >
            Group name <span className="text-[#FB7185]">*</span>
          </label>
          <Input
            id="create-group-name"
            placeholder="e.g. Goa Trip, Flat 402, Office Lunch"
            maxLength={100}
            value={form.name}
            onChange={(e) => {
              setForm((prev) => ({ ...prev, name: e.target.value }));
              setErrorMsg('');
            }}
            required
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
                  onClick={() => setForm((prev) => ({ ...prev, type: typeKey }))}
                  className={cn(
                    'flex flex-col items-center justify-center gap-1 rounded-lg border py-2 px-1.5 text-[11px] font-medium transition-colors cursor-pointer',
                    active
                      ? 'bg-[#10B981]/16 border-[#10B981]/45 text-[#34D399]'
                      : 'bg-[#141418] border-white/[0.08] text-[#A1A1AA] hover:text-[#F5F5F7] hover:border-white/[0.16]',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="truncate max-w-full">{cfg.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="create-group-currency"
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Currency
            </label>
            <select
              id="create-group-currency"
              value={form.currency}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, currency: e.target.value }))
              }
              className="flex h-11 w-full rounded-xl bg-[#141418] px-3.5 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20"
            >
              {SUPPORTED_CURRENCIES.slice(0, 6).map((curr) => (
                <option key={curr} value={curr} className="bg-[#141418] text-[#F5F5F7]">
                  {curr}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="create-group-invites"
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Invite members (optional)
            </label>
            <Input
              id="create-group-invites"
              leadingIcon={<Users className="h-4 w-4" />}
              placeholder="email or +9198..."
              value={form.inviteContacts}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, inviteContacts: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="create-group-desc"
            className="block text-xs font-medium text-[#A1A1AA]"
          >
            Notes (optional)
          </label>
          <textarea
            id="create-group-desc"
            rows={2}
            maxLength={500}
            placeholder="Shared rules or trip details..."
            value={form.description}
            onChange={(e) =>
              setForm((prev) => ({ ...prev, description: e.target.value }))
            }
            className="w-full rounded-xl bg-[#141418] px-3.5 py-2.5 text-sm text-[#F5F5F7] placeholder:text-[#71717A] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none focus:ring-2 focus:ring-[#10B981]/20 resize-none"
          />
        </div>

        {/* Access & Privacy Options */}
        <div className="rounded-xl bg-[#141418] border border-white/[0.08] p-3.5 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F5F7]">
            <Shield className="h-3.5 w-3.5 text-[#34D399]" />
            <span>Access controls</span>
          </div>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-xs font-medium text-[#F5F5F7]">
                Require admin approval
              </div>
              <div className="text-[11px] text-[#71717A]">
                Approve new join requests before entry
              </div>
            </div>
            <input
              type="checkbox"
              checked={form.requireApproval}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, requireApproval: e.target.checked }))
              }
              className="h-4 w-4 accent-[#10B981] rounded cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-xs font-medium text-[#F5F5F7]">
                Passcode protection
              </div>
              <div className="text-[11px] text-[#71717A]">
                Require a PIN when joining via invite link
              </div>
            </div>
            <input
              type="checkbox"
              checked={form.isPasswordProtected}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  isPasswordProtected: e.target.checked,
                }))
              }
              className="h-4 w-4 accent-[#10B981] rounded cursor-pointer"
            />
          </label>

          {form.isPasswordProtected ? (
            <Input
              type="password"
              leadingIcon={<Lock className="h-4 w-4" />}
              placeholder="Enter 4-6 digit PIN or passcode"
              maxLength={50}
              value={form.password}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, password: e.target.value }))
              }
            />
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={!form.name.trim()}
          >
            Create Group
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
