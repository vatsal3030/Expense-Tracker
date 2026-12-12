import { shortName } from '@/lib/utils';

export interface FriendUser {
  id: string;
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  phone?: string | null;
  upiId?: string | null;
}

export interface FriendListItem {
  friendshipId: string;
  friend: FriendUser;
  since?: string;
}

export interface FriendRequestItem {
  id: string;
  userId?: string;
  friendId?: string;
  status?: string;
  createdAt?: string;
  user?: FriendUser | null;
  friend?: FriendUser | null;
}

export type FriendshipRelationStatus =
  | 'NONE'
  | 'FRIENDS'
  | 'REQUEST_SENT'
  | 'REQUEST_RECEIVED';

export interface UserSearchHit {
  id: string;
  name: string;
  email?: string | null;
  avatarUrl?: string | null;
  friendshipStatus: FriendshipRelationStatus;
  friendshipId: string | null;
}

export interface FriendMutualGroup {
  id: string;
  name: string;
  imageUrl?: string | null;
  type?: string;
  memberCount: number;
}

export interface FriendPublicProfile {
  id: string;
  name: string;
  avatarUrl?: string | null;
  memberSince: string;
  defaultCurrency?: string;
  friendshipStatus: FriendshipRelationStatus;
  friendshipId: string | null;
  friendsSince?: string | null;
  mutualGroups: FriendMutualGroup[];
  netBalance: number;
  fairScoreTier: string;
}

export interface SimplifiedDebtEntry {
  from: { id: string; name?: string | null; avatarUrl?: string | null };
  to: { id: string; name?: string | null; avatarUrl?: string | null };
  amount: number;
  groupId?: string;
  groupName?: string;
}

export interface FriendBalanceInfo {
  net: number;
  groupId?: string;
  groupName?: string;
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeFriendBalanceMap(
  debts: SimplifiedDebtEntry[],
  profileId?: string,
  supabaseId?: string,
): Map<string, FriendBalanceInfo> {
  const map = new Map<string, FriendBalanceInfo>();
  if (!Array.isArray(debts) || (!profileId && !supabaseId)) return map;

  const isMe = (id?: string) =>
    Boolean(id && ((profileId && id === profileId) || (supabaseId && id === supabaseId)));

  for (const debt of debts) {
    const amount = Number(debt.amount) || 0;
    if (amount <= 0.005) continue;

    if (isMe(debt.from?.id) && debt.to?.id && !isMe(debt.to.id)) {
      const prev = map.get(debt.to.id);
      map.set(debt.to.id, {
        net: round2((prev?.net ?? 0) - amount),
        groupId: prev?.groupId ?? debt.groupId,
        groupName: prev?.groupName ?? debt.groupName,
      });
    } else if (isMe(debt.to?.id) && debt.from?.id && !isMe(debt.from.id)) {
      const prev = map.get(debt.from.id);
      map.set(debt.from.id, {
        net: round2((prev?.net ?? 0) + amount),
        groupId: prev?.groupId ?? debt.groupId,
        groupName: prev?.groupName ?? debt.groupName,
      });
    }
  }

  return map;
}

export function formatFriendName(name?: string | null): string {
  const formatted = shortName(name);
  return formatted || 'Member';
}

export function getFriendInitials(name?: string | null): string {
  const clean = formatFriendName(name);
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
}

export function formatFriendSubtitle(
  email?: string | null,
  fallback = 'Mutual contact',
): string {
  if (!email) return fallback;
  const lower = email.toLowerCase();
  if (
    lower.endsWith('@invited.fairshare.local') ||
    lower.endsWith('@fairshare.local') ||
    lower.includes('guest_')
  ) {
    return fallback;
  }
  return email;
}
