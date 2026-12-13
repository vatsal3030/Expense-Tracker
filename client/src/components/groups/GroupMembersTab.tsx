'use client';

import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Check,
  Copy,
  MessageCircle,
  QrCode,
  Shield,
  ShieldCheck,
  ShieldOff,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import Sheet from '@/components/ui/Sheet';
import UserAvatar from '@/components/common/UserAvatar';
import { showToast } from '@/components/feedback/Toast';
import { groupApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import {
  cleanMemberName,
  getInviteUrl,
  isCurrentUserTarget,
  isSyntheticUser,
  type GroupMemberRecord,
  type GroupRecord,
} from './groupTypes';

export interface GroupMembersTabProps {
  group: GroupRecord;
  isGroupAdmin: boolean;
  authUser?: { id?: string; email?: string; user_metadata?: Record<string, unknown> } | null;
  profile?: { id?: string; email?: string; name?: string; supabaseId?: string | null } | null;
  onOpenQr: () => void;
  addSheetOpen: boolean;
  onOpenAddSheet: () => void;
  onCloseAddSheet: () => void;
  onRefreshGroup: () => void;
}

export function GroupMembersTab({
  group,
  isGroupAdmin,
  authUser,
  profile,
  onOpenQr,
  addSheetOpen,
  onOpenAddSheet,
  onCloseAddSheet,
  onRefreshGroup,
}: GroupMembersTabProps) {
  const queryClient = useQueryClient();
  const [copied, setCopied] = useState(false);
  const [contactInput, setContactInput] = useState('');
  const [addingMember, setAddingMember] = useState(false);
  const [memberActionBusyId, setMemberActionBusyId] = useState<string | null>(null);
  const [removeTarget, setRemoveTarget] = useState<GroupMemberRecord | null>(null);
  const [removing, setRemoving] = useState(false);

  const members = group.members ?? [];
  const canInvite = !group.onlyAdminInvite || isGroupAdmin;
  const inviteLink = getInviteUrl(group.id);

  const handleCopyInvite = () => {
    if (!inviteLink || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    showToast('Invite link copied', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareWhatsApp = () => {
    const text = `Join "${group.name}" on Owino to split bills: ${inviteLink}`;
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`,
      '_blank',
    );
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (addingMember) return;
    const contact = contactInput.trim();
    if (!contact) return;

    setAddingMember(true);
    const isEmail = contact.includes('@');
    try {
      await groupApi.addMember(
        group.id,
        isEmail ? { email: contact } : { phone: contact },
      );
      showToast(`Added ${contact} to ${group.name}`, 'success');
      setContactInput('');
      onCloseAddSheet();
      triggerDataRefresh({ type: 'group' });
      void invalidateAppQueries([['group', group.id], ['groups']]);
      onRefreshGroup();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Could not add member. Check email or phone format.';
      showToast(msg, 'error');
    } finally {
      setAddingMember(false);
    }
  };

  const handleToggleRole = async (member: GroupMemberRecord) => {
    const targetId = member.userId || member.user?.id || member.id;
    if (!targetId || memberActionBusyId === targetId) return;
    const nextRole = member.role === 'ADMIN' ? 'MEMBER' : 'ADMIN';
    const displayName = cleanMemberName(member.user?.name);
    const prevGroup = queryClient.getQueryData<GroupRecord>(['group', group.id]);

    setMemberActionBusyId(targetId);
    queryClient.setQueryData<GroupRecord>(['group', group.id], (old) => {
      if (!old) return old;
      return {
        ...old,
        members: (old.members ?? []).map((m) =>
          (m.userId || m.user?.id || m.id) === targetId ? { ...m, role: nextRole } : m,
        ),
      };
    });

    try {
      await groupApi.updateMemberRole(group.id, targetId, nextRole);
      showToast(
        nextRole === 'ADMIN'
          ? `${displayName} is now an admin`
          : `${displayName} changed to member`,
        'success',
      );
      triggerDataRefresh({ type: 'group' });
      void invalidateAppQueries([['group', group.id], ['groups']]);
      onRefreshGroup();
    } catch (err: unknown) {
      if (prevGroup !== undefined) {
        queryClient.setQueryData(['group', group.id], prevGroup);
      }
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Could not update member role.';
      showToast(msg, 'error');
    } finally {
      setMemberActionBusyId(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (!removeTarget || removing) return;
    const targetId =
      removeTarget.userId || removeTarget.user?.id || removeTarget.id;
    if (!targetId) return;
    const displayName = cleanMemberName(removeTarget.user?.name);
    const prevGroup = queryClient.getQueryData<GroupRecord>(['group', group.id]);

    setRemoving(true);
    queryClient.setQueryData<GroupRecord>(['group', group.id], (old) => {
      if (!old) return old;
      return {
        ...old,
        members: (old.members ?? []).filter(
          (m) => (m.userId || m.user?.id || m.id) !== targetId,
        ),
      };
    });
    setRemoveTarget(null);

    try {
      await groupApi.removeMember(group.id, targetId);
      showToast(`Removed ${displayName}`, 'info');
      triggerDataRefresh({ type: 'group' });
      void invalidateAppQueries([
        ['group', group.id],
        ['group-balances', group.id],
        ['groups'],
      ]);
      onRefreshGroup();
    } catch (err: unknown) {
      if (prevGroup !== undefined) {
        queryClient.setQueryData(['group', group.id], prevGroup);
      }
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Could not remove member.';
      showToast(msg, 'error');
    } finally {
      setRemoving(false);
    }
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Members List */}
        <Card className="lg:col-span-7 overflow-hidden">
          <CardHeader className="border-b border-white/[0.07] flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Members ({members.length})</CardTitle>
              <CardDescription>
                Active participants and permissions
              </CardDescription>
            </div>
            {canInvite ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onOpenAddSheet}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add Member</span>
              </Button>
            ) : (
              <Badge variant="outline">Admin invites only</Badge>
            )}
          </CardHeader>

          <CardContent className="p-0">
            <div className="divide-y divide-white/[0.07]">
              {members.map((member, index) => {
                const memberId = member.userId || member.user?.id || String(index);
                const isSelf = isCurrentUserTarget(member, authUser, profile);
                const name = cleanMemberName(member.user?.name);
                const synthetic = isSyntheticUser(member.user);
                const handle =
                  !synthetic && member.user?.username
                    ? `@${member.user.username}`
                    : null;
                const subtitle = synthetic
                  ? member.user?.phone || 'Group member'
                  : member.user?.email || member.user?.phone || 'Group member';
                const isAdminRole = member.role === 'ADMIN';
                const busy = memberActionBusyId === memberId;

                return (
                  <div
                    key={memberId}
                    className="flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <UserAvatar
                        name={member.user?.name}
                        avatarUrl={member.user?.avatarUrl}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                          <span className="text-sm font-medium text-[#F5F5F7] truncate">
                            {name}
                            {isSelf ? ' (You)' : ''}
                          </span>
                          {handle ? (
                            <span className="text-[11px] font-mono text-[#71717A] truncate">
                              {handle}
                            </span>
                          ) : null}
                        </div>
                        <div className="text-xs text-[#71717A] truncate">
                          {subtitle}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <Badge variant={isAdminRole ? 'amber' : 'secondary'}>
                        {isAdminRole ? 'ADMIN' : 'MEMBER'}
                      </Badge>

                      {isGroupAdmin && !isSelf ? (
                        <div className="flex items-center gap-1 ml-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleRole(member)}
                            title={
                              isAdminRole ? 'Remove admin role' : 'Make admin'
                            }
                            aria-label={
                              isAdminRole
                                ? `Remove admin role from ${name}`
                                : `Make ${name} admin`
                            }
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer disabled:opacity-45"
                          >
                            {isAdminRole ? (
                              <ShieldOff className="h-3.5 w-3.5" />
                            ) : (
                              <ShieldCheck className="h-3.5 w-3.5 text-[#FBBF24]" />
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setRemoveTarget(member)}
                            title={`Remove ${name}`}
                            aria-label={`Remove ${name} from group`}
                            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#A1A1AA] hover:text-[#FB7185] hover:bg-[#FB7185]/12 transition-colors cursor-pointer disabled:opacity-45"
                          >
                            <UserMinus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Invite & Share Card */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Invite &amp; Share</CardTitle>
            <CardDescription>
              Share this link or scan the group QR code to add friends
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-3.5">
            {(group.isPasswordProtected || group.requireAdminApproval) ? (
              <div className="rounded-xl bg-[#141418] border border-white/[0.09] p-3 space-y-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F5F7]">
                  <Shield className="h-3.5 w-3.5 text-[#34D399]" />
                  <span>Access protection enabled</span>
                </div>
                <p className="text-[11px] text-[#71717A] leading-relaxed">
                  {group.isPasswordProtected
                    ? 'Passcode required when joining via link. '
                    : ''}
                  {group.requireAdminApproval
                    ? 'New joins require admin approval.'
                    : ''}
                </p>
              </div>
            ) : null}

            <div className="flex items-center gap-2">
              <Input
                value={inviteLink}
                readOnly
                aria-label="Group invite link"
                className="font-mono text-xs text-[#A1A1AA]"
              />
              <Button
                type="button"
                variant={copied ? 'emerald-outline' : 'primary'}
                size="sm"
                onClick={handleCopyInvite}
                className="shrink-0"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleShareWhatsApp}
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#34D399]" />
                <span>WhatsApp</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onOpenQr}
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>Group QR</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Add Member Sheet */}
      <Sheet
        open={addSheetOpen}
        onClose={onCloseAddSheet}
        title={`Invite to ${group.name}`}
        subtitle="Add a friend directly or share the invite link"
        maxWidth={480}
      >
        <div className="space-y-4 pb-1">
          <form onSubmit={handleAddMember} className="space-y-3">
            <div className="space-y-1.5">
              <label
                htmlFor="add-member-contact"
                className="block text-xs font-medium text-[#A1A1AA]"
              >
                Email address or phone number
              </label>
              <Input
                id="add-member-contact"
                placeholder="friend@email.com or +919876543210"
                value={contactInput}
                onChange={(e) => setContactInput(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onCloseAddSheet}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={addingMember}
                disabled={!contactInput.trim()}
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Add Member</span>
              </Button>
            </div>
          </form>

          <div className="border-t border-white/[0.08] pt-3.5 space-y-2.5">
            <div className="text-xs font-medium text-[#A1A1AA]">
              Or share group invite link
            </div>
            <div className="flex items-center gap-2">
              <Input
                value={inviteLink}
                readOnly
                className="font-mono text-xs text-[#A1A1AA]"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleCopyInvite}
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#34D399]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </Button>
            </div>
          </div>
        </div>
      </Sheet>

      {/* Remove Member Confirmation Sheet */}
      <Sheet
        open={Boolean(removeTarget)}
        onClose={() => {
          if (!removing) setRemoveTarget(null);
        }}
        title="Remove member?"
        subtitle="They will lose access to future bills in this group"
        maxWidth={420}
      >
        <div className="space-y-4 pb-1">
          <p className="text-sm text-[#A1A1AA] leading-relaxed">
            Are you sure you want to remove{' '}
            <strong className="text-[#F5F5F7]">
              {cleanMemberName(removeTarget?.user?.name)}
            </strong>{' '}
            from {group.name}? Past expense records remain preserved.
          </p>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={removing}
              onClick={() => setRemoveTarget(null)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              loading={removing}
              onClick={() => void handleConfirmRemove()}
            >
              Remove Member
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
