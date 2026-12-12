'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  MessageCircle,
  QrCode,
  Search,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { showToast } from '@/components/feedback/Toast';
import { friendApi, userApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { FriendAvatar } from './FriendAvatar';
import {
  formatFriendName,
  formatFriendSubtitle,
  type UserSearchHit,
} from './friendTypes';

export interface AddFriendSheetProps {
  open: boolean;
  onClose: () => void;
  currentUserId?: string;
  currentUserEmail?: string | null;
  currentUserPhone?: string | null;
  personalInviteLink: string;
  onOpenQr: () => void;
  onAcceptIncoming: (friendshipId: string) => Promise<void>;
}

const PHONE_REGEX = /^\+?[0-9]{7,15}$/;

export function AddFriendSheet({
  open,
  onClose,
  currentUserId,
  currentUserEmail,
  currentUserPhone,
  personalInviteLink,
  onOpenQr,
  onAcceptIncoming,
}: AddFriendSheetProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const trimmed = query.trim();
  const isDirectEmail = trimmed.includes('@');
  const isDirectPhone = PHONE_REGEX.test(trimmed.replace(/[\s-]/g, ''));
  const isDirectInvite = isDirectEmail || isDirectPhone;

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      setSearching(false);
      setHasSearched(false);
      return;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (trimmed.length < 2) {
      setResults([]);
      setHasSearched(false);
      setSearching(false);
      return;
    }

    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      try {
        const res = await userApi.search(trimmed);
        const list = (Array.isArray(res.data?.data) ? res.data.data : []) as UserSearchHit[];
        setResults(list.filter((u) => u.id !== currentUserId));
        setHasSearched(true);
      } catch {
        setResults([]);
        setHasSearched(true);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [trimmed, open, currentUserId]);

  const handleSendToUser = async (targetId: string) => {
    if (targetId === currentUserId) {
      showToast('You cannot add yourself as a friend.', 'warning');
      return;
    }

    setBusyUserId(targetId);
    const prev = results;
    setResults((cur) =>
      cur.map((u) =>
        u.id === targetId ? { ...u, friendshipStatus: 'REQUEST_SENT' } : u,
      ),
    );

    try {
      await friendApi.request(targetId);
      showToast('Friend request sent.', 'success');
      triggerDataRefresh({ type: 'all' });
      await invalidateAppQueries([['friends'], ['header-notifications']]);
    } catch (err: unknown) {
      setResults(prev);
      const msg =
        (err as { response?: { data?: { error?: string } } })?.response?.data
          ?.error || 'Failed to send friend request.';
      showToast(msg, 'error');
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDirectInviteOrSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmed.length < 2) return;

    const myEmail = (currentUserEmail || '').toLowerCase().trim();
    const myPhone = (currentUserPhone || '').replace(/\D/g, '');
    const queryPhone = trimmed.replace(/\D/g, '');

    if (
      (myEmail && trimmed.toLowerCase() === myEmail) ||
      (myPhone && queryPhone && myPhone === queryPhone)
    ) {
      showToast('You cannot send a friend invitation to yourself.', 'warning');
      return;
    }

    if (isDirectEmail || isDirectPhone) {
      setInviting(true);
      try {
        await friendApi.request(
          isDirectEmail ? { email: trimmed } : { phone: trimmed },
        );
        showToast(`Friend invitation sent to ${trimmed}.`, 'success');
        triggerDataRefresh({ type: 'all' });
        await invalidateAppQueries([['friends'], ['header-notifications']]);
        onClose();
      } catch (err: unknown) {
        const msg =
          (err as { response?: { data?: { error?: string } } })?.response?.data
            ?.error || 'Failed to send invite.';
        showToast(msg, 'error');
      } finally {
        setInviting(false);
      }
      return;
    }

    setSearching(true);
    try {
      const res = await userApi.search(trimmed);
      const list = (Array.isArray(res.data?.data) ? res.data.data : []) as UserSearchHit[];
      setResults(list.filter((u) => u.id !== currentUserId));
      setHasSearched(true);
    } catch {
      setResults([]);
      setHasSearched(true);
    } finally {
      setSearching(false);
    }
  };

  const handleCopyInvite = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(personalInviteLink);
      setCopiedLink(true);
      showToast('Personal invite link copied.', 'success');
      setTimeout(() => setCopiedLink(false), 2200);
    }
  };

  const handleShareWhatsApp = () => {
    const text = `Hey! Join me on Owino so we can easily split bills and track shared expenses: ${personalInviteLink}`;
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Add Friends"
      subtitle="Search registered users by name, email, or phone number"
      maxWidth={540}
    >
      <div className="space-y-4 pb-1">
        <form onSubmit={handleDirectInviteOrSearch} className="space-y-2">
          <label
            htmlFor="add-friend-search"
            className="block text-xs font-medium text-[#A1A1AA]"
          >
            Name, Email, or Phone
          </label>
          <div className="flex items-center gap-2">
            <Input
              id="add-friend-search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, or +919876543210..."
              leadingIcon={<Search className="h-4 w-4" />}
              containerClassName="flex-1"
              trailingElement={
                searching ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#34D399]" />
                ) : query ? (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="p-1 text-[#71717A] hover:text-[#F5F5F7] cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null
              }
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              loading={inviting}
              disabled={searching || trimmed.length < 2}
              className="shrink-0"
            >
              {isDirectInvite ? (
                <>
                  <Send className="h-3.5 w-3.5" />
                  <span>Invite</span>
                </>
              ) : (
                <>
                  <Search className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Find</span>
                </>
              )}
            </Button>
          </div>
        </form>

        <div className="rounded-xl bg-[#10B981]/[0.08] border border-[#10B981]/25 px-3.5 py-2.5 flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 text-[#34D399] shrink-0 mt-0.5" />
          <p className="text-xs text-[#A7F3D0] leading-relaxed">
            <strong className="font-semibold text-[#34D399]">
              Mutual Confirmation:
            </strong>{' '}
            Your friend accepts the request before balances or group splits link.
          </p>
        </div>

        {/* Search Results */}
        {results.length > 0 ? (
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
              Matching Users ({results.length})
            </div>
            <div className="rounded-xl bg-[#141418] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
              {results.map((u) => {
                const displayName = formatFriendName(u.name);
                const isBusy = busyUserId === u.id;
                return (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <FriendAvatar name={u.name} avatarUrl={u.avatarUrl} />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium text-[#F5F5F7] truncate">
                          {displayName}
                        </div>
                        <div className="text-xs text-[#71717A] truncate">
                          {formatFriendSubtitle(u.email, 'Registered user')}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {u.friendshipStatus === 'FRIENDS' ? (
                        <Badge variant="emerald">
                          <Check className="h-3 w-3" />
                          <span>Connected</span>
                        </Badge>
                      ) : u.friendshipStatus === 'REQUEST_SENT' ? (
                        <Badge variant="amber">Invite Sent</Badge>
                      ) : u.friendshipStatus === 'REQUEST_RECEIVED' ? (
                        <Button
                          type="button"
                          variant="primary"
                          size="xs"
                          disabled={isBusy}
                          onClick={async () => {
                            if (!u.friendshipId) return;
                            setBusyUserId(u.id);
                            try {
                              await onAcceptIncoming(u.friendshipId);
                              onClose();
                            } finally {
                              setBusyUserId(null);
                            }
                          }}
                        >
                          Accept
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="xs"
                          loading={isBusy}
                          onClick={() => void handleSendToUser(u.id)}
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          <span>Add</span>
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : hasSearched && !searching ? (
          <div className="rounded-xl bg-[#141418] border border-white/[0.08] px-4 py-5 text-center space-y-1">
            <div className="text-sm font-medium text-[#F5F5F7]">
              No registered user matching &ldquo;{trimmed}&rdquo;
            </div>
            <p className="text-xs text-[#71717A]">
              Enter their email address or phone number above and tap Invite to send a direct invitation.
            </p>
          </div>
        ) : null}

        {/* Quick Invite Link Section */}
        <div className="border-t border-white/[0.08] pt-3.5 space-y-2.5">
          <div className="text-xs font-medium text-[#A1A1AA]">
            Or share your personal invite link
          </div>
          <div className="flex items-center gap-2">
            <Input
              value={personalInviteLink}
              readOnly
              aria-label="Personal invite link"
              containerClassName="h-10 flex-1"
              className="font-mono text-xs text-[#A1A1AA]"
            />
            <Button
              type="button"
              variant={copiedLink ? 'emerald-outline' : 'secondary'}
              size="sm"
              onClick={handleCopyInvite}
              aria-label="Copy personal invite link"
            >
              {copiedLink ? (
                <Check className="h-3.5 w-3.5 text-[#34D399]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedLink ? 'Copied' : 'Copy'}</span>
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
              onClick={() => {
                onClose();
                onOpenQr();
              }}
            >
              <QrCode className="h-3.5 w-3.5" />
              <span>Show My QR</span>
            </Button>
          </div>
        </div>
      </div>
    </Sheet>
  );
}
