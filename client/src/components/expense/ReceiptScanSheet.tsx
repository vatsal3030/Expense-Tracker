'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileWarning,
  Maximize2,
  Minimize2,
  PencilLine,
  Plus,
  RotateCcw,
  ScanLine,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Upload,
  User,
  Users,
  Check,
  Loader2,
} from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Button } from '@/components/ui/button';
import { ReceiptEdge } from '@/components/ui/ReceiptEdge';
import UserAvatar from '@/components/common/UserAvatar';
import { useAuth } from '@/providers/AuthProvider';
import { MOTION_DURATION, triggerHaptic, useMotionOk } from '@/lib/motion';
import { prepareReceiptImage } from '@/lib/receiptImage';
import { groupApi, receiptApi } from '@/lib/api';
import { formatINR, sortGroups, cn } from '@/lib/utils';

export interface ScannedReceiptLineItem {
  name: string;
  quantity: number;
  unitPrice: number | null;
  totalPrice: number;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

export interface ScannedReceiptData {
  isReceipt: boolean;
  overallConfidence: 'HIGH' | 'MEDIUM' | 'LOW';
  merchantName: string | null;
  date: string | null;
  currency: string;
  category: string;
  subtotal: number | null;
  taxTotal: number | null;
  tipOrServiceCharge: number | null;
  discount: number | null;
  grandTotal: number;
  lineItems: ScannedReceiptLineItem[];
  taxPercent: number;
  tipPercent: number;
  mathVerified: boolean;
  verifiedAt: string;
}

export interface ScannedReceiptDraft {
  isReceipt?: boolean;
  overallConfidence?: 'HIGH' | 'MEDIUM' | 'LOW';
  merchantName?: string | null;
  date?: string | null;
  currency?: string;
  category?: string;
  subtotal?: number | null;
  taxTotal?: number | null;
  tipOrServiceCharge?: number | null;
  discount?: number | null;
  grandTotal?: number | null;
  lineItems?: Array<
    Partial<ScannedReceiptLineItem> & { name: string; totalPrice: number }
  >;
  taxPercent?: number;
  tipPercent?: number;
  uncertainFields?: string[];
}

interface EditableLineItem {
  _id: string;
  name: string;
  quantity: string;
  totalPrice: string;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW';
}

interface ReviewFormState {
  merchantName: string;
  date: string;
  currency: string;
  category: string;
  subtotal: string;
  taxTotal: string;
  tipOrServiceCharge: string;
  discount: string;
  grandTotal: string;
  lineItems: EditableLineItem[];
}

type ScanState =
  | { kind: 'idle' }
  | { kind: 'scanning'; previewUrl: string }
  | { kind: 'verified'; previewUrl: string; data: ScannedReceiptData }
  | {
      kind: 'review';
      previewUrl: string;
      reasons: string[];
      uncertainFields: string[];
      overallConfidence: 'HIGH' | 'MEDIUM' | 'LOW';
    }
  | {
      kind: 'denied';
      previewUrl?: string;
      title: string;
      reasons: string[];
      tips: string[];
    }
  | { kind: 'unconfigured'; message: string };

export interface ReceiptMemberOption {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

export interface ReceiptGroupOption {
  id: string;
  name: string;
  isDefault?: boolean;
  isPersonal?: boolean;
  type?: string;
  members?: Array<{
    userId?: string;
    user?: {
      id?: string;
      name?: string | null;
      email?: string | null;
      avatarUrl?: string | null;
    } | null;
  }>;
}

export interface ScannedReceiptAssignment {
  scope: 'PERSONAL' | 'GROUP';
  groupId: string | null;
  groupName?: string | null;
  paidById?: string | null;
  participantIds: string[];
}

interface ReceiptScanSheetProps {
  open: boolean;
  onClose: () => void;
  onApply: (receipt: ScannedReceiptData, assignment?: ScannedReceiptAssignment) => void;
  onSaveNow?: (receipt: ScannedReceiptData, assignment: ScannedReceiptAssignment) => Promise<void> | void;
  groups?: ReceiptGroupOption[];
  initialGroupId?: string | null;
}

const DEFAULT_TIPS = [
  'Place the bill flat in bright, even light.',
  'Frame the merchant header, every item line, tax lines, and final total.',
  'Avoid tilted angles, shadows, glare, or cropped corners.',
];

const RECEIPT_CATEGORIES = [
  'FOOD',
  'TRANSPORT',
  'ENTERTAINMENT',
  'SHOPPING',
  'UTILITIES',
  'RENT',
  'HEALTH',
  'EDUCATION',
  'TRAVEL',
  'GROCERIES',
  'SUBSCRIPTIONS',
  'INSURANCE',
  'GIFTS',
  'GENERAL',
  'OTHER',
] as const;

const round2 = (n: number): number => Math.round(n * 100) / 100;

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const num = Number(trimmed);
  return Number.isFinite(num) && num >= 0 ? round2(num) : null;
}

function buildReviewForm(draft: ScannedReceiptDraft): ReviewFormState {
  const toStr = (v: number | null | undefined): string =>
    typeof v === 'number' && Number.isFinite(v) ? String(round2(v)) : '';

  return {
    merchantName: draft.merchantName ?? '',
    date: draft.date ?? '',
    currency: (draft.currency || 'INR').toUpperCase(),
    category:
      draft.category &&
      (RECEIPT_CATEGORIES as readonly string[]).includes(draft.category)
        ? draft.category
        : 'OTHER',
    subtotal: toStr(draft.subtotal),
    taxTotal: toStr(draft.taxTotal),
    tipOrServiceCharge: toStr(draft.tipOrServiceCharge),
    discount: toStr(draft.discount),
    grandTotal: toStr(draft.grandTotal),
    lineItems: (draft.lineItems ?? []).map((it, idx) => ({
      _id: `scan-item-${idx}`,
      name: it.name ?? '',
      quantity: String(it.quantity ?? 1),
      totalPrice:
        typeof it.totalPrice === 'number' && Number.isFinite(it.totalPrice)
          ? String(round2(it.totalPrice))
          : '',
      confidence: it.confidence ?? 'MEDIUM',
    })),
  };
}

function isFieldUncertain(uncertainFields: string[], key: string): boolean {
  const lowerKey = key.toLowerCase();
  return uncertainFields.some((f) => {
    const lf = f.toLowerCase();
    return lf === lowerKey || lf.startsWith(`${lowerKey}[`) || lf.startsWith(`${lowerKey}.`);
  });
}

function isLineItemUncertain(
  uncertainFields: string[],
  idx: number,
  confidence: 'HIGH' | 'MEDIUM' | 'LOW',
): boolean {
  if (confidence !== 'HIGH') return true;
  return uncertainFields.some((f) => {
    const lf = f.toLowerCase();
    return (
      lf === 'lineitems' ||
      lf === `lineitems[${idx}]` ||
      lf === `lineitems.${idx}`
    );
  });
}

function paperInputClass(uncertain: boolean): string {
  return cn(
    'w-full min-h-[44px] rounded-lg px-3 py-2 text-base sm:text-sm text-[#0B1F1A] placeholder:text-[#3B554D]/65 focus:outline-none transition-colors',
    uncertain
      ? 'border-2 border-[#FFC247] bg-[#FFC247]/15 focus:border-[#D99B16]'
      : 'border border-[#0B1F1A]/20 bg-white/85 focus:border-[#065F46]',
  );
}

interface ReceiptThumbnailBarProps {
  previewUrl: string;
  expanded: boolean;
  onToggleExpand: () => void;
  label: string;
}

function ReceiptThumbnailBar({
  previewUrl,
  expanded,
  onToggleExpand,
  label,
}: ReceiptThumbnailBarProps) {
  return (
    <div className="sticky top-0 z-10 -mx-5 px-5 py-2.5 bg-[var(--surface-1,#0B110E)]/95 backdrop-blur-md border-b border-[var(--line)]">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={expanded ? 'Shrink receipt preview' : 'Expand receipt preview'}
            className="relative shrink-0 overflow-hidden rounded-lg border border-[var(--line-hover)] bg-[#060A08] cursor-pointer"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewUrl}
              alt="Scanned receipt thumbnail"
              className="h-12 w-12 object-cover"
            />
          </button>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--text-1)] truncate">
              {label}
            </p>
            <p className="text-[12px] text-[var(--text-2)]">
              Compare figures against your photo
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onToggleExpand}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 text-xs font-medium text-[var(--text-1)] hover:border-[var(--line-hover)] transition-colors cursor-pointer shrink-0"
        >
          {expanded ? (
            <>
              <Minimize2 className="h-3.5 w-3.5" />
              <span>Hide</span>
            </>
          ) : (
            <>
              <Maximize2 className="h-3.5 w-3.5" />
              <span>Zoom</span>
            </>
          )}
        </button>
      </div>
      {expanded ? (
        <div className="mt-2.5 overflow-hidden rounded-lg border border-[var(--line)] bg-[#060A08]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewUrl}
            alt="Full receipt preview for comparison"
            className="mx-auto max-h-60 w-auto object-contain"
          />
        </div>
      ) : null}
    </div>
  );
}

