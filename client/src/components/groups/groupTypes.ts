import {
  Home,
  Plane,
  Heart,
  Building2,
  Users,
  UserCheck,
  Briefcase,
  Layers,
  type LucideIcon,
} from 'lucide-react';
import { formatINR, shortName } from '@/lib/utils';

export type GroupTypeKey =
  | 'HOME'
  | 'TRIP'
  | 'COUPLE'
  | 'OFFICE'
  | 'FRIENDS'
  | 'FAMILY'
  | 'PROJECT'
  | 'OTHER';

export interface GroupTypeMeta {
  label: string;
  icon: LucideIcon;
  badgeClass: string;
  iconBoxClass: string;
}

export const GROUP_TYPES: readonly GroupTypeKey[] = [
  'FRIENDS',
  'TRIP',
  'HOME',
  'COUPLE',
  'OFFICE',
  'FAMILY',
  'PROJECT',
  'OTHER',
] as const;

export const GROUP_TYPE_CONFIG: Record<string, GroupTypeMeta> = {
  HOME: {
    label: 'Home',
    icon: Home,
    badgeClass: 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30',
    iconBoxClass: 'bg-[#10B981]/12 text-[#34D399] border-[#10B981]/25',
  },
  TRIP: {
    label: 'Trip',
    icon: Plane,
    badgeClass: 'bg-[#FBBF24]/14 text-[#FBBF24] border-[#FBBF24]/30',
    iconBoxClass: 'bg-[#FBBF24]/12 text-[#FBBF24] border-[#FBBF24]/25',
  },
  COUPLE: {
    label: 'Couple',
    icon: Heart,
    badgeClass: 'bg-[#FB7185]/14 text-[#FB7185] border-[#FB7185]/30',
    iconBoxClass: 'bg-[#FB7185]/12 text-[#FB7185] border-[#FB7185]/25',
  },
  OFFICE: {
    label: 'Office',
    icon: Building2,
    badgeClass: 'bg-[#2DD4BF]/14 text-[#2DD4BF] border-[#2DD4BF]/30',
    iconBoxClass: 'bg-[#2DD4BF]/12 text-[#2DD4BF] border-[#2DD4BF]/25',
  },
  FRIENDS: {
    label: 'Friends',
    icon: Users,
    badgeClass: 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30',
    iconBoxClass: 'bg-[#10B981]/12 text-[#34D399] border-[#10B981]/25',
  },
  FAMILY: {
    label: 'Family',
    icon: UserCheck,
    badgeClass: 'bg-[#818CF8]/14 text-[#818CF8] border-[#818CF8]/30',
    iconBoxClass: 'bg-[#818CF8]/12 text-[#818CF8] border-[#818CF8]/25',
  },
  PROJECT: {
    label: 'Project',
    icon: Briefcase,
    badgeClass: 'bg-[#A78BFA]/14 text-[#A78BFA] border-[#A78BFA]/30',
    iconBoxClass: 'bg-[#A78BFA]/12 text-[#A78BFA] border-[#A78BFA]/25',
  },
  OTHER: {
    label: 'Other',
    icon: Layers,
    badgeClass: 'bg-white/[0.08] text-[#D4D4D8] border-white/[0.14]',
    iconBoxClass: 'bg-white/[0.06] text-[#A1A1AA] border-white/[0.12]',
  },
};

export interface GroupUserRef {
  id: string;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  username?: string | null;
  supabaseId?: string | null;
  supabase_id?: string | null;
  upiId?: string | null;
}

export interface GroupMemberRecord {
  id?: string;
  userId?: string;
  role: 'ADMIN' | 'MEMBER' | string;
  joinedAt?: string;
  user?: GroupUserRef | null;
}

export interface GroupExpenseShare {
  id?: string;
  userId?: string;
  amount: number | string;
  user?: GroupUserRef | null;
}

export interface GroupExpenseRecord {
  id: string;
  groupId?: string | null;
  paidById?: string;
  createdById?: string;
  description: string;
  amount: number | string;
  currency?: string;
  category?: string;
  splitType?: string;
  date?: string;
  notes?: string | null;
  paidBy?: GroupUserRef | null;
  shares?: GroupExpenseShare[];
}

export interface GroupRecord {
  id: string;
  name: string;
  description?: string | null;
  type?: string;
  currency?: string;
  updatedAt?: string;
  lastActivityAt?: string;
  createdAt?: string;
  isPersonal?: boolean;
  isDefault?: boolean;
  isPasswordProtected?: boolean;
  requireAdminApproval?: boolean;
  onlyAdminInvite?: boolean;
  onlyAdminEdit?: boolean;
  simplifyDebts?: boolean;
  requireSettlementConfirmation?: boolean;
  totalSpent?: number;
  userNetBalance?: number;
  expensesCount?: number;
  totalExpensesCount?: number;
  hasMore?: boolean;
  _count?: {
    expenses?: number;
    members?: number;
  };
  members?: GroupMemberRecord[];
  expenses?: GroupExpenseRecord[];
}

