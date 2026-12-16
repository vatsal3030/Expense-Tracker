'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Check,
  ChevronDown,
  Copy,
  Plus,
  Receipt,
  ScanLine,
  Share2,
  Trash2,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import AppLayout from '@/components/layout/AppLayout';
import { HeaderActionButton, PageHeader } from '@/components/ui/PageHeader';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PageHeaderSkeleton, Skeleton } from '@/components/ui/Skeletons';
import Sheet from '@/components/ui/Sheet';
import ReceiptScanSheet, { type ScannedReceiptData } from '@/components/expense/ReceiptScanSheet';
import {
  SplitBillMemberAssignSheet,
  type SplitBillMemberOption,
} from '@/components/expense/editor/SplitBillMemberAssignSheet';
import {
  cleanEditorName,
  getCurrencySymbol,
  type EditorGroup,
} from '@/components/expense/editor/expenseEditorTypes';
import { showToast } from '@/components/feedback/Toast';
import { useAuth } from '@/providers/AuthProvider';
import { invalidateAppQueries } from '@/providers/QueryProvider';
import { expenseApi, groupApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { routes } from '@/lib/routes';
import {
  buildDraftKey,
  clearScopedDraft,
  readScopedDraft,
  useDebouncedScopedDraft,
  useUnsavedChangesWarning,
} from '@/lib/useFormDraft';
import { cn, sortGroups } from '@/lib/utils';

export interface BillLineItem {
  id: string;
  name: string;
  amount: string;
  assignedMemberIds: string[];
}

const QUICK_ITEM_PRESETS = [
  { label: 'Pizza', amount: '450' },
  { label: 'Burgers & Fries', amount: '350' },
  { label: 'Drinks', amount: '280' },
  { label: 'Dessert', amount: '220' },
];

const MODE_OPTIONS = [
  { value: 'simple', label: 'Simple', icon: <Receipt className="h-3.5 w-3.5" /> },
  { value: 'itemized', label: 'Itemized', icon: <UtensilsCrossed className="h-3.5 w-3.5" /> },
] as const;

function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `splitbill_${crypto.randomUUID()}`;
  }
  return `splitbill_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function SplitBillSkeleton() {
  return (
    <div className="space-y-5">
      <PageHeaderSkeleton />
      <Skeleton className="h-10 w-44 rounded-full" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <Skeleton className="h-11 rounded-xl" />
              <Skeleton className="h-11 rounded-xl" />
            </div>
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </div>
        <div className="lg:col-span-4 rounded-xl bg-[#0D0D10] border border-white/[0.09] p-4 sm:p-5 space-y-3">
          <Skeleton className="h-5 w-32 rounded" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}

function SplitBillContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, profile } = useAuth();
  const userKey = profile?.id || user?.id || null;

  const [selectedGroupId, setSelectedGroupId] = useState<string>(
    () => searchParams.get('groupId') || '',
  );
  const [billTitle, setBillTitle] = useState('');
  const [taxPercent, setTaxPercent] = useState('0');
  const [tipPercent, setTipPercent] = useState('0');
  const [paidById, setPaidById] = useState<string>('');
  const [items, setItems] = useState<BillLineItem[]>([
    { id: '1', name: '', amount: '', assignedMemberIds: [] },
  ]);

  const [assignSheetItemId, setAssignSheetItemId] = useState<string | null>(null);
  const [scanSheetOpen, setScanSheetOpen] = useState(false);
  const [mobileSummaryOpen, setMobileSummaryOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const idempotencyKeyRef = useRef<string>(createIdempotencyKey());
  const draftConsumedRef = useRef(false);
  const splitDraftKey = useMemo(() => buildDraftKey('split_bill', userKey), [userKey]);
  const hasSplitBillDraftData =
    billTitle.trim().length > 0 ||
    items.some((it) => it.name.trim().length > 0 || (parseFloat(it.amount) || 0) > 0);

  // Restore saved itemized bill draft or handoff draft from /expenses/new -> Itemized
  useEffect(() => {
    if (draftConsumedRef.current || !userKey || typeof window === 'undefined') return;
    draftConsumedRef.current = true;
    try {
      const handoffRaw = sessionStorage.getItem('owino_draft_expense');
      if (handoffRaw) {
        const draft = JSON.parse(handoffRaw);
        if (draft?.description && !billTitle) setBillTitle(draft.description);
        if (draft?.groupId && !selectedGroupId) setSelectedGroupId(draft.groupId);
        sessionStorage.removeItem('owino_draft_expense');
        return;
      }
      const saved = readScopedDraft<{
        selectedGroupId?: string;
        billTitle?: string;
        taxPercent?: string;
        tipPercent?: string;
        paidById?: string;
        items?: BillLineItem[];
      }>(splitDraftKey, userKey);
      if (saved?.data) {
        if (saved.data.billTitle) setBillTitle(saved.data.billTitle);
        if (saved.data.taxPercent !== undefined) setTaxPercent(saved.data.taxPercent);
        if (saved.data.tipPercent !== undefined) setTipPercent(saved.data.tipPercent);
        if (saved.data.paidById) setPaidById(saved.data.paidById);
        if (Array.isArray(saved.data.items) && saved.data.items.length > 0) {
          setItems(saved.data.items);
        }
        if (saved.data.selectedGroupId && !selectedGroupId) {
          setSelectedGroupId(saved.data.selectedGroupId);
        }
      }
    } catch {}
  }, [billTitle, selectedGroupId, splitDraftKey, userKey]);

  useDebouncedScopedDraft({
    storageKey: splitDraftKey,
    userKey,
    data: { selectedGroupId, billTitle, taxPercent, tipPercent, paidById, items },
    enabled: Boolean(userKey) && hasSplitBillDraftData,
  });
  useUnsavedChangesWarning(hasSplitBillDraftData);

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

  const groups = useMemo(() => groupsQuery.data ?? [], [groupsQuery.data]);

  // Select default group once groups load
  useEffect(() => {
    if (groups.length === 0) return;
    const queryGroupId = searchParams.get('groupId');
    if (queryGroupId && groups.some((g) => g.id === queryGroupId)) {
      setSelectedGroupId(queryGroupId);
      return;
    }
    if (!selectedGroupId || !groups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId(groups[0].id);
    }
  }, [groups, searchParams, selectedGroupId]);

  const groupDetailQuery = useQuery({
    queryKey: ['group', selectedGroupId, userKey],
    enabled: Boolean(userKey && selectedGroupId),
    queryFn: async () => {
      const res = await groupApi.get(selectedGroupId);
      return res.data?.data;
    },
  });

  const selectedGroup = groupDetailQuery.data;
  const currency = selectedGroup?.currency || 'INR';
  const currSymbol = getCurrencySymbol(currency);

  const members: SplitBillMemberOption[] = useMemo(() => {
    if (!selectedGroup?.members) return [];
    const seen = new Set<string>();
    const out: SplitBillMemberOption[] = [];
    for (const m of selectedGroup.members) {
      const uid = m.userId || m.user?.id;
      if (!uid || seen.has(uid)) continue;
      seen.add(uid);
      out.push({
        id: uid,
        name: m.user?.name || m.user?.email?.split('@')[0] || 'Member',
        avatarUrl: m.user?.avatarUrl,
      });
    }
    return out;
  }, [selectedGroup]);

  const allMemberIds = useMemo(() => members.map((m) => m.id), [members]);

  // Sync payer & line item default member assignments when selected group members load
  useEffect(() => {
    if (members.length === 0) return;
    const validIds = new Set(allMemberIds);
    const myId = profile?.id || user?.id;

    setPaidById((prev) => {
      if (prev && validIds.has(prev)) return prev;
      if (myId && validIds.has(myId)) return myId;
      return allMemberIds[0] || '';
    });

    setItems((prev) =>
      prev.map((it) => {
        const kept = it.assignedMemberIds.filter((id) => validIds.has(id));
        return {
          ...it,
          assignedMemberIds: kept.length > 0 ? kept : [...allMemberIds],
        };
      }),
    );
  }, [members, allMemberIds, profile?.id, user?.id]);

  const nextItemSeqRef = useRef(100);

  const handleAddItem = (presetName = '', presetAmount = '') => {
    nextItemSeqRef.current += 1;
    const newItem: BillLineItem = {
      id: `item-${nextItemSeqRef.current}`,
      name: presetName || `Item ${items.length + 1}`,
      amount: presetAmount || '',
      assignedMemberIds: [...allMemberIds],
    };
    setItems((prev) => [...prev, newItem]);
  };

  const handleRemoveItem = (id: string) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((it) => it.id !== id));
  };

  const handleToggleMember = (itemId: string, memberId: string) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.id !== itemId) return it;
        const exists = it.assignedMemberIds.includes(memberId);
        const nextIds = exists
          ? it.assignedMemberIds.filter((id) => id !== memberId)
          : [...it.assignedMemberIds, memberId];
        return {
          ...it,
          assignedMemberIds: nextIds.length > 0 ? nextIds : [memberId],
        };
      }),
    );
  };

  const handleSelectAllFor = (itemId: string) => {
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, assignedMemberIds: [...allMemberIds] } : it,
      ),
    );
  };

  const handleClearToFirstFor = (itemId: string) => {
    const firstId = allMemberIds[0] || '';
    if (!firstId) return;
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId ? { ...it, assignedMemberIds: [firstId] } : it,
      ),
    );
  };

  const calculations = useMemo(() => {
    let subtotal = 0;
    const memberSubtotals: Record<string, number> = {};
    members.forEach((m) => {
      memberSubtotals[m.id] = 0;
    });

    items.forEach((it) => {
      const amt = parseFloat(it.amount) || 0;
      subtotal += amt;
      const count = it.assignedMemberIds.length || 1;
      const share = amt / count;
      it.assignedMemberIds.forEach((uid) => {
        if (memberSubtotals[uid] !== undefined) {
          memberSubtotals[uid] += share;
        }
      });
    });

    const taxRate = (parseFloat(taxPercent) || 0) / 100;
    const tipRate = (parseFloat(tipPercent) || 0) / 100;
    const taxAmount = Math.round(subtotal * taxRate * 100) / 100;
    const tipAmount = Math.round(subtotal * tipRate * 100) / 100;
    const grandTotal =
      Math.round((subtotal + taxAmount + tipAmount) * 100) / 100;

    const memberFinalTotals: Record<string, number> = {};
    let runningSum = 0;

    members.forEach((m, idx) => {
      const mSub = memberSubtotals[m.id] || 0;
      const ratio = subtotal > 0 ? mSub / subtotal : 1 / (members.length || 1);
      const mTax = taxAmount * ratio;
      const mTip = tipAmount * ratio;
      let finalAmt = Math.round((mSub + mTax + mTip) * 100) / 100;

      if (idx === members.length - 1) {
        finalAmt = Math.round((grandTotal - runningSum) * 100) / 100;
      } else {
        runningSum += finalAmt;
      }
      memberFinalTotals[m.id] = Math.max(0, finalAmt);
    });

    return {
      subtotal: Math.round(subtotal * 100) / 100,
      taxAmount,
      tipAmount,
      grandTotal,
      memberSubtotals,
      memberFinalTotals,
    };
  }, [items, members, taxPercent, tipPercent]);

  const handleCopySummary = () => {
    const title = billTitle.trim() || 'Itemized Bill';
    let summary = `*${title}* (${currSymbol}${calculations.grandTotal.toFixed(2)})\n`;
    summary += `------------------------\n`;
    items.forEach((it, idx) => {
      const amt = parseFloat(it.amount) || 0;
      summary += `• ${it.name || `Item ${idx + 1}`}: ${currSymbol}${amt.toFixed(2)} (${it.assignedMemberIds.length} people)\n`;
    });
    summary += `------------------------\n`;
    summary += `Subtotal: ${currSymbol}${calculations.subtotal.toFixed(2)}\n`;
    if (calculations.taxAmount > 0) {
      summary += `Tax (${taxPercent}%): ${currSymbol}${calculations.taxAmount.toFixed(2)}\n`;
    }
    if (calculations.tipAmount > 0) {
      summary += `Tip (${tipPercent}%): ${currSymbol}${calculations.tipAmount.toFixed(2)}\n`;
    }
    summary += `*Total: ${currSymbol}${calculations.grandTotal.toFixed(2)}*\n\n`;
    summary += `*Individual Shares:*\n`;
    members.forEach((m) => {
      const share = calculations.memberFinalTotals[m.id] || 0;
      summary += `• ${cleanEditorName(m.name)}: ${currSymbol}${share.toFixed(2)}\n`;
    });
    summary += `\nSplit calculated via Owino`;

    navigator.clipboard?.writeText(summary);
    showToast('Bill breakdown copied to clipboard', 'success');
  };

  const handleWhatsAppShare = () => {
    const title = billTitle.trim() || 'Itemized Bill';
    let summary = `*${title}* (${currSymbol}${calculations.grandTotal.toFixed(2)})\n\n`;
    members.forEach((m) => {
      const share = calculations.memberFinalTotals[m.id] || 0;
      summary += `• ${cleanEditorName(m.name)}: ${currSymbol}${share.toFixed(2)}\n`;
    });
    summary += `\nTotal: ${currSymbol}${calculations.grandTotal.toFixed(2)}`;
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(summary)}`,
      '_blank',
    );
  };

  const handleCreateExpense = async () => {
    if (submitting || !selectedGroupId || calculations.grandTotal <= 0 || members.length === 0) {
      return;
    }

    setSubmitting(true);
    try {
      const splitShares = members.map((m) => ({
        userId: m.id,
        amount: calculations.memberFinalTotals[m.id] || 0,
      }));

      await expenseApi.create(
        {
          groupId: selectedGroupId,
          description: billTitle.trim() || 'Itemized Restaurant Bill',
          amount: calculations.grandTotal,
          currency,
          category: 'FOOD',
          splitType: 'EXACT',
          paidById: paidById || members[0]?.id || user?.id,
          splits: splitShares,
          notes: `Itemized split: ${items
            .filter((it) => (parseFloat(it.amount) || 0) > 0)
            .map((it, i) => `${it.name || `Item ${i + 1}`} (${currSymbol}${it.amount})`)
            .join(', ')}`.slice(0, 500),
        },
        {
          headers: { 'Idempotency-Key': idempotencyKeyRef.current },
        },
      );

      idempotencyKeyRef.current = createIdempotencyKey();
      clearScopedDraft(splitDraftKey);
      showToast('Itemized expense created', 'success');
      triggerDataRefresh({ type: 'expense' });
      void invalidateAppQueries();
      router.push(routes.groupDetail(selectedGroupId));
    } catch (err: any) {
      showToast(
        err?.response?.data?.error || 'Failed to create itemized expense.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activeAssignItem = items.find((it) => it.id === assignSheetItemId) || null;
  const canCreate =
    !submitting && calculations.grandTotal > 0 && members.length > 0;

  const getAssignSummaryLabel = (it: BillLineItem) => {
    const count = it.assignedMemberIds.length;
    if (count === members.length && members.length > 0) {
      return `All (${count})`;
    }
    if (count === 1) {
      const target = members.find((m) => m.id === it.assignedMemberIds[0]);
      return cleanEditorName(target?.name, '1 Person');
    }
    return `${count} Members`;
  };

  if (groupsQuery.isLoading && groups.length === 0) {
    return (
      <AppLayout>
        <SplitBillSkeleton />
      </AppLayout>
    );
  }

  if (groupsQuery.isError && groups.length === 0) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <PageHeader
            title="Itemized Bill Splitter"
            backHref={routes.expenses}
            backLabel="All expenses"
          />
          <ErrorState
            title="Unable to load your groups"
            message="We couldn't fetch your groups for itemized splitting."
            onRetry={() => void groupsQuery.refetch()}
            retrying={groupsQuery.isFetching}
          />
        </div>
      </AppLayout>
    );
  }

  const handleReceiptApplied = (receipt: ScannedReceiptData) => {
    if (receipt.merchantName) setBillTitle(receipt.merchantName);
    const defaultMemberIds = members.map((m) => m.id);
    if (receipt.lineItems.length > 0) {
      setItems(
        receipt.lineItems.map((it, idx) => ({
          id: `scan-${Date.now()}-${idx}`,
          name: it.quantity !== 1 ? `${it.quantity}× ${it.name}` : it.name,
          amount: it.totalPrice.toFixed(2),
          assignedMemberIds: defaultMemberIds,
        })),
      );
    } else {
      setItems([
        {
          id: `scan-${Date.now()}-0`,
          name: receipt.merchantName || 'Receipt Total',
          amount: receipt.grandTotal.toFixed(2),
          assignedMemberIds: defaultMemberIds,
        },
      ]);
    }
    setTaxPercent(String(receipt.taxPercent || 0));
    setTipPercent(String(receipt.tipPercent || 0));
    showToast(
      `Loaded ${receipt.lineItems.length || 1} verified item${receipt.lineItems.length === 1 ? '' : 's'} from receipt`,
      'success',
    );
  };

  return (
    <AppLayout>
      <div className="space-y-4 sm:space-y-5 pb-20 lg:pb-0">
        <PageHeader
          title="Itemized Bill Splitter"
          subtitle="Split dishes, drinks, tax & service charges proportionally across members"
          backHref={selectedGroupId ? routes.groupDetail(selectedGroupId) : routes.expenses}
          backLabel={selectedGroupId ? 'Back to group' : 'All expenses'}
          actions={
            <>
              <HeaderActionButton
                icon={ScanLine}
                label="Scan Receipt"
                variant="primary"
                hideLabelOnMobile
                onClick={() => setScanSheetOpen(true)}
              />
              <HeaderActionButton
                icon={Copy}
                label="Copy"
                variant="secondary"
                hideLabelOnMobile
                onClick={handleCopySummary}
              />
              <HeaderActionButton
                icon={Share2}
                label="WhatsApp"
                variant="secondary"
                hideLabelOnMobile
                onClick={handleWhatsAppShare}
              />
            </>
          }
        />

        <SegmentedControl
          options={MODE_OPTIONS}
          value="itemized"
          onChange={(mode) => {
            if (mode === 'simple') {
              router.push(
                selectedGroupId
                  ? `${routes.expenseNew}?groupId=${selectedGroupId}`
                  : routes.expenseNew,
              );
            }
          }}
          size="sm"
          aria-label="Expense composer mode"
        />

        {groups.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Create a group to split itemized bills"
            description="Itemized bill splitting works inside a shared group so everyone's food, tax, and tip shares stay balanced."
            actionLabel="Go to Groups"
            actionHref={routes.groups}
            secondaryLabel="Log Simple Expense"
            secondaryHref={routes.expenseNew}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Config, Items, Tax/Tip/Payer */}
            <div className="lg:col-span-8 space-y-4">
              <Card className="p-4 sm:p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="splitbill-group"
                      className="block text-xs font-medium text-[#A1A1AA]"
                    >
                      Assign to Group
                    </label>
                    <div className="relative">
                      <select
                        id="splitbill-group"
                        value={selectedGroupId}
                        onChange={(e) => setSelectedGroupId(e.target.value)}
                        className="h-11 w-full appearance-none rounded-xl bg-[#141418] px-3.5 pr-9 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none transition-colors cursor-pointer"
                      >
                        {groups.map((g) => (
                          <option key={g.id} value={g.id} className="bg-[#141418]">
                            {g.name} ({g.currency || 'INR'})
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
                    </div>
                    <p className="text-[11px] text-[#71717A] tabular-nums">
                      {groupDetailQuery.isLoading
                        ? 'Loading members...'
                        : `${members.length} ${members.length === 1 ? 'member' : 'members'} loaded`}
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="splitbill-title"
                      className="block text-xs font-medium text-[#A1A1AA]"
                    >
                      Bill / Place Name
                    </label>
                    <Input
                      id="splitbill-title"
                      value={billTitle}
                      onChange={(e) => setBillTitle(e.target.value)}
                      placeholder="e.g. Domino's Pizza, Dinner"
                      leadingIcon={<UtensilsCrossed className="h-4 w-4" />}
                    />
                  </div>
                </div>

                {/* Quick Item Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[#71717A] mr-0.5">
                    Quick items:
                  </span>
                  {QUICK_ITEM_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => handleAddItem(preset.label, preset.amount)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.10] px-2.5 py-1 text-[11px] font-medium text-[#E4E4E7] transition-colors cursor-pointer tabular-nums"
                    >
                      <Plus className="h-3 w-3 text-[#34D399]" />
                      <span>
                        {preset.label} · {currSymbol}
                        {preset.amount}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Line Items: Mobile Cards + Desktop Table */}
                <div className="space-y-2.5">
                  <div className="hidden md:block rounded-xl border border-white/[0.08] overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#141418] border-b border-white/[0.08] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
                          <th className="py-2.5 px-3">Item / Dish</th>
                          <th className="py-2.5 px-3 w-36">Amount</th>
                          <th className="py-2.5 px-3 w-44">Shared By</th>
                          <th className="py-2.5 px-2 w-11" />
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {items.map((it, idx) => (
                          <tr key={it.id} className="hover:bg-white/[0.02]">
                            <td className="p-2.5">
                              <Input
                                value={it.name}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setItems((prev) =>
                                    prev.map((item) =>
                                      item.id === it.id ? { ...item, name: val } : item,
                                    ),
                                  );
                                }}
                                placeholder={`Item ${idx + 1}`}
                                containerClassName="h-9"
                                className="text-base md:text-xs"
                              />
                            </td>
                            <td className="p-2.5">
                              <Input
                                type="number"
                                inputMode="decimal"
                                value={it.amount}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setItems((prev) =>
                                    prev.map((item) =>
                                      item.id === it.id ? { ...item, amount: val } : item,
                                    ),
                                  );
                                }}
                                placeholder="0.00"
                                leadingIcon={
                                  <span className="text-xs font-semibold text-[#A1A1AA]">
                                    {currSymbol}
                                  </span>
                                }
                                containerClassName="h-9"
                                className="text-base md:text-xs font-semibold tabular-nums"
                              />
                            </td>
                            <td className="p-2.5">
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => setAssignSheetItemId(it.id)}
                                className="w-full justify-between px-2.5 text-xs"
                              >
                                <span className="truncate">
                                  {getAssignSummaryLabel(it)}
                                </span>
                                <ChevronDown className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                              </Button>
                            </td>
                            <td className="p-2 text-right">
                              <button
                                type="button"
                                disabled={items.length <= 1}
                                onClick={() => handleRemoveItem(it.id)}
                                aria-label={`Remove ${it.name || `item ${idx + 1}`}`}
                                className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#71717A] hover:text-[#FB7185] hover:bg-[#FB7185]/12 disabled:opacity-35 transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card Line Items */}
                  <div className="md:hidden space-y-2.5">
                    {items.map((it, idx) => (
                      <div
                        key={it.id}
                        className="rounded-xl bg-[#141418] border border-white/[0.08] p-3 space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <Input
                            value={it.name}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItems((prev) =>
                                prev.map((item) =>
                                  item.id === it.id ? { ...item, name: val } : item,
                                ),
                              );
                            }}
                            placeholder={`Item ${idx + 1}`}
                            containerClassName="h-10 flex-1 bg-[#0D0D10]"
                            className="text-base sm:text-sm"
                          />
                          <button
                            type="button"
                            disabled={items.length <= 1}
                            onClick={() => handleRemoveItem(it.id)}
                            aria-label={`Remove ${it.name || `item ${idx + 1}`}`}
                            className="h-9 w-9 rounded-lg inline-flex items-center justify-center text-[#71717A] hover:text-[#FB7185] hover:bg-[#FB7185]/12 disabled:opacity-35 transition-colors cursor-pointer shrink-0"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            type="number"
                            inputMode="decimal"
                            value={it.amount}
                            onChange={(e) => {
                              const val = e.target.value;
                              setItems((prev) =>
                                prev.map((item) =>
                                  item.id === it.id ? { ...item, amount: val } : item,
                                ),
                              );
                            }}
                            placeholder="0.00"
                            leadingIcon={
                              <span className="text-xs font-semibold text-[#A1A1AA]">
                                {currSymbol}
                              </span>
                            }
                            containerClassName="h-10 bg-[#0D0D10]"
                            className="text-base sm:text-sm font-semibold tabular-nums"
                          />
                          <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            onClick={() => setAssignSheetItemId(it.id)}
                            className="h-9 justify-between px-2.5 text-xs bg-[#0D0D10]"
                          >
                            <span className="truncate">
                              {getAssignSummaryLabel(it)}
                            </span>
                            <ChevronDown className="h-3.5 w-3.5 text-[#71717A] shrink-0" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleAddItem()}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Another Item</span>
                  </Button>
                </div>
              </Card>

              {/* Taxes, Tip & Payer Card */}
              <Card className="p-4 sm:p-5 space-y-3.5">
                <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[#A1A1AA]">
                  Taxes, Tip &amp; Payer
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="splitbill-tax"
                      className="block text-xs font-medium text-[#A1A1AA]"
                    >
                      GST / Tax (%)
                    </label>
                    <Input
                      id="splitbill-tax"
                      type="number"
                      inputMode="decimal"
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(e.target.value)}
                      trailingElement={
                        <span className="text-xs text-[#71717A]">%</span>
                      }
                      className="tabular-nums font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="splitbill-tip"
                      className="block text-xs font-medium text-[#A1A1AA]"
                    >
                      Tip / Service (%)
                    </label>
                    <Input
                      id="splitbill-tip"
                      type="number"
                      inputMode="decimal"
                      value={tipPercent}
                      onChange={(e) => setTipPercent(e.target.value)}
                      trailingElement={
                        <span className="text-xs text-[#71717A]">%</span>
                      }
                      className="tabular-nums font-semibold"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="splitbill-payer"
                      className="block text-xs font-medium text-[#A1A1AA]"
                    >
                      Paid In Full By
                    </label>
                    <div className="relative">
                      <select
                        id="splitbill-payer"
                        value={paidById}
                        onChange={(e) => setPaidById(e.target.value)}
                        className="h-11 w-full appearance-none rounded-xl bg-[#141418] px-3.5 pr-9 text-sm text-[#F5F5F7] border border-white/[0.10] hover:border-white/[0.18] focus:border-[#10B981]/60 focus:outline-none transition-colors cursor-pointer"
                      >
                        {members.map((m) => (
                          <option key={m.id} value={m.id} className="bg-[#141418]">
                            {cleanEditorName(m.name)}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#71717A]" />
                    </div>
                  </div>
                </div>
              </Card>
            </div>

            {/* Right Column: Sticky Breakdown */}
            <div className="lg:col-span-4 lg:sticky lg:top-20">
              <Card className="p-5 space-y-4">
                <h2 className="text-base font-semibold text-[#F5F5F7]">
                  Split Breakdown
                </h2>

                <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#A1A1AA]">Items Subtotal</span>
                    <span className="font-medium text-[#F5F5F7] tabular-nums">
                      {currSymbol}
                      {calculations.subtotal.toFixed(2)}
                    </span>
                  </div>
                  {calculations.taxAmount > 0 ? (
                    <div className="flex items-center justify-between">
                      <span className="text-[#A1A1AA]">Tax ({taxPercent}%)</span>
                      <span className="font-medium text-[#F5F5F7] tabular-nums">
                        +{currSymbol}
                        {calculations.taxAmount.toFixed(2)}
                      </span>
                    </div>
                  ) : null}
                  {calculations.tipAmount > 0 ? (
                    <div className="flex items-center justify-between">
                      <span className="text-[#A1A1AA]">Tip ({tipPercent}%)</span>
                      <span className="font-medium text-[#F5F5F7] tabular-nums">
                        +{currSymbol}
                        {calculations.tipAmount.toFixed(2)}
                      </span>
                    </div>
                  ) : null}
                  <div className="pt-2 border-t border-white/[0.08] flex items-center justify-between">
                    <span className="font-semibold text-[#F5F5F7]">Grand Total</span>
                    <span className="text-lg font-bold text-[#34D399] tabular-nums">
                      {currSymbol}
                      {calculations.grandTotal.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
                    Each Member Pays
                  </span>

                  {members.length === 0 ? (
                    <p className="text-xs text-[#FBBF24]">
                      Select a group with members to split this bill.
                    </p>
                  ) : (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
                      {members.map((m) => {
                        const share = calculations.memberFinalTotals[m.id] || 0;
                        const display = cleanEditorName(m.name);
                        return (
                          <div
                            key={m.id}
                            className="flex items-center justify-between gap-2 rounded-xl bg-[#141418] border border-white/[0.07] px-3 py-2"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/[0.08] text-[10px] font-bold text-[#F5F5F7] shrink-0">
                                {display.charAt(0).toUpperCase()}
                              </span>
                              <span className="text-xs font-medium text-[#F5F5F7] truncate">
                                {display}
                              </span>
                            </div>
                            <span
                              className={cn(
                                'text-xs font-bold tabular-nums shrink-0',
                                share > 0 ? 'text-[#F5F5F7]' : 'text-[#71717A]',
                              )}
                            >
                              {currSymbol}
                              {share.toFixed(2)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  disabled={!canCreate}
                  onClick={() => void handleCreateExpense()}
                  className="w-full rounded-full"
                >
                  {!submitting ? <Check className="h-4 w-4" /> : null}
                  <span className="tabular-nums">
                    {submitting
                      ? 'Creating Expense...'
                      : `Create Expense (${currSymbol}${calculations.grandTotal.toFixed(2)})`}
                  </span>
                </Button>
              </Card>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Sticky Bottom Summary Bar (above MobileBottomNav) */}
      {groups.length > 0 ? (
        <div className="lg:hidden fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 bg-[#0A0A0D]/95 backdrop-blur-xl border-t border-white/[0.10] px-4 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setMobileSummaryOpen(true)}
            className="text-left cursor-pointer"
          >
            <span className="flex items-center gap-1 text-[11px] font-medium text-[#A1A1AA]">
              <span>Grand Total</span>
              <ChevronDown className="h-3 w-3 rotate-180" />
            </span>
            <span className="text-base font-bold text-[#F5F5F7] tabular-nums">
              {currSymbol}
              {calculations.grandTotal.toFixed(2)}
            </span>
          </button>

          <Button
            type="button"
            variant="primary"
            size="md"
            loading={submitting}
            disabled={!canCreate}
            onClick={() => void handleCreateExpense()}
            className="rounded-full px-5 shrink-0"
          >
            {submitting ? 'Saving...' : 'Save Expense'}
          </Button>
        </div>
      ) : null}

      {/* Mobile Summary Breakdown Sheet */}
      <Sheet
        open={mobileSummaryOpen}
        onClose={() => setMobileSummaryOpen(false)}
        title="Split Breakdown"
        maxWidth={440}
      >
        <div className="space-y-4">
          <div className="rounded-xl bg-[#0A0A0D] border border-white/[0.08] p-3.5 space-y-2 text-sm">
            <div className="flex justify-between text-[#A1A1AA]">
              <span>Items Subtotal</span>
              <span className="text-[#F5F5F7] tabular-nums">
                {currSymbol}
                {calculations.subtotal.toFixed(2)}
              </span>
            </div>
            {calculations.taxAmount > 0 ? (
              <div className="flex justify-between text-[#A1A1AA]">
                <span>Tax ({taxPercent}%)</span>
                <span className="text-[#F5F5F7] tabular-nums">
                  +{currSymbol}
                  {calculations.taxAmount.toFixed(2)}
                </span>
              </div>
            ) : null}
            {calculations.tipAmount > 0 ? (
              <div className="flex justify-between text-[#A1A1AA]">
                <span>Tip ({tipPercent}%)</span>
                <span className="text-[#F5F5F7] tabular-nums">
                  +{currSymbol}
                  {calculations.tipAmount.toFixed(2)}
                </span>
              </div>
            ) : null}
            <div className="border-t border-white/[0.08] pt-2 flex justify-between font-bold text-base">
              <span className="text-[#F5F5F7]">Grand Total</span>
              <span className="text-[#34D399] tabular-nums">
                {currSymbol}
                {calculations.grandTotal.toFixed(2)}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-[11px] font-semibold uppercase tracking-[0.06em] text-[#71717A]">
              Each Member Pays
            </span>
            {members.map((m) => {
              const share = calculations.memberFinalTotals[m.id] || 0;
              const display = cleanEditorName(m.name);
              return (
                <div
                  key={m.id}
                  className="p-2.5 rounded-xl bg-[#141418] border border-white/[0.07] flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.08] text-xs font-bold text-[#F5F5F7]">
                      {display.charAt(0).toUpperCase()}
                    </span>
                    <span className="text-sm font-medium text-[#F5F5F7]">
                      {display}
                    </span>
                  </div>
                  <span className="font-bold text-sm text-[#34D399] tabular-nums">
                    {currSymbol}
                    {share.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </Sheet>

      {/* Member Assignment Sheet for Each Line Item */}
      <SplitBillMemberAssignSheet
        open={Boolean(activeAssignItem)}
        onClose={() => setAssignSheetItemId(null)}
        itemName={activeAssignItem?.name || ''}
        itemAmount={parseFloat(activeAssignItem?.amount || '0') || 0}
        currencySymbol={currSymbol}
        members={members}
        assignedMemberIds={activeAssignItem?.assignedMemberIds || []}
        onToggleMember={(memberId) => {
          if (activeAssignItem) handleToggleMember(activeAssignItem.id, memberId);
        }}
        onSelectAll={() => {
          if (activeAssignItem) handleSelectAllFor(activeAssignItem.id);
        }}
        onClearToFirst={() => {
          if (activeAssignItem) handleClearToFirstFor(activeAssignItem.id);
        }}
      />

      <ReceiptScanSheet
        open={scanSheetOpen}
        onClose={() => setScanSheetOpen(false)}
        onApply={handleReceiptApplied}
      />
    </AppLayout>
  );
}

export default function SplitBillPage() {
  return (
    <Suspense
      fallback={
        <AppLayout>
          <SplitBillSkeleton />
        </AppLayout>
      }
    >
      <SplitBillContent />
    </Suspense>
  );
}
