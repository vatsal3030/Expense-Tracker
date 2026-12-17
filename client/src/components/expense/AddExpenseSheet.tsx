'use client';

import React, { useEffect, useRef, useState } from 'react';
import Sheet from '@/components/ui/Sheet';
import CategoryIcon from '@/components/common/CategoryIcon';
import { haptic } from '@/components/feedback/haptic';
import { showToast } from '@/components/feedback/Toast';
import { Button } from '@/components/ui/button';
import { groupApi, expenseApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { useQueryClient } from '@tanstack/react-query';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { useAuth } from '@/providers/AuthProvider';
import { formatINR, sortGroups, cn } from '@/lib/utils';
import { Users, User, ChevronDown, Check, Delete, ScanLine } from 'lucide-react';
import ReceiptScanSheet, {
  type ScannedReceiptAssignment,
  type ScannedReceiptData,
} from './ReceiptScanSheet';

export interface AddExpenseSheetProps {
  open: boolean;
  onClose: () => void;
  initialGroupId?: string;
}

interface GroupOption {
  id: string;
  name: string;
  isDefault?: boolean;
  type?: string;
}

const CATEGORIES = [
  'FOOD',
  'TRANSPORT',
  'GROCERIES',
  'ENTERTAINMENT',
  'SHOPPING',
  'UTILITIES',
  'RENT',
  'HEALTH',
  'TRAVEL',
  'GIFTS',
  'GENERAL',
] as const;

export default function AddExpenseSheet({
  open,
  onClose,
  initialGroupId,
}: AddExpenseSheetProps) {
  const { user, profile } = useAuth();
  const queryClient = useQueryClient();
  const [scope, setScope] = useState<'PERSONAL' | 'GROUP'>(
    initialGroupId ? 'GROUP' : 'GROUP',
  );
  const [amountStr, setAmountStr] = useState('0');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>('FOOD');
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState(initialGroupId || '');
  const [showKeypad, setShowKeypad] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [groupSheetOpen, setGroupSheetOpen] = useState(false);
  const [scanSheetOpen, setScanSheetOpen] = useState(false);
  const [scannedPaidById, setScannedPaidById] = useState<string | null>(null);
  const [scannedParticipantIds, setScannedParticipantIds] = useState<string[] | null>(null);

  const idempotencyKeyRef = useRef<string>('');
  const wasOpenRef = useRef(false);

  // Initialize form state ONLY on false -> true open transition so nested pickers
  // or parent re-renders never wipe entered amount, description, category, or group.
  useEffect(() => {
    if (!open) {
      wasOpenRef.current = false;
      setGroupSheetOpen(false);
      setScanSheetOpen(false);
      return;
    }

    if (!wasOpenRef.current) {
      wasOpenRef.current = true;
      idempotencyKeyRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `exp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      setScope('GROUP');
      setAmountStr('0');
      setTitle('');
      setCategory('FOOD');
      setErrorMsg('');
      setShowKeypad(true);
      setSelectedGroupId(initialGroupId || '');
      setScannedPaidById(null);
      setScannedParticipantIds(null);
    }

    let cancelled = false;
    groupApi
      .list()
      .then((res) => {
        if (cancelled) return;
        const list = sortGroups(
          Array.isArray(res.data?.data) ? (res.data.data as GroupOption[]) : [],
        );
        setGroups(list);
        setSelectedGroupId((current) => {
          if (current) return current;
          if (initialGroupId) return initialGroupId;
          if (list.length === 0) return '';
          const firstShared = list.find(
            (g) =>
              !g.isDefault &&
              g.type !== 'PERSONAL' &&
              g.name.toLowerCase() !== 'personal',
          );
          return (firstShared ?? list[0]).id;
        });
      })
      .catch(() => {
        // Non-blocking: user can still log personal expense
      });

    return () => {
      cancelled = true;
    };
  }, [open, initialGroupId]);

  const handleKeypadPress = (val: string) => {
    haptic('tick');
    setErrorMsg('');
    if (val === 'DEL') {
      setAmountStr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (val === '.') {
      setAmountStr((prev) => (prev.includes('.') ? prev : `${prev}.`));
      return;
    }
    setAmountStr((prev) => {
      if (prev === '0') return val;
      if (prev.includes('.') && prev.split('.')[1].length >= 2) return prev;
      if (prev.length >= 9) return prev;
      return `${prev}${val}`;
    });
  };

  const handleSave = async () => {
    const numAmount = Number.parseFloat(amountStr);
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setErrorMsg('Enter a valid amount greater than ₹0.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Add a short description so everyone recognizes it.');
      return;
    }
    if (scope === 'GROUP' && !selectedGroupId) {
      setErrorMsg('Select a group or switch to Personal.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    const trimmedTitle = title.trim();
    const optimisticId = `opt-${idempotencyKeyRef.current || 'pending'}`;
    const optimisticExpense = {
      id: optimisticId,
      description: trimmedTitle,
      amount: numAmount,
      currency: profile?.defaultCurrency || 'INR',
      category,
      date: new Date().toISOString(),
      splitType: 'EQUAL',
      groupId: scope === 'GROUP' ? selectedGroupId : null,
      paidById: profile?.id || user?.id,
      paidBy: { id: profile?.id || user?.id, name: profile?.name || 'You', avatarUrl: profile?.avatarUrl || null },
      shares: [],
      group: selectedGroup ? { id: selectedGroup.id, name: selectedGroup.name } : null,
      optimistic: true,
    };

    // Optimistic insertion across matching expenses & overview caches for instant 0ms UI feedback
    const prevExpenses = queryClient.getQueriesData({ queryKey: ['expenses'] });
    queryClient.setQueriesData({ queryKey: ['expenses'] }, (old: any) => {
      if (!old) return old;
      if (Array.isArray(old)) return [optimisticExpense, ...old];
      if (Array.isArray(old.data)) return { ...old, data: [optimisticExpense, ...old.data] };
      if (Array.isArray(old.items)) return { ...old, items: [optimisticExpense, ...old.items] };
      return old;
    });

    try {
      const effectivePaidById = scannedPaidById || profile?.id || user?.id;
      const payload: Record<string, unknown> = {
        description: trimmedTitle,
        amount: numAmount,
        category,
        date: new Date().toISOString(),
        splitType: 'EQUAL',
        ...(effectivePaidById ? { paidById: effectivePaidById } : {}),
      };

      if (scope === 'GROUP' && selectedGroupId) {
        payload.groupId = selectedGroupId;
        if (scannedParticipantIds && scannedParticipantIds.length > 0) {
          payload.splits = scannedParticipantIds.map((uid) => ({ userId: uid }));
        }
      }

      await expenseApi.create(payload, {
        headers: {
          'idempotency-key': idempotencyKeyRef.current,
        },
      });

      triggerDataRefresh({ type: 'expense' });
      void invalidateAppQueries();
      showToast(
        `Added ${formatINR(numAmount)} • ${trimmedTitle}`,
        'success',
      );
      onClose();
    } catch (err: unknown) {
      // Roll back optimistic entries cleanly on API error
      for (const [key, snapshot] of prevExpenses) {
        queryClient.setQueryData(key, snapshot);
      }
      const apiMsg =
        (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data
          ?.error ||
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || 'Unable to save expense. Please try again.';
      setErrorMsg(apiMsg);
      showToast(apiMsg, 'error');
    } finally {
      setSaving(false);
    }
  };

  const selectedGroup = groups.find((g) => g.id === selectedGroupId);

  const handleReceiptApplied = (
    receipt: ScannedReceiptData,
    assignment?: ScannedReceiptAssignment,
  ) => {
    setAmountStr(String(receipt.grandTotal));
    if (receipt.merchantName) setTitle(receipt.merchantName);
    if (CATEGORIES.includes(receipt.category as (typeof CATEGORIES)[number])) {
      setCategory(receipt.category);
    }
    if (assignment) {
      setScope(assignment.scope);
      if (assignment.scope === 'GROUP' && assignment.groupId) {
        setSelectedGroupId(assignment.groupId);
        setScannedPaidById(assignment.paidById || null);
        setScannedParticipantIds(
          assignment.participantIds.length > 0 ? assignment.participantIds : null,
        );
      } else {
        setScannedPaidById(null);
        setScannedParticipantIds(null);
      }
    }
    setErrorMsg('');
    setShowKeypad(false);
    showToast(`Filled ${formatINR(receipt.grandTotal)} from verified receipt`, 'success');
  };

  const handleReceiptSaveNow = async (
    receipt: ScannedReceiptData,
    assignment: ScannedReceiptAssignment,
  ) => {
    const trimmedTitle = (receipt.merchantName || 'Scanned Receipt').trim();
    const effectivePaidById = assignment.paidById || profile?.id || user?.id;
    const isGroup = assignment.scope === 'GROUP' && Boolean(assignment.groupId);
    const parsedReceiptDate = receipt.date ? new Date(receipt.date) : null;
    const safeDateIso =
      parsedReceiptDate && !Number.isNaN(parsedReceiptDate.getTime())
        ? parsedReceiptDate.toISOString()
        : new Date().toISOString();
    const payload: Record<string, unknown> = {
      description: trimmedTitle,
      amount: receipt.grandTotal,
      currency: receipt.currency || profile?.defaultCurrency || 'INR',
      category: CATEGORIES.includes(receipt.category as (typeof CATEGORIES)[number])
        ? receipt.category
        : 'GENERAL',
      date: safeDateIso,
      splitType: 'EQUAL',
      ...(effectivePaidById ? { paidById: effectivePaidById } : {}),
      ...(isGroup ? { groupId: assignment.groupId } : {}),
      ...(assignment.participantIds.length > 0
        ? { splits: assignment.participantIds.map((uid) => ({ userId: uid })) }
        : {}),
      isShared: isGroup || assignment.participantIds.length > 1,
    };

    try {
      await expenseApi.create(payload, {
        headers: {
          'idempotency-key': idempotencyKeyRef.current || `scan-${Date.now()}`,
        },
      });
      triggerDataRefresh({ type: 'expense' });
      void invalidateAppQueries();
      showToast(
        `Saved ${formatINR(receipt.grandTotal)} • ${trimmedTitle}${
          assignment.groupName ? ` (${assignment.groupName})` : ''
        }`,
        'success',
      );
      onClose();
    } catch (err: unknown) {
      const apiMsg =
        (err as { response?: { data?: { error?: string; message?: string } } })?.response?.data
          ?.error ||
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ||
        'Unable to save scanned receipt. Please try again.';
      showToast(apiMsg, 'error');
      throw err;
    }
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        dragHandle={true}
        snapPoint="auto"
        maxWidth={480}
      >
        <div className="flex flex-col gap-3.5 pb-2 select-none">
          {/* Header & Scope Pill */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-base font-semibold tracking-[-0.01em] text-[#F5F5F7]">
                Add Expense
              </span>
              <button
                type="button"
                onClick={() => {
                  haptic('tick');
                  setScanSheetOpen(true);
                }}
                aria-label="Scan receipt"
                title="Scan receipt"
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-[var(--accent-soft)] border border-[var(--brand-primary)]/35 px-2 text-[11px] font-semibold text-[var(--brand-primary)] hover:brightness-110 transition-all cursor-pointer"
              >
                <ScanLine className="h-3.5 w-3.5" />
                <span>Scan</span>
              </button>
            </div>
            <div className="inline-flex items-center p-1 rounded-full bg-[#141418] border border-white/[0.10] text-xs">
              <button
                type="button"
                onClick={() => {
                  haptic('tick');
                  setScope('PERSONAL');
                }}
                className={cn(
                  'inline-flex items-center gap-1 px-3 py-1 rounded-full transition-colors cursor-pointer',
                  scope === 'PERSONAL'
                    ? 'bg-[#10B981] text-[#04110B] font-semibold'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7]',
                )}
              >
                <User className="h-3 w-3" />
                <span>Personal</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  haptic('tick');
                  setScope('GROUP');
                }}
                className={cn(
                  'inline-flex items-center gap-1 px-3 py-1 rounded-full transition-colors cursor-pointer',
                  scope === 'GROUP'
                    ? 'bg-[#10B981] text-[#04110B] font-semibold'
                    : 'text-[#A1A1AA] hover:text-[#F5F5F7]',
                )}
              >
                <Users className="h-3 w-3" />
                <span>Group</span>
              </button>
            </div>
          </div>

          {/* Amount Display */}
          <button
            type="button"
            onClick={() => setShowKeypad(true)}
            className="flex items-baseline justify-center py-2.5 rounded-xl bg-[#141418] border border-white/[0.08] cursor-pointer hover:border-white/[0.14] transition-colors"
          >
            <span className="text-xl font-semibold text-[#34D399] mr-1">₹</span>
            <span className="text-4xl font-bold font-mono tracking-tight text-[#F5F5F7] tabular-nums">
              {amountStr}
            </span>
          </button>

          {/* Description Input */}
          <input
            type="text"
            placeholder="What was this for? (e.g. Dinner, Metro)"
            value={title}
            onFocus={() => setShowKeypad(false)}
            onChange={(e) => {
              setTitle(e.target.value);
              setErrorMsg('');
            }}
            className="h-11 w-full px-3.5 rounded-lg bg-[#141418] border border-white/[0.10] text-base sm:text-sm text-[#F5F5F7] placeholder:text-[#71717A] focus:outline-none focus:border-[#10B981]/60 focus:ring-2 focus:ring-[#10B981]/20"
          />

          {/* Category Snap Chips */}
          <div className="flex gap-1.5 overflow-x-auto py-0.5 no-scrollbar">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setCategory(cat);
                    haptic('tick');
                  }}
                  className={cn(
                    'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-colors cursor-pointer border',
                    active
                      ? 'bg-[#10B981]/16 border-[#10B981]/45 text-[#34D399] font-semibold'
                      : 'bg-[#141418] border-white/[0.08] text-[#A1A1AA] hover:text-[#F5F5F7]',
                  )}
                >
                  <CategoryIcon category={cat} size={13} />
                  <span>{cat.charAt(0) + cat.slice(1).toLowerCase()}</span>
                </button>
              );
            })}
          </div>

          {/* Group Selector Chip */}
          {scope === 'GROUP' ? (
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setGroupSheetOpen(true)}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.10] text-xs font-medium text-[#F5F5F7] transition-colors cursor-pointer"
              >
                <Users className="h-3.5 w-3.5 text-[#34D399]" />
                <span>{selectedGroup?.name || 'Select group'}</span>
                <ChevronDown className="h-3.5 w-3.5 text-[#71717A]" />
              </button>

              {user ? (
                <span className="text-[11px] text-[#71717A]">
                  Split equally
                </span>
              ) : null}
            </div>
          ) : null}

          {errorMsg ? (
            <p className="text-xs font-medium text-[#FB7185]" role="alert">
              {errorMsg}
            </p>
          ) : null}

          {/* Numeric Keypad */}
          {showKeypad ? (
            <div className="grid grid-cols-3 gap-2 pt-0.5">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', 'DEL'].map(
                (key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleKeypadPress(key)}
                    aria-label={key === 'DEL' ? 'Delete digit' : `Digit ${key}`}
                    className="h-11 rounded-xl bg-[#141418] hover:bg-[#1B1B21] active:scale-[0.97] border border-white/[0.08] text-base font-semibold font-mono text-[#F5F5F7] flex items-center justify-center transition-all cursor-pointer tabular-nums"
                  >
                    {key === 'DEL' ? <Delete className="h-4 w-4 text-[#A1A1AA]" /> : key}
                  </button>
                ),
              )}
            </div>
          ) : null}

          <div className="pt-1 space-y-1.5">
            {(() => {
              const numAmount = Number.parseFloat(amountStr);
              const isValid =
                Number.isFinite(numAmount) &&
                numAmount > 0 &&
                Boolean(title.trim()) &&
                (scope !== 'GROUP' || Boolean(selectedGroupId));
              const reason =
                !Number.isFinite(numAmount) || numAmount <= 0
                  ? 'Enter an amount'
                  : !title.trim()
                    ? 'Add a description'
                    : scope === 'GROUP' && !selectedGroupId
                      ? 'Select a group or switch to Personal'
                      : '';
              return (
                <>
                  <Button
                    variant="primary"
                    size="lg"
                    loading={saving}
                    disabled={!isValid || saving}
                    onClick={handleSave}
                    className={cn(
                      'w-full rounded-full font-semibold transition-all',
                      isValid && !saving
                        ? 'bg-[#2FD39A] text-[#04130D] hover:bg-[#4BE0AC] opacity-100 shadow-[0_0_20px_-6px_rgba(47,211,154,0.6)]'
                        : 'opacity-50 cursor-not-allowed',
                    )}
                  >
                    Save Expense
                  </Button>
                  {!isValid && reason ? (
                    <p className="text-center text-xs text-[#8A978F]">{reason}</p>
                  ) : null}
                </>
              );
            })()}
          </div>
        </div>
      </Sheet>

      {/* Select Group Sub-Sheet */}
      <Sheet
        open={groupSheetOpen}
        onClose={() => setGroupSheetOpen(false)}
        title="Choose Group"
        dragHandle={true}
        snapPoint="auto"
        maxWidth={440}
      >
        <div className="flex flex-col gap-2 max-h-[58vh] overflow-y-auto pb-2">
          {groups.length === 0 ? (
            <div className="py-6 text-center text-xs text-[#71717A]">
              No groups found yet. Switch to Personal or create a group first.
            </div>
          ) : (
            groups.map((g) => {
              const isSelected = g.id === selectedGroupId;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (g.id !== selectedGroupId) {
                      setScannedPaidById(null);
                      setScannedParticipantIds(null);
                    }
                    setSelectedGroupId(g.id);
                    setGroupSheetOpen(false);
                    haptic('light');
                  }}
                  className={cn(
                    'p-3 rounded-xl border flex items-center justify-between transition-colors cursor-pointer text-left',
                    isSelected
                      ? 'bg-[#10B981]/14 border-[#10B981]/40 text-[#F5F5F7]'
                      : 'bg-[#141418] border-white/[0.08] text-[#A1A1AA] hover:text-[#F5F5F7]',
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Users
                      className={cn(
                        'h-4 w-4 shrink-0',
                        isSelected ? 'text-[#34D399]' : 'text-[#71717A]',
                      )}
                    />
                    <span className="font-medium text-sm truncate">{g.name}</span>
                  </div>
                  {isSelected ? (
                    <Check className="h-4 w-4 text-[#34D399] shrink-0" />
                  ) : null}
                </button>
              );
            })
          )}
        </div>
      </Sheet>

      <ReceiptScanSheet
        open={scanSheetOpen}
        onClose={() => setScanSheetOpen(false)}
        groups={groups}
        initialGroupId={scope === 'GROUP' ? selectedGroupId : null}
        onApply={handleReceiptApplied}
        onSaveNow={handleReceiptSaveNow}
      />
    </>
  );
}