interface ScanFeedbackRowProps {
  feedback: 'up' | 'down' | null;
  onRate: (rating: 'up' | 'down') => void;
}

function ScanFeedbackRow({ feedback, onRate }: ScanFeedbackRowProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-3 border-t border-dashed border-[#0B1F1A]/20">
      <span className="text-xs font-medium text-[#3B554D]">
        {feedback
          ? 'Thanks — feedback noted for this session.'
          : 'How accurate was this scan?'}
      </span>
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onRate('up')}
          aria-pressed={feedback === 'up'}
          aria-label="Scan looked accurate"
          className={cn(
            'inline-flex h-11 w-11 items-center justify-center rounded-lg border transition-colors cursor-pointer',
            feedback === 'up'
              ? 'border-[#065F46] bg-[#065F46]/15 text-[#065F46]'
              : 'border-[#0B1F1A]/18 bg-white/60 text-[#3B554D] hover:text-[#0B1F1A]',
          )}
        >
          <ThumbsUp className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onRate('down')}
          aria-pressed={feedback === 'down'}
          aria-label="Something was wrong with this scan"
          className={cn(
            'inline-flex h-11 w-11 items-center justify-center rounded-lg border transition-colors cursor-pointer',
            feedback === 'down'
              ? 'border-[#C43728] bg-[#C43728]/12 text-[#C43728]'
              : 'border-[#0B1F1A]/18 bg-white/60 text-[#3B554D] hover:text-[#0B1F1A]',
          )}
        >
          <ThumbsDown className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

function UncertainTag() {
  return (
    <span className="ml-1.5 inline-flex items-center rounded bg-[#FFC247]/30 px-1.5 py-0.5 text-[11px] font-semibold text-[#664200]">
      Check
    </span>
  );
}

