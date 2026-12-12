'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Lock,
  Receipt,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';
import BrandLogo from '@/components/brand/BrandLogo';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeletons';
import { showToast } from '@/components/feedback/Toast';
import {
  GROUP_TYPE_CONFIG,
  cleanMemberName,
  getMemberInitials,
} from '@/components/groups/groupTypes';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { groupApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';

interface PublicGroupInfo {
  id: string;
  name: string;
  description?: string;
  type?: string;
  currency?: string;
  memberCount: number;
  expenseCount: number;
  adminName?: string;
  admin?: { name?: string };
  isPasswordProtected?: boolean;
  requireAdminApproval?: boolean;
  isMember?: boolean;
  mutualFriends?: Array<{ id: string; name: string }>;
  members?: Array<{ id: string; name: string }>;
  rules?: string[];
}

function JoinGroupSkeleton() {
  return (
    <div className="min-h-screen bg-[#060608] flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="mb-6">
        <Skeleton className="h-9 w-32 rounded-xl" />
      </div>
      <div className="w-full max-w-md rounded-2xl bg-[#0D0D10] border border-white/[0.09] p-6 space-y-5">
        <div className="flex flex-col items-center gap-3">
          <Skeleton className="h-16 w-16 rounded-2xl" />
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-3.5 w-36" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
          <Skeleton className="h-16 rounded-xl" />
        </div>
        <Skeleton className="h-11 w-full rounded-full" />
      </div>
    </div>
  );
}

export default function JoinGroupPage() {
  const router = useRouter();
  const params = useParams();
  const id = params?.id as string;
  const { user, loading: authLoading } = useAuth();

  const [passcode, setPasscode] = useState('');
  const [joining, setJoining] = useState(false);
  const [actionError, setActionError] = useState('');
  const [guidelinesOpen, setGuidelinesOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'info';
    text: string;
  } | null>(null);

  const {
    data: groupInfo,
    isLoading,
    isError,
    error: queryError,
    refetch,
    isFetching,
  } = useQuery<PublicGroupInfo>({
    queryKey: ['group-public', id, user?.id ?? 'guest'],
    enabled: Boolean(id),
    retry: false,
    queryFn: async () => {
      const res = await groupApi.getPublicInfo(id);
      return res.data?.data as PublicGroupInfo;
    },
  });

  const handleJoin = async () => {
    if (!user) {
      router.push(`${routes.auth.login}?redirect=${routes.groupJoin(id)}`);
      return;
    }

    setActionError('');
    setJoining(true);
    try {
      const res = await groupApi.join(id, {
        passcode: passcode.trim() || undefined,
      });
      const status = res.data?.data?.status;

      triggerDataRefresh({ type: 'group' });
      await invalidateAppQueries([['groups'], ['group', id], ['dashboard']]);

      if (status === 'PENDING_APPROVAL') {
        const msg =
          res.data?.data?.message ||
          'Join request sent. An admin will review and approve your access.';
        setStatusMessage({ type: 'info', text: msg });
        showToast(msg, 'info');
      } else {
        setStatusMessage({
          type: 'success',
          text: 'You have joined the group.',
        });
        showToast(`Joined ${groupInfo?.name || 'group'}`, 'success');
        router.push(routes.groupDetail(id));
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Could not join group. Please check the passcode.';
      setActionError(msg);
      showToast(msg, 'error');
    } finally {
      setJoining(false);
    }
  };

  if (isLoading || authLoading) {
    return <JoinGroupSkeleton />;
  }

  const queryErrorText =
    (queryError as { response?: { data?: { error?: string } } })?.response?.data
      ?.error || 'This group invite link is invalid or no longer active.';

  const typeKey = (groupInfo?.type || 'OTHER').toUpperCase();
  const typeCfg = GROUP_TYPE_CONFIG[typeKey] || GROUP_TYPE_CONFIG.OTHER;
  const TypeIcon = typeCfg.icon;

  const mutualFriends = groupInfo?.mutualFriends ?? [];
  const previewMembers = groupInfo?.members ?? [];

  return (
    <div className="min-h-screen bg-[#060608] text-[#F5F5F7] relative overflow-hidden flex flex-col items-center justify-center p-4 sm:p-6">
      {/* Subtle Pure Obsidian Emerald Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-16 h-[420px] w-[420px] rounded-full bg-[#10B981]/10 blur-[110px]"
      />

      <div className="relative z-10 mb-6">
        <BrandLogo size="md" />
      </div>

      <div className="relative z-10 w-full max-w-md">
        {isError || !groupInfo ? (
          <ErrorState
            title="Invite link unavailable"
            message={queryErrorText}
            onRetry={() => void refetch()}
            retrying={isFetching}
            action={
              <Link
                href={routes.dashboard}
                className="inline-flex h-9 items-center rounded-xl bg-[#141418] border border-white/[0.12] px-3 text-xs font-medium text-[#F5F5F7] hover:bg-[#1B1B21] transition-colors"
              >
                Dashboard
              </Link>
            }
          />
        ) : (
          <Card variant="elevated" className="overflow-hidden">
            <CardContent className="pt-6 pb-6 px-5 sm:px-6 space-y-5 text-center">
              {/* Group Hero Badge */}
              <div className="flex flex-col items-center">
                <div
                  className={cn(
                    'flex h-16 w-16 items-center justify-center rounded-2xl border text-2xl font-bold',
                    typeCfg.iconBoxClass,
                  )}
                >
                  {groupInfo.name.charAt(0).toUpperCase() || 'G'}
                </div>

                <span className="mt-4 text-[11px] font-semibold uppercase tracking-[0.09em] text-[#34D399]">
                  Owino Group Invite
                </span>

                <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#F5F5F7]">
                  {groupInfo.name}
                </h1>

                <p className="mt-1 text-xs text-[#A1A1AA]">
                  Created by{' '}
                  <strong className="text-[#F5F5F7] font-medium">
                    {cleanMemberName(
                      groupInfo.admin?.name || groupInfo.adminName || 'Admin',
                    )}
                  </strong>
                </p>
              </div>

              {/* Badges Row */}
              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                    typeCfg.badgeClass,
                  )}
                >
                  <TypeIcon className="h-3 w-3" />
                  <span>{typeCfg.label}</span>
                </span>
                <Badge variant="outline">{groupInfo.currency || 'INR'}</Badge>
                {groupInfo.isPasswordProtected ? (
                  <Badge variant="amber">
                    <Lock className="h-3 w-3" />
                    <span>Passcode</span>
                  </Badge>
                ) : null}
                {groupInfo.requireAdminApproval ? (
                  <Badge variant="secondary">
                    <Shield className="h-3 w-3" />
                    <span>Approval required</span>
                  </Badge>
                ) : null}
              </div>

              {/* Mutual Friends / Member Stack */}
              {mutualFriends.length > 0 ? (
                <div className="flex items-center gap-3 rounded-xl bg-[#10B981]/10 border border-[#10B981]/25 p-3 text-left">
                  <div className="flex items-center -space-x-1.5 shrink-0">
                    {mutualFriends.slice(0, 3).map((friend) => (
                      <span
                        key={friend.id}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#1B1B21] border border-[#0D0D10] ring-1 ring-[#10B981]/35 text-[11px] font-semibold text-[#F5F5F7]"
                      >
                        {getMemberInitials(friend.name)}
                      </span>
                    ))}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-[#F5F5F7]">
                      {mutualFriends.length === 1
                        ? `${cleanMemberName(mutualFriends[0].name)} is in this group`
                        : `${cleanMemberName(mutualFriends[0].name)} and ${mutualFriends.length - 1} more friend${mutualFriends.length > 2 ? 's' : ''} are here`}
                    </div>
                    <div className="text-[11px] text-[#A1A1AA]">
                      Friends from your network
                    </div>
                  </div>
                </div>
              ) : previewMembers.length > 0 ? (
                <div className="flex items-center gap-3 rounded-xl bg-[#0D0D10] border border-white/[0.08] p-3 text-left">
                  <div className="flex items-center -space-x-1.5 shrink-0">
                    {previewMembers.slice(0, 4).map((m) => (
                      <span
                        key={m.id}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#1B1B21] border border-[#0D0D10] ring-1 ring-white/[0.12] text-[10px] font-semibold text-[#F5F5F7]"
                      >
                        {getMemberInitials(m.name)}
                      </span>
                    ))}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#F5F5F7] tabular-nums">
                      {groupInfo.memberCount}{' '}
                      {groupInfo.memberCount === 1 ? 'member' : 'members'}
                    </div>
                    <div className="text-[11px] text-[#71717A]">
                      Active shared ledger
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Snapshot Metrics */}
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-[#0D0D10] border border-white/[0.08] p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[#71717A] flex items-center justify-center gap-1">
                    <Users className="h-3 w-3" />
                    <span>Members</span>
                  </div>
                  <div className="mt-1 text-base font-bold text-[#F5F5F7] tabular-nums">
                    {groupInfo.memberCount || 1}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0D0D10] border border-white/[0.08] p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[#71717A] flex items-center justify-center gap-1">
                    <Receipt className="h-3 w-3" />
                    <span>Bills</span>
                  </div>
                  <div className="mt-1 text-base font-bold text-[#F5F5F7] tabular-nums">
                    {groupInfo.expenseCount || 0}
                  </div>
                </div>
                <div className="rounded-xl bg-[#0D0D10] border border-white/[0.08] p-2.5">
                  <div className="text-[10px] uppercase tracking-wider text-[#71717A]">
                    Currency
                  </div>
                  <div className="mt-1 text-base font-bold text-[#F5F5F7]">
                    {groupInfo.currency || 'INR'}
                  </div>
                </div>
              </div>

              {/* Group Guidelines Collapsible */}
              <div className="rounded-xl bg-[#0D0D10] border border-white/[0.08] overflow-hidden text-left">
                <button
                  type="button"
                  onClick={() => setGuidelinesOpen((prev) => !prev)}
                  className="w-full flex items-center justify-between px-3.5 py-2.5 text-xs font-medium text-[#F5F5F7] hover:bg-white/[0.03] transition-colors cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" />
                    <span>Group guidelines</span>
                  </span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 text-[#71717A] transition-transform duration-150',
                      guidelinesOpen && 'rotate-180',
                    )}
                  />
                </button>

                {guidelinesOpen ? (
                  <div className="px-3.5 pb-3 pt-1 space-y-2 border-t border-white/[0.06]">
                    {groupInfo.description ? (
                      <p className="text-xs text-[#A1A1AA] leading-relaxed">
                        {groupInfo.description}
                      </p>
                    ) : null}
                    <ul className="space-y-1.5">
                      {(groupInfo.rules ?? [
                        'All group expenses and splits update in real time.',
                      ]).map((rule, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 text-[11px] text-[#71717A] leading-relaxed"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399] shrink-0 mt-0.5" />
                          <span>{rule}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>

              {actionError ? (
                <div
                  role="alert"
                  className="rounded-xl bg-[#FB7185]/12 border border-[#FB7185]/35 px-3.5 py-2.5 text-xs text-[#FB7185] text-left"
                >
                  {actionError}
                </div>
              ) : null}

              {statusMessage ? (
                <div
                  className={cn(
                    'rounded-xl border px-3.5 py-2.5 text-xs text-left flex items-start gap-2',
                    statusMessage.type === 'success'
                      ? 'bg-[#10B981]/12 border-[#10B981]/30 text-[#34D399]'
                      : 'bg-white/[0.05] border-white/[0.12] text-[#F5F5F7]',
                  )}
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{statusMessage.text}</span>
                </div>
              ) : null}

              {groupInfo.isPasswordProtected && !groupInfo.isMember && user ? (
                <Input
                  type="password"
                  leadingIcon={<Lock className="h-4 w-4" />}
                  placeholder="Enter group passcode"
                  aria-label="Group passcode"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                />
              ) : null}

              {groupInfo.isMember ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="w-full rounded-full"
                  onClick={() => router.push(routes.groupDetail(id))}
                >
                  <span>Open Group</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : !user ? (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="w-full rounded-full"
                  onClick={() =>
                    router.push(
                      `${routes.auth.login}?redirect=${routes.groupJoin(id)}`,
                    )
                  }
                >
                  <span>Sign In to Join Group</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  loading={joining}
                  disabled={
                    Boolean(groupInfo.isPasswordProtected) && !passcode.trim()
                  }
                  className="w-full rounded-full"
                  onClick={() => void handleJoin()}
                >
                  <span>Join {groupInfo.name}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              )}

              <p className="text-[11px] text-[#71717A] pt-1">
                Balances and expenses are visible only to group members.
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