export interface GroupBalanceMember {
  user: GroupUserRef;
  balance: number;
}

export interface SimplifiedDebt {
  from: GroupUserRef;
  to: GroupUserRef;
  amount: number;
}

export interface GroupBalancesData {
  balances: GroupBalanceMember[];
  simplifiedDebts: SimplifiedDebt[];
  simplifyDebtsEnabled?: boolean;
  globalNetBalanceForUser?: number | null;
}

export const SUPPORTED_CURRENCIES = [
  'INR',
  'USD',
  'EUR',
  'GBP',
  'AED',
  'CAD',
  'AUD',
  'SGD',
  'JPY',
  'CHF',
] as const;

export function formatGroupMoney(
  amount: number | string,
  currency = 'INR',
  options?: { signed?: boolean; compact?: boolean; showPaise?: boolean },
): string {
  const curr = (currency || 'INR').toUpperCase();
  if (curr === 'INR') {
    return formatINR(amount, options);
  }

  const num = typeof amount === 'string' ? parseFloat(amount) : Number(amount);
  if (Number.isNaN(num)) return `${curr} 0`;

  const hasFraction = options?.showPaise ?? (Math.abs(num) % 1 !== 0);
  const formatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: curr,
    notation: options?.compact && Math.abs(num) >= 1000 ? 'compact' : 'standard',
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(Math.abs(num));

  if (num < 0) return `−${formatted}`;
  if (options?.signed && num > 0) return `+${formatted}`;
  return formatted;
}

export function cleanMemberName(raw?: string | null): string {
  const cleaned = shortName(raw);
  return cleaned || 'Member';
}

export function getMemberInitials(raw?: string | null): string {
  const clean = cleanMemberName(raw);
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'M';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
}

export function isSyntheticUser(user?: GroupUserRef | null): boolean {
  if (!user) return false;
  const email = user.email?.toLowerCase() ?? '';
  const username = user.username?.toLowerCase() ?? '';
  return Boolean(
    email.endsWith('@fairshare.local') ||
      email.includes('guest_') ||
      email.includes('_mvsei') ||
      username.startsWith('guest_') ||
      username.includes('_mvsei'),
  );
}

export function isCurrentUserTarget(
  target: unknown,
  authUser?: { id?: string; email?: string; user_metadata?: Record<string, unknown> } | null,
  profile?: { id?: string; email?: string; name?: string; supabaseId?: string | null } | null,
): boolean {
  if (!target) return false;
  const myId = profile?.id;
  const mySupabaseId = authUser?.id || profile?.supabaseId || undefined;
  const myEmail = authUser?.email?.toLowerCase() || profile?.email?.toLowerCase();
  const metaName =
    typeof authUser?.user_metadata?.name === 'string'
      ? authUser.user_metadata.name
      : typeof authUser?.user_metadata?.full_name === 'string'
        ? authUser.user_metadata.full_name
        : undefined;
  const myName = (profile?.name || metaName)?.toLowerCase();

  if (typeof target === 'string') {
    return (
      (Boolean(myId) && target === myId) ||
      (Boolean(mySupabaseId) && target === mySupabaseId)
    );
  }

  const obj = target as {
    id?: string;
    userId?: string;
    supabaseId?: string;
    supabase_id?: string;
    email?: string;
    name?: string;
    user?: GroupUserRef | null;
  };

  const targetId = obj.userId || obj.user?.id || obj.id;
  const targetSupabaseId =
    obj.user?.supabaseId || obj.user?.supabase_id || obj.supabaseId || obj.supabase_id;
  const targetEmail = (obj.user?.email || obj.email)?.toLowerCase();
  const targetName = (obj.user?.name || obj.name)?.toLowerCase();

  if (targetName === 'you' || (myName && targetName && targetName === myName)) return true;
  if (myId && (targetId === myId || targetSupabaseId === myId)) return true;
  if (mySupabaseId && (targetId === mySupabaseId || targetSupabaseId === mySupabaseId)) return true;
  if (myEmail && targetEmail && targetEmail === myEmail) return true;
  return false;
}

export function getInviteUrl(groupId?: string): string {
  if (!groupId) return '';
  if (typeof window !== 'undefined') {
    return `${window.location.origin}/groups/join/${groupId}`;
  }
  return `https://owino.app/groups/join/${groupId}`;
}
