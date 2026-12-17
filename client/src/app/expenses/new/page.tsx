'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, RotateCcw, ScanLine, Sparkles, Trash2 } from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { HeaderActionButton, PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/ui/ErrorState';
import OwinoInteractiveLoader from '@/components/common/OwinoInteractiveLoader';
import ItemizedBillSplitModal from '@/components/expense/ItemizedBillSplitModal';
import ReceiptScanSheet, {
  type ScannedReceiptAssignment,
  type ScannedReceiptData,
} from '@/components/expense/ReceiptScanSheet';
import { ExpenseDetailsCard } from '@/components/expense/editor/ExpenseDetailsCard';
import { ExpenseParticipantsCard } from '@/components/expense/editor/ExpenseParticipantsCard';
import { ExpenseSplitMethodCard } from '@/components/expense/editor/ExpenseSplitMethodCard';
import { ExpenseSummaryRail } from '@/components/expense/editor/ExpenseSummaryRail';
import { ParticipantPickerSheet } from '@/components/expense/editor/ParticipantPickerSheet';
import {
  cleanEditorName,
  computeMemberShare,
  computeSplitMetrics,
  getCurrencySymbol,
  getDraftStorageKey,
  round2,
  type EditorDraftData,
  type EditorGroup,
  type EditorMember,
  type SplitType,
} from '@/components/expense/editor/expenseEditorTypes';
import { showToast } from '@/components/feedback/Toast';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { expenseApi, friendApi, groupApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import { buildDraftKey, clearScopedDraft, useUnsavedChangesWarning } from '@/lib/useFormDraft';
import { sortGroups } from '@/lib/utils';

const VALID_SPLIT_TYPES: readonly SplitType[] = [
  'EQUAL',
  'EXACT',
  'PERCENTAGE',
  'SHARES',
  'ADJUSTMENT',
];

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `exp_${crypto.randomUUID()}`;
  }
  return `exp_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function normalizeGroupMembers(rawMembers: any[]): EditorMember[] {
  const seen = new Set<string>();
  const normalized: EditorMember[] = [];
  for (const m of rawMembers || []) {
    const uid = m?.user?.id || m?.userId;
    if (!uid || seen.has(uid)) continue;
    seen.add(uid);
    normalized.push({
      userId: uid,
      role: m?.role,
      user: {
        id: uid,
        name: m?.user?.name || m?.user?.fullName || m?.user?.email?.split('@')[0] || 'Member',
        email: m?.user?.email,
        username: m?.user?.username,
        avatarUrl: m?.user?.avatarUrl,
      },
    });
  }
  return normalized;
}

function NewExpenseContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, profile } = useAuth();

  const currentUserId = profile?.id || user?.id || '';
  const userKey = currentUserId || null;

  const preselectedGroupId = searchParams.get('groupId') || '';
  const preselectedFriendId = searchParams.get('friendId') || '';
  const editId = searchParams.get('edit') || '';
  const cloneId = searchParams.get('clone') || '';
  const queryDescription = searchParams.get('description') || '';
  const queryAmount = searchParams.get('amount') || '';
  const queryCategory = searchParams.get('category') || '';

  const isEditMode = Boolean(editId);
  const isCloneMode = Boolean(cloneId);
  const targetExpenseId = editId || cloneId;

  // Form fields
  const [description, setDescription] = useState(queryDescription);
  const [amount, setAmount] = useState(queryAmount);
  const [category, setCategory] = useState(queryCategory || 'FOOD');
  const [groupId, setGroupId] = useState(preselectedGroupId);
  const [paidById, setPaidById] = useState(() => (!editId && !cloneId ? currentUserId : ''));
  const [splitType, setSplitType] = useState<SplitType>('EQUAL');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Member selection & split maps
  const [allMembers, setAllMembers] = useState<EditorMember[]>([]);
  const [selectedMemberIds, setSelectedMemberIds] = useState<string[]>([]);
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});
  const [percentages, setPercentages] = useState<Record<string, string>>({});
  const [shares, setShares] = useState<Record<string, string>>({});
  const [adjustments, setAdjustments] = useState<Record<string, string>>({});

  // UI & Draft state
  const [hasInitialized, setHasInitialized] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [availableDraft, setAvailableDraft] = useState<EditorDraftData | null>(null);
  const [itemizedModalOpen, setItemizedModalOpen] = useState(false);
  const [scanSheetOpen, setScanSheetOpen] = useState(false);
  const [participantPickerOpen, setParticipantPickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const hasInitializedRef = useRef(false);
  const lastTargetRef = useRef<string | null>(targetExpenseId);
  const isFormDirtyRef = useRef(false);
  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const activeDraftKey = useMemo(
    () =>
      isEditMode && editId
        ? buildDraftKey(`expense_edit_${editId}`, userKey)
        : getDraftStorageKey(userKey),
    [isEditMode, editId, userKey],
  );

  // Default payer to current user on new expense creation once auth resolves
  useEffect(() => {
    if (!isEditMode && !isCloneMode && currentUserId && !paidById) {
      setPaidById(currentUserId);
    }
  }, [isEditMode, isCloneMode, currentUserId, paidById]);

  // Preserve typed fields if profile resolves after initial interaction; only reset on target switch
  useEffect(() => {
    if (lastTargetRef.current !== targetExpenseId) {
      lastTargetRef.current = targetExpenseId;
      hasInitializedRef.current = false;
      setHasInitialized(false);
      isFormDirtyRef.current = false;
      idempotencyKeyRef.current = createIdempotencyKey();
      return;
    }
    if (!isFormDirtyRef.current) {
      hasInitializedRef.current = false;
      setHasInitialized(false);
      idempotencyKeyRef.current = createIdempotencyKey();
    }
  }, [userKey, targetExpenseId]);

  const groupsQuery = useQuery<EditorGroup[]>({
    queryKey: ['groups', userKey],
    enabled: Boolean(userKey),
    queryFn: async () => {
      const res = await groupApi.list();
      const raw: EditorGroup[] = Array.isArray(res.data?.data) ? res.data.data : [];
      const normalized = raw.map((g) => ({
        ...g,
        isPersonal:
          g.isPersonal ??
          (g.type === 'PERSONAL' || g.name?.toLowerCase() === 'personal'),
        lastActivityAt: g.lastActivityAt ?? g.updatedAt ?? g.createdAt,
      }));
      return sortGroups(normalized);
    },
  });

  const friendsQuery = useQuery<any[]>({
    queryKey: ['friends', 'list', userKey],
    enabled: Boolean(userKey),
    queryFn: async () => {
      const res = await friendApi.list();
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  const sourceExpenseQuery = useQuery({
    queryKey: ['expense', targetExpenseId, userKey],
    enabled: Boolean(userKey && targetExpenseId),
    queryFn: async () => {
      const res = await expenseApi.get(targetExpenseId);
      return res.data?.data || res.data;
    },
  });

  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);
  const friends = useMemo(() => friendsQuery.data ?? [], [friendsQuery.data]);

  const buildPersonalMembers = useCallback(
    (friendList: any[]): EditorMember[] => {
      const me: EditorMember = {
        userId: currentUserId,
        user: {
          id: currentUserId,
          name: profile?.name || user?.email?.split('@')[0] || 'You',
          email: profile?.email || user?.email || undefined,
          avatarUrl: profile?.avatarUrl,
        },
      };
      const mappedFriends: EditorMember[] = (friendList || []).map((f: any) => ({
        userId: f.id,
        user: {
          id: f.id,
          name: f.name || f.email?.split('@')[0] || 'Friend',
          email: f.email,
          username: f.username,
          avatarUrl: f.avatarUrl,
        },
      }));
      const seen = new Set<string>();
      const out: EditorMember[] = [];
      for (const item of [me, ...mappedFriends]) {
        if (!item.userId || seen.has(item.userId)) continue;
        seen.add(item.userId);
        out.push(item);
      }
      return out;
    },
    [currentUserId, profile?.avatarUrl, profile?.email, profile?.name, user?.email],
  );

  const fetchGroupMembers = useCallback(
    async (gid: string): Promise<EditorMember[]> => {
      const detail = await queryClient.fetchQuery({
        queryKey: ['group', gid, userKey],
        queryFn: async () => {
          const res = await groupApi.get(gid);
          return res.data?.data;
        },
        staleTime: 30_000,
      });
      return normalizeGroupMembers(detail?.members || []);
    },
    [queryClient, userKey],
  );

  const applyPersonalScope = useCallback(
    (friendList: any[], restoredIds?: string[], overridePaidBy?: string) => {
      const list = buildPersonalMembers(friendList);
      setAllMembers(list);
      const validIds = new Set(list.map((m) => m.userId));
      if (restoredIds && restoredIds.length > 0) {
        const filtered = restoredIds.filter((id) => validIds.has(id));
        setSelectedMemberIds(filtered.length > 0 ? filtered : [currentUserId]);
      } else if (preselectedFriendId && validIds.has(preselectedFriendId)) {
        setSelectedMemberIds(
          Array.from(new Set([currentUserId, preselectedFriendId].filter(Boolean))),
        );
      } else {
        setSelectedMemberIds(currentUserId ? [currentUserId] : []);
      }
      setPaidById((prev) => {
        const candidate = overridePaidBy || prev;
        if (candidate && validIds.has(candidate)) return candidate;
        return currentUserId || list[0]?.userId || '';
      });
    },
    [buildPersonalMembers, currentUserId, preselectedFriendId],
  );

  const applyGroupScope = useCallback(
    async (gid: string, restoredIds?: string[], overridePaidBy?: string) => {
      try {
        const members = await fetchGroupMembers(gid);
        setAllMembers(members);
        const allIds = members.map((m) => m.userId);
        const validSet = new Set(allIds);

        if (restoredIds && restoredIds.length > 0) {
          const filtered = restoredIds.filter((id) => validSet.has(id));
          setSelectedMemberIds(filtered.length > 0 ? filtered : allIds);
        } else {
          setSelectedMemberIds(allIds);
        }

        setPaidById((prev) => {
          const candidate = overridePaidBy || prev;
          if (candidate && validSet.has(candidate)) return candidate;
          if (currentUserId && validSet.has(currentUserId)) return currentUserId;
          return allIds[0] || '';
        });
      } catch {
        showToast('Could not load group members.', 'error');
      }
    },
    [currentUserId, fetchGroupMembers],
  );

  // Render create mode immediately without blocking on groups/friends network calls;
  // only wait for sourceExpenseQuery when opening an existing expense to edit/clone.
  const isWaitingForEditTarget = Boolean(targetExpenseId) && !hasInitialized && sourceExpenseQuery.isLoading;

  useEffect(() => {
    if (
      !userKey ||
      hasInitializedRef.current ||
      (targetExpenseId && sourceExpenseQuery.isLoading)
    ) {
      return;
    }

    // If create mode has groups/friends still loading, keep UI interactive and populate
    // default scope once groups & friends settle without wiping user-typed fields.
    if (!targetExpenseId && (groupsQuery.isLoading || friendsQuery.isLoading)) {
      setHasInitialized((prev) => (prev ? prev : true));
      return;
    }

    hasInitializedRef.current = true;

    const hydrate = async () => {
      // Purge any legacy unscoped draft key to eliminate cross-user leakage
      try {
        localStorage.removeItem('owino_expense_new_draft');
      } catch {}

      if (targetExpenseId && sourceExpenseQuery.data) {
        const exp = sourceExpenseQuery.data;
        setDescription(exp.description || '');
        setAmount(String(exp.amount || ''));
        setCategory(exp.category || 'FOOD');
        const resolvedSplit = VALID_SPLIT_TYPES.includes(exp.splitType)
          ? (exp.splitType as SplitType)
          : 'EQUAL';
        setSplitType(resolvedSplit);
        setNotes(exp.notes || '');
        if (isEditMode && exp.date) {
          setDate(new Date(exp.date).toISOString().split('T')[0]);
        } else {
          setDate(new Date().toISOString().split('T')[0]);
        }
        const expPayerId = exp.paidById || currentUserId;
        setPaidById(expPayerId);

        const targetGid = exp.groupId || preselectedGroupId || '';
        setGroupId(targetGid);
        const existingMemberIds: string[] = (exp.shares || []).map((s: any) => s.userId);

        if (targetGid) {
          await applyGroupScope(targetGid, existingMemberIds, expPayerId);
        } else {
          applyPersonalScope(friends, existingMemberIds, expPayerId);
        }

        if (resolvedSplit === 'EXACT') {
          const map: Record<string, string> = {};
          (exp.shares || []).forEach((s: any) => {
            map[s.userId] = String(s.amount);
          });
          setExactAmounts(map);
        } else if (resolvedSplit === 'PERCENTAGE') {
          const map: Record<string, string> = {};
          const totalAmt = Number(exp.amount) || 1;
          (exp.shares || []).forEach((s: any) => {
            map[s.userId] = String(round2((Number(s.amount) / totalAmt) * 100));
          });
          setPercentages(map);
        } else if (resolvedSplit === 'SHARES') {
          const map: Record<string, string> = {};
          const positiveAmounts = (exp.shares || [])
            .map((s: any) => Number(s.amount))
            .filter((n: number) => n > 0);
          const minAmt = positiveAmounts.length > 0 ? Math.min(...positiveAmounts) : 1;
          (exp.shares || []).forEach((s: any) => {
            const ratio = minAmt > 0 ? Number(s.amount) / minAmt : 1;
            map[s.userId] = String(Math.max(1, Math.round(ratio * 10) / 10));
          });
          setShares(map);
        }

        setHasInitialized(true);
        if (activeDraftKey) {
          try {
            const rawEditDraft = localStorage.getItem(activeDraftKey);
            if (rawEditDraft) {
              const parsed = JSON.parse(rawEditDraft) as EditorDraftData;
              if (
                parsed &&
                parsed.userId === userKey &&
                (parsed.description || (parsed.amount && parseFloat(parsed.amount) > 0))
              ) {
                setAvailableDraft(parsed);
              }
            }
          } catch {}
        }
        return;
      }

      // Check user-scoped draft (in fresh create mode without query prefill)
      if (activeDraftKey && !isEditMode && !isCloneMode && !queryDescription && !queryAmount) {
        try {
          const raw = localStorage.getItem(activeDraftKey);
          if (raw) {
            const parsed = JSON.parse(raw) as EditorDraftData;
            if (
              parsed &&
              parsed.userId === userKey &&
              (parsed.description || (parsed.amount && parseFloat(parsed.amount) > 0))
            ) {
              setAvailableDraft(parsed);
            } else if (parsed && parsed.userId !== userKey) {
              localStorage.removeItem(activeDraftKey);
            }
          }
        } catch {}
      }

      if (!isFormDirtyRef.current) {
        try {
          const prefsRaw = localStorage.getItem('owino_user_preferences');
          if (prefsRaw) {
            const prefs = JSON.parse(prefsRaw);
            if (VALID_SPLIT_TYPES.includes(prefs.defaultSplitType)) {
              setSplitType(prefs.defaultSplitType);
            }
          }
        } catch {}

        const finalGid = preselectedGroupId
          ? preselectedGroupId
          : preselectedFriendId
            ? ''
            : groups.length > 0
              ? groups[0].id
              : '';

        setGroupId(finalGid);
        if (finalGid) {
          await applyGroupScope(finalGid);
        } else {
          applyPersonalScope(friends);
        }
      } else {
        setAllMembers((prev) => (prev.length > 0 ? prev : buildPersonalMembers(friends)));
      }
      setHasInitialized(true);
    };

    void hydrate();
  }, [
    userKey,
    groupsQuery.isLoading,
    friendsQuery.isLoading,
    sourceExpenseQuery.isLoading,
    sourceExpenseQuery.data,
    targetExpenseId,
    isEditMode,
    isCloneMode,
    queryDescription,
    queryAmount,
    preselectedGroupId,
    preselectedFriendId,
    groups,
    friends,
    currentUserId,
    buildPersonalMembers,
    applyGroupScope,
    applyPersonalScope,
    activeDraftKey,
  ]);

  const hasAnyTypedInput =
    description.trim().length > 0 ||
    (Boolean(amount) && parseFloat(amount) > 0) ||
    notes.trim().length > 0 ||
    Object.keys(exactAmounts).length > 0 ||
    Object.keys(percentages).length > 0 ||
    Object.keys(shares).length > 0 ||
    Object.keys(adjustments).length > 0;

  // Mark form dirty on meaningful edits
  useEffect(() => {
    if (!hasInitialized) return;
    if (hasAnyTypedInput) {
      isFormDirtyRef.current = true;
    }
  }, [hasInitialized, hasAnyTypedInput]);

  useUnsavedChangesWarning(hasInitialized && hasAnyTypedInput);

  // Save user-scoped draft debounced across create and edit modes
  useEffect(() => {
    if (!hasInitialized || !userKey || !activeDraftKey) return;
    if (!isFormDirtyRef.current || (!description.trim() && (!amount || parseFloat(amount) <= 0))) {
      return;
    }

    const timer = setTimeout(() => {
      try {
        const draftData: EditorDraftData = {
          userId: userKey,
          description,
          amount,
          category,
          groupId,
          paidById,
          splitType,
          notes,
          date,
          selectedMemberIds,
          exactAmounts,
          percentages,
          shares,
          adjustments,
          timestamp: Date.now(),
        };
        localStorage.setItem(activeDraftKey, JSON.stringify(draftData));
      } catch {}
    }, 450);

    return () => clearTimeout(timer);
  }, [
    hasInitialized,
    activeDraftKey,
    userKey,
    description,
    amount,
    category,
    groupId,
    paidById,
    splitType,
    notes,
    date,
    selectedMemberIds,
    exactAmounts,
    percentages,
    shares,
    adjustments,
  ]);

  const handleGroupChange = async (newGid: string) => {
    setGroupId(newGid);
    if (newGid) {
      await applyGroupScope(newGid);
    } else {
      applyPersonalScope(friends);
    }
  };

  const toggleMemberSelection = (uid: string) => {
    setSelectedMemberIds((prev) => {
      if (prev.includes(uid)) {
        if (prev.length <= 1) return prev;
        return prev.filter((id) => id !== uid);
      }
      return [...prev, uid];
    });
  };

  const handleRestoreDraft = async () => {
    if (!availableDraft) return;
    if (availableDraft.description) setDescription(availableDraft.description);
    if (availableDraft.amount) setAmount(availableDraft.amount);
    if (availableDraft.category) setCategory(availableDraft.category);
    if (availableDraft.splitType) setSplitType(availableDraft.splitType);
    if (availableDraft.notes) setNotes(availableDraft.notes);
    if (availableDraft.date) setDate(availableDraft.date);
    if (availableDraft.exactAmounts) setExactAmounts(availableDraft.exactAmounts);
    if (availableDraft.percentages) setPercentages(availableDraft.percentages);
    if (availableDraft.shares) setShares(availableDraft.shares);
    if (availableDraft.adjustments) setAdjustments(availableDraft.adjustments);

    const targetGid =
      availableDraft.groupId !== undefined ? availableDraft.groupId : preselectedGroupId;
    setGroupId(targetGid);
    if (targetGid) {
      await applyGroupScope(
        targetGid,
        availableDraft.selectedMemberIds,
        availableDraft.paidById,
      );
    } else {
      applyPersonalScope(
        friends,
        availableDraft.selectedMemberIds,
        availableDraft.paidById,
      );
    }
    setDraftRestored(true);
    setAvailableDraft(null);
    isFormDirtyRef.current = true;
    showToast('Draft restored', 'info');
  };

  const handleDiscardDraft = () => {
    clearScopedDraft(activeDraftKey);
    setAvailableDraft(null);
    setDraftRestored(false);
  };

  const handleClearForm = () => {
    isFormDirtyRef.current = false;
    clearScopedDraft(activeDraftKey);
    setAvailableDraft(null);
    setDraftRestored(false);
    setDescription('');
    setAmount('');
    setNotes('');
    setExactAmounts({});
    setPercentages({});
    setShares({});
    setAdjustments({});
    setHasAttemptedSubmit(false);
    setErrorMsg('');
    idempotencyKeyRef.current = createIdempotencyKey();
  };

  const selectedGroup = useMemo(
    () => groups.find((g) => g.id === groupId) || null,
    [groups, groupId],
  );
  const currency = selectedGroup?.currency || 'INR';
  const currencySymbol = getCurrencySymbol(currency);

  const numericTotal = useMemo(() => {
    const parsed = parseFloat(amount);
    return Number.isNaN(parsed) || parsed <= 0 ? 0 : parsed;
  }, [amount]);

  const activeMembers = useMemo(
    () => allMembers.filter((m) => selectedMemberIds.includes(m.userId)),
    [allMembers, selectedMemberIds],
  );

  const splitMetrics = useMemo(
    () =>
      computeSplitMetrics({
        splitType,
        numericTotal,
        activeMembers,
        exactAmounts,
        percentages,
        shares,
        adjustments,
        currencySymbol,
      }),
    [
      splitType,
      numericTotal,
      activeMembers,
      exactAmounts,
      percentages,
      shares,
      adjustments,
      currencySymbol,
    ],
  );

  // Quick distribution helpers
  const handleAutoDistributeExact = () => {
    if (numericTotal <= 0 || activeMembers.length === 0) return;
    const filledUids = new Set<string>();
    let filledSum = 0;
    activeMembers.forEach((m) => {
      const val = parseFloat(exactAmounts[m.userId] || '0');
      if (!Number.isNaN(val) && val > 0) {
        filledUids.add(m.userId);
        filledSum += val;
      }
    });

    const unfilled = activeMembers.filter((m) => !filledUids.has(m.userId));
    if (unfilled.length === 0 || unfilled.length === activeMembers.length || filledSum >= numericTotal) {
      const perPerson = Math.floor((numericTotal / activeMembers.length) * 100) / 100;
      const rem = round2(numericTotal - perPerson * activeMembers.length);
      const next: Record<string, string> = {};
      activeMembers.forEach((m, i) => {
        next[m.userId] = (i === 0 ? perPerson + rem : perPerson).toFixed(2);
      });
      setExactAmounts(next);
      return;
    }

    const remaining = round2(numericTotal - filledSum);
    const perPerson = Math.floor((remaining / unfilled.length) * 100) / 100;
    const rem = round2(remaining - perPerson * unfilled.length);
    const next = { ...exactAmounts };
    unfilled.forEach((m, i) => {
      next[m.userId] = (i === 0 ? perPerson + rem : perPerson).toFixed(2);
    });
    setExactAmounts(next);
  };

  const handleAutoDistributePercentages = () => {
    if (activeMembers.length === 0) return;
    const filledUids = new Set<string>();
    let filledSum = 0;
    activeMembers.forEach((m) => {
      const val = parseFloat(percentages[m.userId] || '0');
      if (!Number.isNaN(val) && val > 0) {
        filledUids.add(m.userId);
        filledSum += val;
      }
    });

    const unfilled = activeMembers.filter((m) => !filledUids.has(m.userId));
    if (unfilled.length === 0 || unfilled.length === activeMembers.length || filledSum >= 100) {
      const count = activeMembers.length;
      const equalPct = Math.floor((100 / count) * 10) / 10;
      const rem = Math.round((100 - equalPct * count) * 10) / 10;
      const next: Record<string, string> = {};
      activeMembers.forEach((m, i) => {
        next[m.userId] = String(i === 0 ? equalPct + rem : equalPct);
      });
      setPercentages(next);
      return;
    }

    const remaining = Math.round((100 - filledSum) * 10) / 10;
    const perPerson = Math.floor((remaining / unfilled.length) * 10) / 10;
    const rem = Math.round((remaining - perPerson * unfilled.length) * 10) / 10;
    const next = { ...percentages };
    unfilled.forEach((m, i) => {
      next[m.userId] = String(i === 0 ? perPerson + rem : perPerson);
    });
    setPercentages(next);
  };

  const handleResetShares = () => {
    const next: Record<string, string> = {};
    activeMembers.forEach((m) => {
      next[m.userId] = '1';
    });
    setShares(next);
  };

  const handleResetAdjustments = () => setAdjustments({});

  const handlePresetEqualAll = () => {
    setSplitType('EQUAL');
    setSelectedMemberIds(allMembers.map((m) => m.userId));
  };

  const handlePresetYouPaidTheyOwe = () => {
    if (currentUserId) setPaidById(currentUserId);
    const others = allMembers
      .map((m) => m.userId)
      .filter((uid) => uid !== currentUserId);
    if (others.length > 0) {
      setSelectedMemberIds(others);
      setSplitType('EQUAL');
    }
  };

  const handlePresetTheyPaidYouOwe = () => {
    const others = allMembers
      .map((m) => m.userId)
      .filter((uid) => uid !== currentUserId);
    if (others.length > 0) {
      setPaidById(others[0]);
      if (currentUserId) setSelectedMemberIds([currentUserId]);
      setSplitType('EQUAL');
    }
  };

  const handleApplyItemized = (data: {
    description: string;
    totalAmount: number;
    shares: Record<string, number>;
  }) => {
    setDescription(data.description);
    setAmount(String(data.totalAmount));
    setCategory('FOOD');
    setSplitType('EXACT');
    const exactMap: Record<string, string> = {};
    Object.entries(data.shares).forEach(([uid, val]) => {
      exactMap[uid] = val.toFixed(2);
    });
    setExactAmounts(exactMap);
    const validSet = new Set(allMembers.map((m) => m.userId));
    const appliedIds = Object.keys(data.shares).filter((id) => validSet.has(id));
    if (appliedIds.length > 0) {
      setSelectedMemberIds(appliedIds);
    }
    isFormDirtyRef.current = true;
    showToast('Applied itemized split to expense', 'success');
  };

  const handleSwitchToItemized = () => {
    try {
      sessionStorage.setItem(
        'owino_draft_expense',
        JSON.stringify({ description, amount, category, groupId }),
      );
    } catch {}
    router.push(
      groupId ? `${routes.splitBill}?groupId=${groupId}` : routes.splitBill,
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setHasAttemptedSubmit(true);
    if (submitting) return;
    if (!description.trim()) {
      setErrorMsg('Please enter an expense description.');
      return;
    }
    if (description.trim().length > 150) {
      setErrorMsg('Expense description cannot exceed 150 characters.');
      return;
    }
    if (numericTotal <= 0) {
      setErrorMsg('Please enter a positive amount greater than ₹0.');
      return;
    }
    if (numericTotal > 10000000) {
      setErrorMsg('Expense amount cannot exceed ₹10,000,000.');
      return;
    }
    if (!splitMetrics.isValid) {
      setErrorMsg(
        splitMetrics.message || 'Please balance the split amounts before saving.',
      );
      return;
    }

    const actualPayer = paidById || currentUserId;
    let effectiveSplitType: SplitType = splitType;
    let splitsPayload: Array<Record<string, any>> = [];

    if (splitType === 'EQUAL') {
      splitsPayload = activeMembers.map((m) => ({ userId: m.userId }));
    } else if (splitType === 'EXACT') {
      for (const m of activeMembers) {
        const val = parseFloat(exactAmounts[m.userId] || '0');
        if (Number.isNaN(val) || val < 0) {
          setErrorMsg('Individual split amounts cannot be negative.');
          return;
        }
        if (val > 10000000) {
          setErrorMsg('Individual split amount cannot exceed ₹10,000,000.');
          return;
        }
      }
      splitsPayload = activeMembers.map((m) => ({
        userId: m.userId,
        amount: parseFloat(exactAmounts[m.userId] || '0'),
      }));
    } else if (splitType === 'PERCENTAGE') {
      for (const m of activeMembers) {
        const val = parseFloat(percentages[m.userId] || '0');
        if (Number.isNaN(val) || val < 0 || val > 100) {
          setErrorMsg('Split percentage must be between 0% and 100%.');
          return;
        }
      }
      splitsPayload = activeMembers.map((m) => ({
        userId: m.userId,
        percentage: parseFloat(percentages[m.userId] || '0'),
      }));
    } else if (splitType === 'SHARES') {
      for (const m of activeMembers) {
        const val = parseFloat(shares[m.userId] || '1');
        if (Number.isNaN(val) || val < 1 || val > 1000) {
          setErrorMsg('Share count must be between 1 and 1000.');
          return;
        }
      }
      splitsPayload = activeMembers.map((m) => ({
        userId: m.userId,
        shares: parseFloat(shares[m.userId] || '1'),
      }));
    } else if (splitType === 'ADJUSTMENT') {
      if (isEditMode) {
        // Backend PUT endpoint validates against EQUAL | EXACT | PERCENTAGE | SHARES
        effectiveSplitType = 'EXACT';
        splitsPayload = activeMembers.map((m, idx) => ({
          userId: m.userId,
          amount: computeMemberShare({
            uid: m.userId,
            index: idx,
            splitType: 'ADJUSTMENT',
            numericTotal,
            activeMembers,
            exactAmounts,
            percentages,
            shares,
            adjustments,
          }),
        }));
      } else {
        splitsPayload = activeMembers.map((m) => ({
          userId: m.userId,
          adjustment: parseFloat(adjustments[m.userId] || '0'),
        }));
      }
    }

    if (splitsPayload.length === 0 && currentUserId) {
      splitsPayload = [{ userId: currentUserId }];
    }

    const payload = {
      description: description.trim(),
      amount: numericTotal,
      currency,
      category,
      splitType: effectiveSplitType,
      paidById: actualPayer,
      groupId: groupId || null,
      notes: notes.trim() || null,
      date: date ? new Date(date).toISOString() : new Date().toISOString(),
      splits: splitsPayload,
      isShared: Boolean(groupId || splitsPayload.length > 1),
    };

    try {
      setSubmitting(true);
      setErrorMsg('');

      if (isEditMode) {
        await expenseApi.update(editId, payload);
        isFormDirtyRef.current = false;
        clearScopedDraft(activeDraftKey);
        showToast('Expense updated', 'success');
      } else {
        const createdRes = await expenseApi.create(payload, {
          headers: { 'Idempotency-Key': idempotencyKeyRef.current },
        });
        const created = createdRes.data?.data;
        if (created?.id) {
          queryClient.setQueryData<any[]>(
            ['dashboard', 'recent-expenses', userKey],
            (old = []) => [created, ...old.filter((item) => item.id !== created.id).slice(0, 5)],
          );
          if (groupId) {
            queryClient.setQueryData<any>(['group', groupId], (old: any) => {
              if (!old) return old;
              return {
                ...old,
                expenses: [created, ...(old.expenses || [])],
                totalExpensesCount: (old.totalExpensesCount || 0) + 1,
              };
            });
          }
        }
        idempotencyKeyRef.current = createIdempotencyKey();
        isFormDirtyRef.current = false;
        clearScopedDraft(activeDraftKey);
        showToast('Expense saved', 'success');
      }

      triggerDataRefresh({ type: 'expense' });
      void invalidateAppQueries();

      if (groupId) {
        router.push(routes.groupDetail(groupId));
      } else {
        router.push(routes.expenses);
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.error ||
        `Failed to ${isEditMode ? 'update' : 'create'} expense. Please try again.`;
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // Compute user's net financial standing on this bill
  const isCurrentPayer = Boolean(paidById && paidById === currentUserId);
  const myIndex = activeMembers.findIndex((m) => m.userId === currentUserId);
  const myShareAmt =
    myIndex >= 0
      ? computeMemberShare({
          uid: currentUserId,
          index: myIndex,
          splitType,
          numericTotal,
          activeMembers,
          exactAmounts,
          percentages,
          shares,
          adjustments,
        })
      : 0;
  const myNetStanding = isCurrentPayer
    ? numericTotal - myShareAmt
    : myIndex >= 0
      ? -myShareAmt
      : 0;

  const payerMember = allMembers.find((m) => m.userId === paidById);
  const payerDisplayName =
    paidById === currentUserId
      ? 'You'
      : cleanEditorName(payerMember?.user?.name, 'Selected Payer');

  const backHref = groupId ? routes.groupDetail(groupId) : routes.expenses;

  const handleReceiptApplied = async (
    receipt: ScannedReceiptData,
    assignment?: ScannedReceiptAssignment,
  ) => {
    isFormDirtyRef.current = true;
    setAmount(String(receipt.grandTotal));
    if (receipt.merchantName) setDescription(receipt.merchantName);
    if (receipt.category) setCategory(receipt.category);
    if (receipt.date) setDate(receipt.date);
    const metaParts: string[] = ['Scanned & math-verified receipt'];
    if (receipt.subtotal !== null) metaParts.push(`Subtotal: ${receipt.subtotal.toFixed(2)}`);
    if ((receipt.taxTotal ?? 0) > 0) metaParts.push(`Tax: ${(receipt.taxTotal ?? 0).toFixed(2)}`);
    if ((receipt.tipOrServiceCharge ?? 0) > 0) metaParts.push(`Tip/Svc: ${(receipt.tipOrServiceCharge ?? 0).toFixed(2)}`);
    if ((receipt.discount ?? 0) > 0) metaParts.push(`Discount: -${(receipt.discount ?? 0).toFixed(2)}`);
    setNotes(metaParts.join(' · ').slice(0, 500));

    if (assignment) {
      if (assignment.scope === 'GROUP' && assignment.groupId) {
        setGroupId(assignment.groupId);
        await applyGroupScope(
          assignment.groupId,
          assignment.participantIds,
          assignment.paidById || undefined,
        );
      } else if (assignment.scope === 'FRIEND') {
        setGroupId('');
        applyPersonalScope(
          friends,
          assignment.participantIds,
          assignment.paidById || undefined,
        );
      } else {
        setGroupId('');
        applyPersonalScope(friends);
      }

      if (assignment.splitType === 'EXACT' && assignment.exactSplits?.length) {
        setSplitType('EXACT');
        const exactMap: Record<string, string> = {};
        for (const s of assignment.exactSplits) {
          exactMap[s.userId] = s.amount.toFixed(2);
        }
        setExactAmounts(exactMap);
      } else {
        setSplitType('EQUAL');
      }
    }

    setErrorMsg('');
    showToast('Verified receipt values applied — review and save.', 'success');
  };

  if (targetExpenseId && sourceExpenseQuery.isError) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <PageHeader
            title={isEditMode ? 'Edit Expense' : 'Clone Expense'}
            backHref={backHref}
            backLabel="Back"
          />
          <ErrorState
            title="Could not load expense"
            message="The expense could not be retrieved or you do not have permission to access it."
            onRetry={() => void sourceExpenseQuery.refetch()}
            retrying={sourceExpenseQuery.isFetching}
          />
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      {isWaitingForEditTarget ? (
        <OwinoInteractiveLoader
          variant="inline"
          statusText="Loading expense details..."
        />
      ) : (
        <div className="space-y-4 sm:space-y-5">
          <PageHeader
            title={isEditMode ? 'Edit Expense' : 'Add Expense'}
            subtitle={
              isEditMode
                ? 'Update details, adjust split shares, or add members'
                : 'Split bills precisely across groups, friends, or personal logs'
            }
            backHref={backHref}
            backLabel={groupId ? 'Back to group' : 'All expenses'}
            actions={
              !isEditMode ? (
                <HeaderActionButton
                  icon={ScanLine}
                  label="Scan Receipt"
                  variant="secondary"
                  hideLabelOnMobile
                  onClick={() => setScanSheetOpen(true)}
                />
              ) : undefined
            }
            badge={
              draftRestored ? (
                <Badge variant="emerald" className="gap-1.5">
                  <span>Draft restored</span>
                  <button
                    type="button"
                    onClick={handleClearForm}
                    aria-label="Discard restored draft"
                    className="hover:text-white cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </Badge>
              ) : undefined
            }
          />

          {/* Draft Recovery Prompt */}
          {availableDraft && !draftRestored ? (
            <Card className="p-3.5 sm:p-4 border-[#10B981]/30 bg-[#10B981]/[0.06] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Sparkles className="h-4 w-4 text-[#34D399] shrink-0" />
                <p className="text-xs sm:text-sm text-[#F3F4F6] truncate">
                  Unsaved draft:{' '}
                  <strong>&ldquo;{availableDraft.description || 'Expense'}&rdquo;</strong>
                  {availableDraft.amount ? ` · ₹${availableDraft.amount}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  variant="primary"
                  size="xs"
                  onClick={() => void handleRestoreDraft()}
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Restore</span>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={handleDiscardDraft}
                >
                  Discard
                </Button>
              </div>
            </Card>
          ) : null}

          {/* Clone Mode Info Banner */}
          {isCloneMode ? (
            <Card className="p-3.5 border-[#818CF8]/30 bg-[#818CF8]/[0.08] flex items-center gap-2.5">
              <Copy className="h-4 w-4 text-[#818CF8] shrink-0" />
              <p className="text-xs sm:text-sm text-[#F3F4F6]">
                Cloned expense — participants and splits are prefilled with today&apos;s date.
              </p>
            </Card>
          ) : null}

          {/* Validation / API Error Banner */}
          {errorMsg ? (
            <div
              role="alert"
              className="rounded-xl bg-[#110D0F] border border-[#FB7185]/35 px-4 py-3 text-xs sm:text-sm font-medium text-[#FB7185]"
            >
              {errorMsg}
            </div>
          ) : null}

          {/* 2-Column Responsive Composer */}
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 xl:col-span-8 space-y-4">
                <ExpenseDetailsCard
                  description={description}
                  onDescriptionChange={setDescription}
                  amount={amount}
                  onAmountChange={setAmount}
                  category={category}
                  onCategoryChange={setCategory}
                  date={date}
                  onDateChange={setDate}
                  currencySymbol={currencySymbol}
                  onSwitchToItemized={handleSwitchToItemized}
                />

                <ExpenseParticipantsCard
                  groups={groups}
                  groupId={groupId}
                  onGroupChange={(gid) => void handleGroupChange(gid)}
                  lockGroup={Boolean(preselectedGroupId || isEditMode)}
                  lockGroupReason={
                    preselectedGroupId ? 'Locked to group' : isEditMode ? 'Locked on edit' : undefined
                  }
                  paidById={paidById}
                  onPaidByChange={setPaidById}
                  lockPaidBy={isEditMode}
                  allMembers={allMembers}
                  activeMembers={activeMembers}
                  selectedMemberIds={selectedMemberIds}
                  currentUserId={currentUserId}
                  hasAttemptedSubmit={hasAttemptedSubmit}
                  onOpenParticipantPicker={() => setParticipantPickerOpen(true)}
                />

                <ExpenseSplitMethodCard
                  splitType={splitType}
                  onSplitTypeChange={setSplitType}
                  numericTotal={numericTotal}
                  currencySymbol={currencySymbol}
                  allMembersCount={allMembers.length}
                  activeMembers={activeMembers}
                  selectedMemberIds={selectedMemberIds}
                  paidById={paidById}
                  currentUserId={currentUserId}
                  exactAmounts={exactAmounts}
                  onExactAmountChange={(uid, val) =>
                    setExactAmounts((prev) => ({ ...prev, [uid]: val }))
                  }
                  percentages={percentages}
                  onPercentageChange={(uid, val) =>
                    setPercentages((prev) => ({ ...prev, [uid]: val }))
                  }
                  shares={shares}
                  onSharesChange={(uid, val) =>
                    setShares((prev) => ({ ...prev, [uid]: val }))
                  }
                  adjustments={adjustments}
                  onAdjustmentChange={(uid, val) =>
                    setAdjustments((prev) => ({ ...prev, [uid]: val }))
                  }
                  splitMetrics={splitMetrics}
                  onPresetEqualAll={handlePresetEqualAll}
                  onPresetYouPaidTheyOwe={handlePresetYouPaidTheyOwe}
                  onPresetTheyPaidYouOwe={handlePresetTheyPaidYouOwe}
                  onAutoDistributeExact={handleAutoDistributeExact}
                  onAutoDistributePercentages={handleAutoDistributePercentages}
                  onResetShares={handleResetShares}
                  onResetAdjustments={handleResetAdjustments}
                  onOpenItemizedModal={() => setItemizedModalOpen(true)}
                  notes={notes}
                  onNotesChange={setNotes}
                />
              </div>

              <div className="lg:col-span-5 xl:col-span-4">
                <ExpenseSummaryRail
                  numericTotal={numericTotal}
                  currencySymbol={currencySymbol}
                  category={category}
                  payerDisplayName={payerDisplayName}
                  myNetStanding={myNetStanding}
                  splitType={splitType}
                  splitMetrics={splitMetrics}
                  activeMembers={activeMembers}
                  currentUserId={currentUserId}
                  exactAmounts={exactAmounts}
                  percentages={percentages}
                  shares={shares}
                  adjustments={adjustments}
                  submitting={submitting}
                  canSubmit={
                    Boolean(description.trim()) &&
                    numericTotal > 0 &&
                    activeMembers.length > 0 &&
                    Boolean(paidById || currentUserId) &&
                    splitMetrics.isValid
                  }
                  disabledReason={
                    activeMembers.length === 0
                      ? 'Select at least 1 participant'
                      : numericTotal <= 0
                        ? 'Enter an amount'
                        : !description.trim()
                          ? 'Add a description'
                          : !(paidById || currentUserId)
                            ? 'Choose who paid'
                            : !splitMetrics.isValid
                              ? splitMetrics.message
                              : undefined
                  }
                  isEditMode={isEditMode}
                  onClearForm={handleClearForm}
                  onCancel={() => router.push(backHref)}
                />
              </div>
            </div>
          </form>
        </div>
      )}

      <ItemizedBillSplitModal
        open={itemizedModalOpen}
        onClose={() => setItemizedModalOpen(false)}
        members={allMembers.map((m) => ({
          id: m.userId,
          name:
            m.userId === currentUserId
              ? 'You'
              : cleanEditorName(m.user?.name, 'Friend'),
          avatarUrl: m.user?.avatarUrl || undefined,
        }))}
        groupId={groupId || undefined}
        currentUserId={currentUserId}
        onApplySplit={handleApplyItemized}
      />

      <ParticipantPickerSheet
        open={participantPickerOpen}
        onClose={() => setParticipantPickerOpen(false)}
        members={allMembers}
        selectedMemberIds={selectedMemberIds}
        currentUserId={currentUserId}
        onToggleMember={toggleMemberSelection}
        onSelectAll={() => setSelectedMemberIds(allMembers.map((m) => m.userId))}
        onResetToSelf={() =>
          setSelectedMemberIds(currentUserId ? [currentUserId] : [])
        }
      />

      <ReceiptScanSheet
        open={scanSheetOpen}
        onClose={() => setScanSheetOpen(false)}
        groups={groups}
        initialGroupId={groupId || null}
        onApply={(receipt, assignment) => void handleReceiptApplied(receipt, assignment)}
      />
    </AppLayout>
  );
}

export default function NewExpensePage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <OwinoInteractiveLoader
            variant="inline"
            statusText="Opening expense composer..."
          />
        </AppLayout>
      }
    >
      <NewExpenseContent />
    </Suspense>
  );
}