export default function ReceiptScanSheet({
  open,
  onClose,
  onApply,
  onSaveNow,
  groups: propGroups,
  initialGroupId,
}: ReceiptScanSheetProps) {
  const { user, profile } = useAuth();
  const currentUserId = profile?.id || user?.id || '';
  const currentUserName = profile?.name || user?.email?.split('@')[0] || 'You';
  const currentUserAvatar =
    profile?.avatarUrl || (user?.user_metadata?.avatar_url as string | undefined) || null;

  const motionOk = useMotionOk();
  const [state, setState] = useState<ScanState>({ kind: 'idle' });
  const [dragActive, setDragActive] = useState(false);
  const [previewExpanded, setPreviewExpanded] = useState(false);
  const [reviewForm, setReviewForm] = useState<ReviewFormState>(() =>
    buildReviewForm({}),
  );
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null);
  const [savingNow, setSavingNow] = useState(false);

  // Inline Assign & Split state
  const [availableGroups, setAvailableGroups] = useState<ReceiptGroupOption[]>([]);
  const [loadingGroups, setLoadingGroups] = useState(false);
  const [assignScope, setAssignScope] = useState<'PERSONAL' | 'GROUP'>('GROUP');
  const [assignGroupId, setAssignGroupId] = useState<string>('');
  const [groupMembersCache, setGroupMembersCache] = useState<Record<string, ReceiptMemberOption[]>>({});
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [assignPaidById, setAssignPaidById] = useState<string>('');
  const [assignParticipantIds, setAssignParticipantIds] = useState<string[]>([]);

  const nextItemIdRef = useRef(1);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const memberReqRef = useRef(0);

  const normalizeMembersFromGroup = (g?: ReceiptGroupOption | null): ReceiptMemberOption[] => {
    if (!g?.members || !Array.isArray(g.members)) return [];
    const seen = new Set<string>();
    const out: ReceiptMemberOption[] = [];
    for (const m of g.members) {
      const id = m.userId || m.user?.id;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      const isMe = id === currentUserId;
      out.push({
        id,
        name: m.user?.name?.trim() || (isMe ? currentUserName : m.user?.email?.split('@')[0] || 'Member'),
        avatarUrl: isMe ? (currentUserAvatar ?? m.user?.avatarUrl ?? null) : (m.user?.avatarUrl ?? null),
      });
    }
    return out;
  };

  useEffect(() => {
    if (!open) {
      setState({ kind: 'idle' });
      setDragActive(false);
      setPreviewExpanded(false);
      setFeedback(null);
      setSavingNow(false);
      return;
    }

    const applyGroups = (list: ReceiptGroupOption[]) => {
      const sorted = sortGroups(
        list.filter((g) => !g.isPersonal && g.type !== 'PERSONAL' && g.name?.toLowerCase() !== 'personal'),
      );
      setAvailableGroups(sorted);
      const preferred =
        (initialGroupId && sorted.find((g) => g.id === initialGroupId)?.id) ||
        sorted[0]?.id ||
        '';
      if (preferred) {
        setAssignScope('GROUP');
        setAssignGroupId((prev) => (prev && sorted.some((g) => g.id === prev) ? prev : preferred));
      } else {
        setAssignScope('PERSONAL');
        setAssignGroupId('');
      }
      if (currentUserId) {
        setAssignPaidById((prev) => prev || currentUserId);
      }
    };

    if (propGroups && propGroups.length > 0) {
      applyGroups(propGroups);
      return;
    }

    let cancelled = false;
    setLoadingGroups(true);
    groupApi
      .list()
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data?.data) ? (res.data.data as ReceiptGroupOption[]) : [];
        applyGroups(list);
      })
      .catch(() => {
        if (!cancelled) {
          setAssignScope('PERSONAL');
          setAssignGroupId('');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingGroups(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, propGroups, initialGroupId, currentUserId]);

  // Ensure selected group members are loaded when user selects a group
  useEffect(() => {
    if (!open || assignScope !== 'GROUP' || !assignGroupId) {
      if (currentUserId) {
        setAssignPaidById(currentUserId);
        setAssignParticipantIds([currentUserId]);
      }
      return;
    }

    const syncDefaults = (members: ReceiptMemberOption[]) => {
      const ids = members.map((m) => m.id);
      if (ids.length === 0) return;
      setAssignPaidById((prev) =>
        prev && ids.includes(prev)
          ? prev
          : currentUserId && ids.includes(currentUserId)
            ? currentUserId
            : ids[0],
      );
      setAssignParticipantIds(ids);
    };

    if (groupMembersCache[assignGroupId]?.length) {
      syncDefaults(groupMembersCache[assignGroupId]);
      return;
    }

    const targetGroup = availableGroups.find((g) => g.id === assignGroupId);
    const embedded = normalizeMembersFromGroup(targetGroup);
    if (embedded.length > 0) {
      setGroupMembersCache((prev) => ({ ...prev, [assignGroupId]: embedded }));
      syncDefaults(embedded);
      return;
    }

    const reqId = ++memberReqRef.current;
    setLoadingMembers(true);
    groupApi
      .get(assignGroupId)
      .then((res) => {
        if (memberReqRef.current !== reqId) return;
        const detail = res.data?.data as ReceiptGroupOption | undefined;
        const parsed = normalizeMembersFromGroup(detail);
        const fallback =
          parsed.length > 0
            ? parsed
            : currentUserId
              ? [{ id: currentUserId, name: currentUserName, avatarUrl: currentUserAvatar }]
              : [];
        setGroupMembersCache((prev) => ({ ...prev, [assignGroupId]: fallback }));
        syncDefaults(fallback);
      })
      .catch(() => {
        if (memberReqRef.current !== reqId) return;
        if (currentUserId) {
          const fallback = [{ id: currentUserId, name: currentUserName, avatarUrl: currentUserAvatar }];
          setGroupMembersCache((prev) => ({ ...prev, [assignGroupId]: fallback }));
          syncDefaults(fallback);
        }
      })
      .finally(() => {
        if (memberReqRef.current === reqId) setLoadingMembers(false);
      });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, assignScope, assignGroupId, availableGroups, currentUserId]);

  const activeGroupMembers: ReceiptMemberOption[] = useMemo(() => {
    if (assignScope !== 'GROUP' || !assignGroupId) {
      return currentUserId
        ? [{ id: currentUserId, name: currentUserName, avatarUrl: currentUserAvatar }]
        : [];
    }
    const cached = groupMembersCache[assignGroupId];
    if (cached && cached.length > 0) return cached;
    return currentUserId
      ? [{ id: currentUserId, name: currentUserName, avatarUrl: currentUserAvatar }]
      : [];
  }, [assignScope, assignGroupId, groupMembersCache, currentUserId, currentUserName, currentUserAvatar]);

  const toggleParticipant = (memberId: string) => {
    setAssignParticipantIds((prev) => {
      if (prev.includes(memberId)) {
        return prev.length > 1 ? prev.filter((id) => id !== memberId) : prev;
      }
      return [...prev, memberId];
    });
  };

  const buildAssignment = (): ScannedReceiptAssignment => {
    const selectedGroup =
      assignScope === 'GROUP'
        ? availableGroups.find((g) => g.id === assignGroupId)
        : undefined;
    const validIds = activeGroupMembers.map((m) => m.id);
    const chosenParticipants =
      assignScope === 'GROUP'
        ? assignParticipantIds.filter((id) => validIds.includes(id))
        : currentUserId
          ? [currentUserId]
          : [];
    return {
      scope: assignScope === 'GROUP' && selectedGroup ? 'GROUP' : 'PERSONAL',
      groupId: assignScope === 'GROUP' && selectedGroup ? selectedGroup.id : null,
      groupName: assignScope === 'GROUP' && selectedGroup ? selectedGroup.name : null,
      paidById:
        assignScope === 'GROUP' && assignPaidById
          ? assignPaidById
          : currentUserId || null,
      participantIds:
        chosenParticipants.length > 0
          ? chosenParticipants
          : currentUserId
            ? [currentUserId]
            : [],
    };
  };

  const handleConfirmApply = (receipt: ScannedReceiptData) => {
    triggerHaptic('success');
    onApply(receipt, buildAssignment());
    onClose();
  };

  const handleConfirmSaveNow = async (receipt: ScannedReceiptData) => {
    if (!onSaveNow || savingNow) return;
    setSavingNow(true);
    try {
      await onSaveNow(receipt, buildAssignment());
      triggerHaptic('success');
      onClose();
    } catch {
      triggerHaptic('error');
    } finally {
      setSavingNow(false);
    }
  };

  const renderAssignSplitCard = (totalAmount: number, currency: string) => {
    const splitCount = Math.max(
      1,
      assignScope === 'GROUP' ? assignParticipantIds.length : 1,
    );
    const perPerson = totalAmount > 0 ? round2(totalAmount / splitCount) : 0;
    const formatAmt = (val: number) =>
      (currency || 'INR').toUpperCase() === 'INR'
        ? formatINR(val)
        : `${(currency || 'INR').toUpperCase()} ${val.toFixed(2)}`;

    return (
      <div className="rounded-xl bg-[var(--surface-1,#0D0D10)] border border-[var(--line,rgba(255,255,255,0.09))] p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[var(--brand-primary,#10B981)]" />
            <span className="text-xs font-semibold text-[var(--text-1,#F5F5F7)]">
              Assign &amp; Split
            </span>
          </div>
          {assignScope === 'GROUP' && totalAmount > 0 ? (
            <span className="text-[11px] font-semibold text-[var(--brand-primary,#10B981)] tabular-nums">
              {formatAmt(perPerson)} / person
            </span>
          ) : (
            <span className="text-[11px] text-[var(--text-2,#A1A1AA)]">
              Personal ledger
            </span>
          )}
        </div>

        {/* Destination toggle */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-[var(--surface-2,#141418)] border border-[var(--line,rgba(255,255,255,0.08))]">
          <button
            type="button"
            onClick={() => {
              setAssignScope('PERSONAL');
              if (currentUserId) {
                setAssignPaidById(currentUserId);
                setAssignParticipantIds([currentUserId]);
              }
            }}
            className={cn(
              'min-h-[40px] rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer',
              assignScope === 'PERSONAL'
                ? 'bg-[var(--brand-primary,#10B981)] text-[#04110B]'
                : 'text-[var(--text-2,#A1A1AA)] hover:text-[var(--text-1,#F5F5F7)]',
            )}
          >
            <User className="h-3.5 w-3.5" />
            <span>Personal (just me)</span>
          </button>
          <button
            type="button"
            disabled={availableGroups.length === 0 && !loadingGroups}
            onClick={() => {
              setAssignScope('GROUP');
              if (!assignGroupId && availableGroups[0]?.id) {
                setAssignGroupId(availableGroups[0].id);
              }
            }}
            className={cn(
              'min-h-[40px] rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed',
              assignScope === 'GROUP'
                ? 'bg-[var(--brand-primary,#10B981)] text-[#04110B]'
                : 'text-[var(--text-2,#A1A1AA)] hover:text-[var(--text-1,#F5F5F7)]',
            )}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Group</span>
          </button>
        </div>

        {assignScope === 'GROUP' ? (
          <div className="space-y-3">
            {/* Group dropdown */}
            <div className="space-y-1">
              <label
                htmlFor="receipt-assign-group"
                className="block text-[11px] font-medium text-[var(--text-2,#A1A1AA)]"
              >
                Group
              </label>
              <select
                id="receipt-assign-group"
                value={assignGroupId}
                onChange={(e) => setAssignGroupId(e.target.value)}
                disabled={loadingGroups || availableGroups.length === 0}
                className="min-h-[44px] w-full rounded-lg bg-[var(--surface-2,#141418)] border border-[var(--line,rgba(255,255,255,0.10))] px-3 text-sm text-[var(--text-1,#F5F5F7)] focus:outline-none focus:border-[var(--brand-primary,#10B981)]"
              >
                {loadingGroups ? (
                  <option value="">Loading groups...</option>
                ) : availableGroups.length === 0 ? (
                  <option value="">No groups available</option>
                ) : (
                  availableGroups.map((g) => (
                    <option key={g.id} value={g.id} className="bg-[#141418] text-[#F5F5F7]">
                      {g.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            {/* Paid by selector */}
            <div className="space-y-1.5">
              <span className="block text-[11px] font-medium text-[var(--text-2,#A1A1AA)]">
                Paid by
              </span>
              {loadingMembers ? (
                <div className="flex items-center gap-2 text-xs text-[var(--text-2,#A1A1AA)] py-1">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Loading group members...</span>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {activeGroupMembers.map((m) => {
                    const isMe = m.id === currentUserId;
                    const selected = assignPaidById === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setAssignPaidById(m.id)}
                        className={cn(
                          'min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                          selected
                            ? 'bg-[var(--accent-soft,rgba(16,185,129,0.14))] border-[var(--brand-primary,#10B981)]/50 text-[var(--text-1,#F5F5F7)]'
                            : 'bg-[var(--surface-2,#141418)] border-[var(--line,rgba(255,255,255,0.08))] text-[var(--text-2,#A1A1AA)] hover:text-[var(--text-1,#F5F5F7)]',
                        )}
                      >
                        <UserAvatar
                          name={isMe ? currentUserName : m.name}
                          avatarUrl={isMe ? (currentUserAvatar ?? m.avatarUrl) : m.avatarUrl}
                          size="xs"
                          className="h-5 w-5 text-[9px]"
                        />
                        <span className="truncate max-w-[140px]">
                          {isMe ? 'You' : m.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Split with toggles */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[var(--text-2,#A1A1AA)]">
                  Split equally with ({assignParticipantIds.length}/{activeGroupMembers.length})
                </span>
                {activeGroupMembers.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setAssignParticipantIds(activeGroupMembers.map((m) => m.id))}
                    className="font-semibold text-[var(--brand-primary,#10B981)] cursor-pointer hover:underline"
                  >
                    Everyone
                  </button>
                ) : null}
              </div>
              <div className="space-y-1.5 max-h-40 overflow-y-auto pr-0.5">
                {activeGroupMembers.map((m) => {
                  const isMe = m.id === currentUserId;
                  const checked = assignParticipantIds.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleParticipant(m.id)}
                      className={cn(
                        'w-full min-h-[44px] flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer',
                        checked
                          ? 'bg-[var(--accent-soft,rgba(16,185,129,0.12))] border-[var(--brand-primary,#10B981)]/40 text-[var(--text-1,#F5F5F7)]'
                          : 'bg-[var(--surface-2,#141418)] border-[var(--line,rgba(255,255,255,0.08))] text-[var(--text-2,#A1A1AA)] hover:text-[var(--text-1,#F5F5F7)]',
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar
                          name={isMe ? currentUserName : m.name}
                          avatarUrl={isMe ? (currentUserAvatar ?? m.avatarUrl) : m.avatarUrl}
                          size="xs"
                          tone={checked ? 'emerald' : 'default'}
                        />
                        <span className="text-xs font-medium truncate">
                          {isMe ? `${m.name} (You)` : m.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {checked && totalAmount > 0 ? (
                          <span className="text-xs font-semibold text-[var(--brand-primary,#10B981)] tabular-nums">
                            {formatAmt(perPerson)}
                          </span>
                        ) : null}
                        <span
                          className={cn(
                            'flex h-4 w-4 items-center justify-center rounded border',
                            checked
                              ? 'bg-[var(--brand-primary,#10B981)] border-[var(--brand-primary,#10B981)] text-[#04110B]'
                              : 'border-white/[0.22]',
                          )}
                        >
                          {checked ? <Check className="h-3 w-3 stroke-[2.75]" /> : null}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    );
  };

  const dispatchScanFeedback = (rating: 'up' | 'down') => {
    setFeedback(rating);
    triggerHaptic('light');
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('owino:receipt-feedback', {
          detail: {
            helpful: rating === 'up',
            mode: state.kind,
            timestamp: new Date().toISOString(),
            category:
              state.kind === 'verified'
                ? state.data.category
                : state.kind === 'review'
                  ? reviewForm.category
                  : undefined,
            uncertainFields:
              state.kind === 'review' ? state.uncertainFields : [],
          },
        }),
      );
    }
  };

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    triggerHaptic('light');
    setFeedback(null);
    setPreviewExpanded(false);

    let prepared: Awaited<ReturnType<typeof prepareReceiptImage>>;
    try {
      prepared = await prepareReceiptImage(file);
    } catch (err) {
      triggerHaptic('error');
      setState({
        kind: 'denied',
        title: 'Cannot scan this photo',
        reasons: [err instanceof Error ? err.message : 'Invalid image file.'],
        tips: DEFAULT_TIPS,
      });
      return;
    }

    setState({ kind: 'scanning', previewUrl: prepared.previewUrl });

    try {
      const res = await receiptApi.scan({
        imageBase64: prepared.base64,
        mimeType: prepared.mimeType,
      });

      const data = res.data?.data as ScannedReceiptData | undefined;
      if (!res.data?.success || !data || !data.mathVerified) {
        triggerHaptic('error');
        setState({
          kind: 'denied',
          previewUrl: prepared.previewUrl,
          title: 'Receipt could not be verified',
          reasons: [
            'The extracted figures did not pass reconciliation. No fields were changed.',
          ],
          tips: DEFAULT_TIPS,
        });
        return;
      }

      triggerHaptic('success');
      setState({ kind: 'verified', previewUrl: prepared.previewUrl, data });
    } catch (err: unknown) {
      const axiosErr = err as {
        response?: {
          status?: number;
          data?: {
            code?: string;
            error?: string;
            reasons?: string[];
            tips?: string[];
            canReview?: boolean;
            draft?: ScannedReceiptDraft;
            uncertainFields?: string[];
          };
        };
      };
      const status = axiosErr?.response?.status;
      const payload = axiosErr?.response?.data;

      if (status === 503 || payload?.code === 'RECEIPT_SCAN_NOT_CONFIGURED') {
        setState({
          kind: 'unconfigured',
          message:
            payload?.error ||
            'Receipt scanning requires GEMINI_API_KEY in server/.env. You can still enter your expense manually.',
        });
        return;
      }

      // R2: When the server sends a reviewable draft, let the user edit & confirm instead of dead-ending
      if (status === 422 && payload?.canReview && payload?.draft) {
        const uncertainFields = Array.isArray(payload.uncertainFields)
          ? payload.uncertainFields
          : Array.isArray(payload.draft.uncertainFields)
            ? payload.draft.uncertainFields
            : [];
        const reasons =
          Array.isArray(payload.reasons) && payload.reasons.length > 0
            ? payload.reasons
            : [
                payload.error ||
                  'Some digits need a quick check before applying to your expense.',
              ];
        setReviewForm(buildReviewForm(payload.draft));
        triggerHaptic('light');
        setState({
          kind: 'review',
          previewUrl: prepared.previewUrl,
          reasons,
          uncertainFields,
          overallConfidence: payload.draft.overallConfidence ?? 'MEDIUM',
        });
        return;
      }

      triggerHaptic('error');
      setState({
        kind: 'denied',
        previewUrl: prepared.previewUrl,
        title:
          status === 422
            ? 'Receipt too unclear to read'
            : 'Scan failed',
        reasons:
          Array.isArray(payload?.reasons) && payload.reasons.length > 0
            ? payload.reasons
            : [
                payload?.error ||
                  'Could not read this receipt reliably. Please retake a clearer photo or enter manually.',
              ],
        tips:
          Array.isArray(payload?.tips) && payload.tips.length > 0
            ? payload.tips
            : DEFAULT_TIPS,
      });
    } finally {
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const reset = () => {
    setFeedback(null);
    setPreviewExpanded(false);
    setState({ kind: 'idle' });
  };

  const enterReviewFromVerified = () => {
    if (state.kind !== 'verified') return;
    setReviewForm(buildReviewForm(state.data));
    setState({
      kind: 'review',
      previewUrl: state.previewUrl,
      reasons: ['Edit any field below and confirm before applying.'],
      uncertainFields: [],
      overallConfidence: state.data.overallConfidence,
    });
  };

  const reviewCheck = useMemo(() => {
    const subtotal = parseOptionalNumber(reviewForm.subtotal);
    const taxTotal = parseOptionalNumber(reviewForm.taxTotal) ?? 0;
    const tipOrServiceCharge =
      parseOptionalNumber(reviewForm.tipOrServiceCharge) ?? 0;
    const discount = parseOptionalNumber(reviewForm.discount) ?? 0;
    const grandTotal = parseOptionalNumber(reviewForm.grandTotal);
    const hasValidTotal = grandTotal !== null && grandTotal > 0;

    if (subtotal === null || !hasValidTotal) {
      return {
        hasValidTotal,
        grandTotal,
        reconciles: null as boolean | null,
        diff: 0,
      };
    }

    const expected = round2(subtotal + taxTotal + tipOrServiceCharge - discount);
    const diff = round2(grandTotal - expected);
    const tolerance = Math.min(2, Math.max(1, grandTotal * 0.005));
    return {
      hasValidTotal,
      grandTotal,
      reconciles: Math.abs(diff) <= tolerance,
      diff,
    };
  }, [reviewForm]);

  const confirmReviewValues = () => {
    if (!reviewCheck.hasValidTotal || reviewCheck.grandTotal === null) {
      triggerHaptic('error');
      return;
    }

    const subtotal = parseOptionalNumber(reviewForm.subtotal);
    const taxTotal = parseOptionalNumber(reviewForm.taxTotal) ?? 0;
    const tipOrServiceCharge =
      parseOptionalNumber(reviewForm.tipOrServiceCharge) ?? 0;
    const discount = parseOptionalNumber(reviewForm.discount) ?? 0;
    const grandTotal = reviewCheck.grandTotal;

    const lineItems: ScannedReceiptLineItem[] = reviewForm.lineItems
      .map((it): ScannedReceiptLineItem | null => {
        const qty = Number(it.quantity);
        const totalPrice = Number(it.totalPrice);
        if (!it.name.trim() || !Number.isFinite(totalPrice) || totalPrice <= 0) {
          return null;
        }
        const safeQty = Number.isFinite(qty) && qty > 0 ? qty : 1;
        return {
          name: it.name.trim(),
          quantity: safeQty,
          unitPrice: safeQty > 0 ? round2(totalPrice / safeQty) : null,
          totalPrice: round2(totalPrice),
          confidence: 'HIGH',
        };
      })
      .filter((x): x is ScannedReceiptLineItem => x !== null);

    const baseForPercent =
      subtotal !== null && subtotal > 0
        ? subtotal
        : lineItems.length > 0
          ? round2(lineItems.reduce((acc, it) => acc + it.totalPrice, 0))
          : 0;

    const taxPercent =
      baseForPercent > 0 && taxTotal > 0
        ? round2((taxTotal / baseForPercent) * 100)
        : 0;
    const tipPercent =
      baseForPercent > 0 && tipOrServiceCharge > 0
        ? round2((tipOrServiceCharge / baseForPercent) * 100)
        : 0;

    const confirmed: ScannedReceiptData = {
      isReceipt: true,
      overallConfidence:
        state.kind === 'review' ? state.overallConfidence : 'MEDIUM',
      merchantName: reviewForm.merchantName.trim() || null,
      date: /^\d{4}-\d{2}-\d{2}$/.test(reviewForm.date.trim())
        ? reviewForm.date.trim()
        : null,
      currency: reviewForm.currency.trim().toUpperCase() || 'INR',
      category: reviewForm.category || 'OTHER',
      subtotal,
      taxTotal,
      tipOrServiceCharge,
      discount,
      grandTotal,
      lineItems,
      taxPercent,
      tipPercent,
      mathVerified: reviewCheck.reconciles === true,
      verifiedAt: new Date().toISOString(),
    };

    if (onSaveNow) {
      void handleConfirmSaveNow(confirmed);
      return;
    }
    handleConfirmApply(confirmed);
  };

  const updateLineItem = (
    id: string,
    patch: Partial<Pick<EditableLineItem, 'name' | 'quantity' | 'totalPrice'>>,
  ) => {
    setReviewForm((prev) => ({
      ...prev,
      lineItems: prev.lineItems.map((item) =>
        item._id === id ? { ...item, ...patch } : item,
      ),
    }));
  };

  const addLineItem = () => {
    const id = `manual-item-${nextItemIdRef.current++}`;
    setReviewForm((prev) => ({
      ...prev,
      lineItems: [
        ...prev.lineItems,
        { _id: id, name: '', quantity: '1', totalPrice: '', confidence: 'HIGH' },
      ],
    }));
  };

  const removeLineItem = (id: string) => {
    setReviewForm((prev) => ({
      ...prev,
      lineItems: prev.lineItems.filter((item) => item._id !== id),
    }));
  };

  const paperMotionProps = motionOk
    ? {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] as const },
      }
    : {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        transition: { duration: MOTION_DURATION.reduced },
      };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Scan Receipt"
      subtitle="Extracts totals & items · review before saving"
      maxWidth={540}
    >
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {state.kind === 'idle' ? (
        <div className="space-y-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              void handleFile(e.dataTransfer.files?.[0]);
            }}
            className={cn(
              'rounded-xl border border-dashed p-6 text-center transition-colors',
              dragActive
                ? 'border-[var(--brand-primary)] bg-[var(--accent-soft)]'
                : 'border-[var(--line-hover)] bg-[var(--surface-2)]',
            )}
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--brand-primary)]">
              <ScanLine className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-[var(--text-1)]">
              Snap or drop a receipt photo
            </p>
            <p className="mt-1 text-[13px] text-[var(--text-2)] max-w-xs mx-auto leading-relaxed">
              Extracts merchant, date, taxes, items, and total. Uncertain fields are flagged for you to check before anything is saved.
            </p>

            <div className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() => cameraInputRef.current?.click()}
                className="flex-1 min-h-[44px]"
              >
                <Camera className="h-4 w-4" />
                <span>Take Photo</span>
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 min-h-[44px]"
              >
                <Upload className="h-4 w-4" />
                <span>Upload Image</span>
              </Button>
            </div>
          </div>

          <div className="rounded-xl bg-[var(--surface-1)] border border-[var(--line)] p-3.5 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-1)]">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              <span>Privacy notice</span>
            </div>
            <p className="text-[12px] text-[var(--text-3)] leading-relaxed">
              When you scan a receipt, the compressed image is sent to Google&apos;s Gemini API to read text. Owino does not store your photo after extraction. Always check values against your bill before saving.
            </p>
          </div>
        </div>
      ) : null}

      {state.kind === 'scanning' ? (
        <div className="space-y-4 text-center">
          <div className="relative mx-auto max-h-64 w-full overflow-hidden rounded-xl border border-[var(--brand-primary)]/40 bg-[var(--surface-1)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={state.previewUrl}
              alt="Receipt being scanned"
              className="mx-auto max-h-64 w-auto object-contain opacity-80"
            />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-[var(--brand-primary)] shadow-[0_0_18px_var(--brand-primary)] animate-pulse" />
          </div>
          <div>
            <p className="text-sm font-semibold text-[var(--text-1)]">
              Reading &amp; checking receipt totals…
            </p>
            <p className="mt-0.5 text-[13px] text-[var(--text-2)]">
              Checking line items, GST, and grand total.
            </p>
          </div>
        </div>
      ) : null}

      {state.kind === 'unconfigured' ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-[var(--warning-bg)] border border-[var(--warning-border)] p-4 space-y-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--status-pending)]">
              <FileWarning className="h-4 w-4 shrink-0" />
              <span>Receipt scanner setup needed</span>
            </div>
            <p className="text-[13px] text-[var(--text-1)] leading-relaxed">
              {state.message}
            </p>
            <p className="text-xs text-[var(--text-2)] font-mono bg-[var(--surface-1)] border border-[var(--line)] rounded-lg px-2.5 py-2">
              GEMINI_API_KEY=your_google_ai_studio_key
            </p>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onClose}
              className="min-h-[44px]"
            >
              Enter Manually
            </Button>
          </div>
        </div>
      ) : null}

      {state.kind === 'denied' ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-[var(--negative-bg)] border border-[var(--negative-border)] p-4 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--money-debt)]">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{state.title}</span>
            </div>
            <ul className="space-y-1 text-[13px] text-[var(--negative-300)] list-disc pl-4">
              {state.reasons.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl bg-[var(--surface-2)] border border-[var(--line)] p-3.5 space-y-1.5">
            <p className="text-xs font-semibold text-[var(--text-1)]">
              Tips for a clearer scan
            </p>
            <ul className="space-y-1 text-[13px] text-[var(--text-2)] list-disc pl-4">
              {state.tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>

          <div className="flex items-center gap-2.5">
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={onClose}
              className="flex-1 min-h-[44px]"
            >
              Enter Manually
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={reset}
              className="flex-1 min-h-[44px]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Retake Photo</span>
            </Button>
          </div>
        </div>
      ) : null}

      {state.kind === 'verified' ? (
        <div className="space-y-4">
          <ReceiptThumbnailBar
            previewUrl={state.previewUrl}
            expanded={previewExpanded}
            onToggleExpand={() => setPreviewExpanded((prev) => !prev)}
            label="Receipt scan ready"
          />

          <motion.div
            {...paperMotionProps}
            className="drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
          >
            <ReceiptEdge position="top" />
            <div className="bg-[#F3F7F2] text-[#0B1F1A] px-4 py-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-dashed border-[#0B1F1A]/20">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#065F46]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Confirm values against your photo</span>
                </div>
                <span className="inline-flex items-center rounded-md border border-[#065F46]/35 bg-[#2FD39A]/20 px-2 py-0.5 text-[12px] font-bold text-[#065F46]">
                  Totals add up
                </span>
              </div>

              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-base font-bold text-[#0B1F1A] truncate">
                    {state.data.merchantName || 'Scanned Receipt'}
                  </p>
                  <p className="text-[13px] text-[#3B554D] mt-0.5">
                    {state.data.date || 'Date not printed'} · {state.data.category}
                  </p>
                </div>
                <p className="text-xl font-extrabold text-[#0B1F1A] tabular-nums shrink-0">
                  {state.data.currency === 'INR'
                    ? formatINR(state.data.grandTotal)
                    : `${state.data.currency} ${state.data.grandTotal.toFixed(2)}`}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-dashed border-[#0B1F1A]/20 text-[13px] tabular-nums">
                <div>
                  <span className="text-[12px] text-[#3B554D] block">Subtotal</span>
                  <span className="text-[#0B1F1A] font-semibold">
                    {state.data.subtotal !== null ? state.data.subtotal.toFixed(2) : '—'}
                  </span>
                </div>
                <div>
                  <span className="text-[12px] text-[#3B554D] block">
                    Tax {state.data.taxPercent > 0 ? `(${state.data.taxPercent}%)` : ''}
                  </span>
                  <span className="text-[#0B1F1A] font-semibold">
                    {(state.data.taxTotal ?? 0).toFixed(2)}
                  </span>
                </div>
                <div>
                  <span className="text-[12px] text-[#3B554D] block">Tip / Disc</span>
                  <span className="text-[#0B1F1A] font-semibold">
                    {(state.data.tipOrServiceCharge ?? 0) > 0
                      ? `+${(state.data.tipOrServiceCharge ?? 0).toFixed(2)}`
                      : (state.data.discount ?? 0) > 0
                        ? `-${(state.data.discount ?? 0).toFixed(2)}`
                        : '0.00'}
                  </span>
                </div>
              </div>

              {state.data.lineItems.length > 0 ? (
                <div className="pt-2.5 border-t border-dashed border-[#0B1F1A]/20 space-y-1.5 max-h-40 overflow-y-auto">
                  <p className="text-[12px] font-semibold text-[#3B554D]">
                    {state.data.lineItems.length} line item
                    {state.data.lineItems.length === 1 ? '' : 's'}
                  </p>
                  {state.data.lineItems.map((it, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 text-[13px]"
                    >
                      <span className="text-[#0B1F1A] truncate">
                        {it.quantity !== 1 ? `${it.quantity}× ` : ''}
                        {it.name}
                      </span>
                      <span className="text-[#3B554D] tabular-nums shrink-0 font-medium">
                        {it.totalPrice.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : null}

              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={enterReviewFromVerified}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold text-[#065F46] hover:bg-[#065F46]/10 transition-colors cursor-pointer"
                >
                  <PencilLine className="h-3.5 w-3.5" />
                  <span>Edit values</span>
                </button>
              </div>

              <ScanFeedbackRow feedback={feedback} onRate={dispatchScanFeedback} />
            </div>
            <ReceiptEdge position="bottom" />
          </motion.div>

          {renderAssignSplitCard(state.data.grandTotal, state.data.currency)}

          <div className="space-y-2">
            {onSaveNow ? (
              <Button
                type="button"
                variant="primary"
                size="md"
                loading={savingNow}
                disabled={savingNow || loadingMembers}
                onClick={() => void handleConfirmSaveNow(state.data)}
                className="w-full min-h-[44px]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Save Expense Now</span>
              </Button>
            ) : null}
            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={savingNow}
                onClick={reset}
                className="flex-1 min-h-[44px]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retake Photo</span>
              </Button>
              <Button
                type="button"
                variant={onSaveNow ? 'secondary' : 'primary'}
                size="md"
                disabled={savingNow || loadingMembers}
                onClick={() => handleConfirmApply(state.data)}
                className="flex-1 min-h-[44px]"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Apply to Form</span>
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {state.kind === 'review' ? (
        <div className="space-y-4">
          <ReceiptThumbnailBar
            previewUrl={state.previewUrl}
            expanded={previewExpanded}
            onToggleExpand={() => setPreviewExpanded((prev) => !prev)}
            label="Review & fix flagged fields"
          />

          <motion.div
            {...paperMotionProps}
            className="drop-shadow-[0_12px_28px_rgba(0,0,0,0.45)]"
          >
            <ReceiptEdge position="top" />
            <div className="bg-[#F3F7F2] text-[#0B1F1A] px-4 py-4 space-y-3.5">
              <div className="rounded-lg border border-[#FFC247] bg-[#FFC247]/18 px-3 py-2.5 space-y-1">
                <div className="flex items-center gap-2 text-xs font-bold text-[#664200]">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>Review &amp; fix before saving</span>
                </div>
                <ul className="list-disc pl-4 space-y-0.5 text-[12px] text-[#5C3D00]">
                  {state.reasons.map((reason, idx) => (
                    <li key={idx}>{reason}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="scan-merchant"
                    className="mb-1 flex items-center text-[12px] font-semibold text-[#3B554D]"
                  >
                    <span>Merchant name</span>
                    {isFieldUncertain(state.uncertainFields, 'merchantName') ? (
                      <UncertainTag />
                    ) : null}
                  </label>
                  <input
                    id="scan-merchant"
                    type="text"
                    value={reviewForm.merchantName}
                    onChange={(e) =>
                      setReviewForm((prev) => ({
                        ...prev,
                        merchantName: e.target.value,
                      }))
                    }
                    placeholder="e.g. Swiggy Instamart"
                    className={paperInputClass(
                      isFieldUncertain(state.uncertainFields, 'merchantName'),
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="scan-date"
                      className="mb-1 flex items-center text-[12px] font-semibold text-[#3B554D]"
                    >
                      <span>Date</span>
                      {isFieldUncertain(state.uncertainFields, 'date') ? (
                        <UncertainTag />
                      ) : null}
                    </label>
                    <input
                      id="scan-date"
                      type="date"
                      value={reviewForm.date}
                      onChange={(e) =>
                        setReviewForm((prev) => ({
                          ...prev,
                          date: e.target.value,
                        }))
                      }
                      className={cn(
                        paperInputClass(
                          isFieldUncertain(state.uncertainFields, 'date'),
                        ),
                        'tabular-nums [color-scheme:light]',
                      )}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="scan-category"
                      className="mb-1 flex items-center text-[12px] font-semibold text-[#3B554D]"
                    >
                      <span>Category</span>
                      {isFieldUncertain(state.uncertainFields, 'category') ? (
                        <UncertainTag />
                      ) : null}
                    </label>
                    <select
                      id="scan-category"
                      value={reviewForm.category}
                      onChange={(e) =>
                        setReviewForm((prev) => ({
                          ...prev,
                          category: e.target.value,
                        }))
                      }
                      className={paperInputClass(
                        isFieldUncertain(state.uncertainFields, 'category'),
                      )}
                    >
                      {RECEIPT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat.charAt(0) + cat.slice(1).toLowerCase()}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="scan-subtotal"
                      className="mb-1 flex items-center text-[12px] font-semibold text-[#3B554D]"
                    >
                      <span>Subtotal</span>
                      {isFieldUncertain(state.uncertainFields, 'subtotal') ? (
                        <UncertainTag />
                      ) : null}
                    </label>
                    <input
                      id="scan-subtotal"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={reviewForm.subtotal}
                      onChange={(e) =>
                        setReviewForm((prev) => ({
                          ...prev,
                          subtotal: e.target.value,
                        }))
                      }
                      placeholder="0.00"
                      className={cn(
                        paperInputClass(
                          isFieldUncertain(state.uncertainFields, 'subtotal'),
                        ),
                        'tabular-nums',
                      )}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="scan-tax"
                      className="mb-1 flex items-center text-[12px] font-semibold text-[#3B554D]"
                    >
                      <span>Tax total</span>
                      {isFieldUncertain(state.uncertainFields, 'taxTotal') ? (
                        <UncertainTag />
                      ) : null}
                    </label>
                    <input
                      id="scan-tax"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={reviewForm.taxTotal}
                      onChange={(e) =>
                        setReviewForm((prev) => ({
                          ...prev,
                          taxTotal: e.target.value,
                        }))
                      }
                      placeholder="0.00"
                      className={cn(
                        paperInputClass(
                          isFieldUncertain(state.uncertainFields, 'taxTotal'),
                        ),
                        'tabular-nums',
                      )}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="scan-tip"
                      className="mb-1 flex items-center text-[12px] font-semibold text-[#3B554D]"
                    >
                      <span>Tip / service charge</span>
                      {isFieldUncertain(
                        state.uncertainFields,
                        'tipOrServiceCharge',
                      ) ? (
                        <UncertainTag />
                      ) : null}
                    </label>
                    <input
                      id="scan-tip"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={reviewForm.tipOrServiceCharge}
                      onChange={(e) =>
                        setReviewForm((prev) => ({
                          ...prev,
                          tipOrServiceCharge: e.target.value,
                        }))
                      }
                      placeholder="0.00"
                      className={cn(
                        paperInputClass(
                          isFieldUncertain(
                            state.uncertainFields,
                            'tipOrServiceCharge',
                          ),
                        ),
                        'tabular-nums',
                      )}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="scan-discount"
                      className="mb-1 flex items-center text-[12px] font-semibold text-[#3B554D]"
                    >
                      <span>Discount</span>
                      {isFieldUncertain(state.uncertainFields, 'discount') ? (
                        <UncertainTag />
                      ) : null}
                    </label>
                    <input
                      id="scan-discount"
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={reviewForm.discount}
                      onChange={(e) =>
                        setReviewForm((prev) => ({
                          ...prev,
                          discount: e.target.value,
                        }))
                      }
                      placeholder="0.00"
                      className={cn(
                        paperInputClass(
                          isFieldUncertain(state.uncertainFields, 'discount'),
                        ),
                        'tabular-nums',
                      )}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="scan-grand-total"
                    className="mb-1 flex items-center text-[12px] font-bold text-[#0B1F1A]"
                  >
                    <span>Grand total ({reviewForm.currency})</span>
                    {isFieldUncertain(state.uncertainFields, 'grandTotal') ||
                    !reviewCheck.hasValidTotal ? (
                      <UncertainTag />
                    ) : null}
                  </label>
                  <input
                    id="scan-grand-total"
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={reviewForm.grandTotal}
                    onChange={(e) =>
                      setReviewForm((prev) => ({
                        ...prev,
                        grandTotal: e.target.value,
                      }))
                    }
                    placeholder="Enter final payable total"
                    className={cn(
                      paperInputClass(
                        isFieldUncertain(state.uncertainFields, 'grandTotal'),
                      ),
                      'font-bold text-lg sm:text-base tabular-nums',
                      !reviewCheck.hasValidTotal && 'border-2 border-[#C43728]',
                    )}
                  />
                  {!reviewCheck.hasValidTotal ? (
                    <p className="mt-1 text-[12px] font-medium text-[#C43728]">
                      Enter a grand total above 0 to continue.
                    </p>
                  ) : reviewCheck.reconciles === true ? (
                    <p className="mt-1 text-[12px] font-semibold text-[#065F46]">
                      Totals add up.
                    </p>
                  ) : reviewCheck.reconciles === false ? (
                    <p className="mt-1 text-[12px] font-medium text-[#C43728] tabular-nums">
                      Differs from subtotal + tax + tip − discount by{' '}
                      {Math.abs(reviewCheck.diff).toFixed(2)}. You can still adjust or confirm.
                    </p>
                  ) : null}
                </div>

                <div className="pt-2.5 border-t border-dashed border-[#0B1F1A]/20 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-[#3B554D]">
                      Line items ({reviewForm.lineItems.length})
                    </span>
                    <button
                      type="button"
                      onClick={addLineItem}
                      className="inline-flex min-h-[36px] items-center gap-1 rounded-md border border-[#0B1F1A]/20 bg-white/75 px-2.5 text-xs font-semibold text-[#0B1F1A] hover:bg-white cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add item</span>
                    </button>
                  </div>

                  {reviewForm.lineItems.length > 0 ? (
                    <div className="space-y-2 max-h-52 overflow-y-auto pr-0.5">
                      {reviewForm.lineItems.map((item, idx) => {
                        const flagged = isLineItemUncertain(
                          state.uncertainFields,
                          idx,
                          item.confidence,
                        );
                        return (
                          <div
                            key={item._id}
                            className={cn(
                              'rounded-lg p-2 space-y-2 border',
                              flagged
                                ? 'border-[#FFC247] bg-[#FFC247]/15'
                                : 'border-[#0B1F1A]/12 bg-white/60',
                            )}
                          >
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                aria-label={`Item ${idx + 1} name`}
                                value={item.name}
                                onChange={(e) =>
                                  updateLineItem(item._id, {
                                    name: e.target.value,
                                  })
                                }
                                placeholder="Item name"
                                className="flex-1 min-h-[44px] rounded-lg border border-[#0B1F1A]/20 bg-white px-2.5 text-base sm:text-sm text-[#0B1F1A] placeholder:text-[#3B554D]/60 focus:border-[#065F46] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => removeLineItem(item._id)}
                                aria-label={`Remove item ${idx + 1}`}
                                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[#0B1F1A]/15 bg-white/80 text-[#C43728] hover:bg-[#C43728]/10 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              <input
                                type="number"
                                inputMode="decimal"
                                step="any"
                                min="0.01"
                                aria-label={`Item ${idx + 1} quantity`}
                                value={item.quantity}
                                onChange={(e) =>
                                  updateLineItem(item._id, {
                                    quantity: e.target.value,
                                  })
                                }
                                placeholder="Qty"
                                className="min-h-[44px] rounded-lg border border-[#0B1F1A]/20 bg-white px-2.5 text-base sm:text-sm text-[#0B1F1A] tabular-nums focus:border-[#065F46] focus:outline-none"
                              />
                              <input
                                type="number"
                                inputMode="decimal"
                                step="0.01"
                                min="0"
                                aria-label={`Item ${idx + 1} price`}
                                value={item.totalPrice}
                                onChange={(e) =>
                                  updateLineItem(item._id, {
                                    totalPrice: e.target.value,
                                  })
                                }
                                placeholder="Total"
                                className="min-h-[44px] rounded-lg border border-[#0B1F1A]/20 bg-white px-2.5 text-base sm:text-sm text-[#0B1F1A] tabular-nums focus:border-[#065F46] focus:outline-none"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[12px] text-[#3B554D]">
                      No line items extracted. You can add items or confirm using the grand total.
                    </p>
                  )}
                </div>
              </div>

              <ScanFeedbackRow feedback={feedback} onRate={dispatchScanFeedback} />
            </div>
            <ReceiptEdge position="bottom" />
          </motion.div>

          {renderAssignSplitCard(reviewCheck.grandTotal ?? 0, reviewForm.currency)}

          <div className="space-y-2">
            <Button
              type="button"
              variant="primary"
              size="md"
              loading={savingNow}
              disabled={!reviewCheck.hasValidTotal || savingNow || loadingMembers}
              onClick={confirmReviewValues}
              className="w-full min-h-[44px]"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{onSaveNow ? 'Save Expense Now' : 'Apply to Form'}</span>
            </Button>
            {onSaveNow ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={!reviewCheck.hasValidTotal || savingNow || loadingMembers}
                onClick={() => {
                  if (!reviewCheck.hasValidTotal || reviewCheck.grandTotal === null) return;
                  const subtotal = parseOptionalNumber(reviewForm.subtotal);
                  const taxTotal = parseOptionalNumber(reviewForm.taxTotal) ?? 0;
                  const tipOrServiceCharge = parseOptionalNumber(reviewForm.tipOrServiceCharge) ?? 0;
                  const discount = parseOptionalNumber(reviewForm.discount) ?? 0;
                  const grandTotal = reviewCheck.grandTotal;
                  const lineItems: ScannedReceiptLineItem[] = reviewForm.lineItems
                    .map((it): ScannedReceiptLineItem | null => {
                      const qty = Number(it.quantity);
                      const totalPrice = Number(it.totalPrice);
                      if (!it.name.trim() || !Number.isFinite(totalPrice) || totalPrice <= 0) return null;
                      const safeQty = Number.isFinite(qty) && qty > 0 ? qty : 1;
                      return {
                        name: it.name.trim(),
                        quantity: safeQty,
                        unitPrice: round2(totalPrice / safeQty),
                        totalPrice: round2(totalPrice),
                        confidence: 'HIGH',
                      };
                    })
                    .filter((x): x is ScannedReceiptLineItem => x !== null);
                  const baseForPercent =
                    subtotal !== null && subtotal > 0
                      ? subtotal
                      : lineItems.length > 0
                        ? round2(lineItems.reduce((acc, it) => acc + it.totalPrice, 0))
                        : 0;
                  handleConfirmApply({
                    isReceipt: true,
                    overallConfidence: state.overallConfidence,
                    merchantName: reviewForm.merchantName.trim() || null,
                    date: /^\d{4}-\d{2}-\d{2}$/.test(reviewForm.date.trim()) ? reviewForm.date.trim() : null,
                    currency: reviewForm.currency.trim().toUpperCase() || 'INR',
                    category: reviewForm.category || 'OTHER',
                    subtotal,
                    taxTotal,
                    tipOrServiceCharge,
                    discount,
                    grandTotal,
                    lineItems,
                    taxPercent: baseForPercent > 0 && taxTotal > 0 ? round2((taxTotal / baseForPercent) * 100) : 0,
                    tipPercent: baseForPercent > 0 && tipOrServiceCharge > 0 ? round2((tipOrServiceCharge / baseForPercent) * 100) : 0,
                    mathVerified: reviewCheck.reconciles === true,
                    verifiedAt: new Date().toISOString(),
                  });
                }}
                className="w-full min-h-[44px]"
              >
                Apply to Form
              </Button>
            ) : null}
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="secondary"
                size="md"
                onClick={reset}
                className="flex-1 min-h-[44px]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Retake Photo</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={onClose}
                className="flex-1 min-h-[44px]"
              >
                Enter Manually
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </Sheet>
  );
}
