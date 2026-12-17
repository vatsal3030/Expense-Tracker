'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Plus,
  Share2,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import Sheet from '@/components/ui/Sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import UserAvatar from '@/components/common/UserAvatar';
import { showToast } from '@/components/feedback/Toast';
import { cn, shortName } from '@/lib/utils';
import { routes } from '@/lib/routes';

export interface BillMember {
  id: string;
  name: string;
  avatarUrl?: string | null;
}

export interface BillLineItem {
  id: string;
  name: string;
  amount: string;
  assignedMemberIds: string[];
}

export interface ItemizedBillSplitModalProps {
  open: boolean;
  onClose: () => void;
  members: BillMember[];
  groupId?: string;
  currentUserId?: string;
  onApplySplit?: (data: {
    description: string;
    totalAmount: number;
    shares: Record<string, number>;
  }) => void;
  onExpenseCreated?: () => void;
}

const FALLBACK_MEMBERS: BillMember[] = [
  { id: 'you', name: 'You' },
  { id: 'friend1', name: 'Friend 1' },
  { id: 'friend2', name: 'Friend 2' },
];

const QUICK_PRESETS = [
  { label: 'Pizza', amount: '450' },
  { label: 'Drinks', amount: '320' },
  { label: 'Dessert', amount: '200' },
];

export default function ItemizedBillSplitModal({
  open,
  onClose,
  members,
  groupId,
  currentUserId,
  onApplySplit,
}: ItemizedBillSplitModalProps) {
  const router = useRouter();

  const activeMembers: BillMember[] = useMemo(() => {
    if (members && members.length > 0) return members;
    return FALLBACK_MEMBERS;
  }, [members]);

  const allMemberIds = useMemo(
    () => activeMembers.map((m) => m.id),
    [activeMembers],
  );

  const [billTitle, setBillTitle] = useState('Dinner Bill');
  const [items, setItems] = useState<BillLineItem[]>([
    { id: '1', name: 'Starters & Appetizers', amount: '350', assignedMemberIds: [] },
    { id: '2', name: 'Main Course', amount: '680', assignedMemberIds: [] },
    { id: '3', name: 'Drinks & Beverages', amount: '270', assignedMemberIds: [] },
  ]);

  const [taxPercent, setTaxPercent] = useState('5');
  const [tipPercent, setTipPercent] = useState('10');
  const [copySuccess, setCopySuccess] = useState(false);
  const nextItemSeqRef = useRef(100);

  // Sync line item member assignments whenever modal opens or real members arrive
  useEffect(() => {
    if (!open || allMemberIds.length === 0) return;
    const validSet = new Set(allMemberIds);
    const defaultSingleId =
      currentUserId && validSet.has(currentUserId)
        ? currentUserId
        : allMemberIds[0];

    setItems((prev) =>
      prev.map((it, idx) => {
        const kept = it.assignedMemberIds.filter((id) => validSet.has(id));
        if (kept.length > 0) return { ...it, assignedMemberIds: kept };
        return {
          ...it,
          assignedMemberIds: idx === 2 ? [defaultSingleId] : [...allMemberIds],
        };
      }),
    );
  }, [open, allMemberIds, currentUserId]);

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

  const calculations = useMemo(() => {
    let subtotal = 0;
    const memberSubtotals: Record<string, number> = {};
    activeMembers.forEach((m) => {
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

    activeMembers.forEach((m) => {
      const mSub = memberSubtotals[m.id] || 0;
      const ratio = subtotal > 0 ? mSub / subtotal : 1 / activeMembers.length;
      const mTax = taxAmount * ratio;
      const mTip = tipAmount * ratio;
      const mTotal = Math.round((mSub + mTax + mTip) * 100) / 100;
      memberFinalTotals[m.id] = mTotal;
      runningSum += mTotal;
    });

    const diff = Math.round((grandTotal - runningSum) * 100) / 100;
    if (diff !== 0 && activeMembers.length > 0) {
      memberFinalTotals[activeMembers[0].id] =
        Math.round((memberFinalTotals[activeMembers[0].id] + diff) * 100) / 100;
    }

    return {
      subtotal,
      taxAmount,
      tipAmount,
      grandTotal,
      memberSubtotals,
      memberFinalTotals,
    };
  }, [items, activeMembers, taxPercent, tipPercent]);

  const handleCopySummary = () => {
    let text = `*Itemized Bill Split: ${billTitle}*\n`;
    text += `Total: ₹${calculations.grandTotal.toFixed(2)} (Subtotal: ₹${calculations.subtotal.toFixed(2)}, Tax: ₹${calculations.taxAmount.toFixed(2)}, Tip: ₹${calculations.tipAmount.toFixed(2)})\n\n`;
    text += `*Who Pays What:*\n`;
    activeMembers.forEach((m) => {
      const share = calculations.memberFinalTotals[m.id] || 0;
      text += `• ${shortName(m.name) || m.name}: ₹${share.toFixed(2)}\n`;
    });
    text += `\nSplit calculated on Owino.`;

    navigator.clipboard?.writeText(text);
    setCopySuccess(true);
    showToast('Bill breakdown copied to clipboard', 'success');
    setTimeout(() => setCopySuccess(false), 2200);
  };

  const handleWhatsAppShare = () => {
    let text = `*Itemized Bill: ${billTitle}*\nTotal: ₹${calculations.grandTotal.toFixed(2)}\n\n`;
    activeMembers.forEach((m) => {
      const share = calculations.memberFinalTotals[m.id] || 0;
      text += `• ${shortName(m.name) || m.name}: ₹${share.toFixed(2)}\n`;
    });
    text += `\nTracked via Owino`;
    window.open(
      `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`,
      '_blank',
    );
  };

  const handleApply = () => {
    if (onApplySplit) {
      onApplySplit({
        description: billTitle.trim() || 'Itemized Bill',
        totalAmount: calculations.grandTotal,
        shares: calculations.memberFinalTotals,
      });
      onClose();
      return;
    }

    const params = new URLSearchParams();
    params.set('description', billTitle.trim() || 'Itemized Bill');
    params.set('amount', String(calculations.grandTotal));
    params.set('category', 'FOOD');
    if (groupId) params.set('groupId', groupId);
    router.push(`${routes.expenseNew}?${params.toString()}`);
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      maxWidth={760}
      title={
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#10B981]/14 border border-[#10B981]/30 text-[#34D399] shrink-0">
            <UtensilsCrossed className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[#F5F5F7] truncate">
              Itemized Bill Splitter
            </h2>
            <p className="text-[11px] text-[#A1A1AA] truncate">
              Assign dishes, drinks, tax &amp; tip with exact proportional math
            </p>
          </div>
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCopySummary}
            >
              {copySuccess ? (
                <Check className="h-3.5 w-3.5 text-[#34D399]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copySuccess ? 'Copied' : 'Copy'}</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleWhatsAppShare}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">WhatsApp</span>
            </Button>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              disabled={calculations.grandTotal <= 0}
              onClick={handleApply}
              className="rounded-full px-4"
            >
              <span className="tabular-nums">
                Apply Split (₹{calculations.grandTotal.toFixed(2)})
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Title & Quick Presets */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="modal-bill-title"
              className="block text-xs font-medium text-[#A1A1AA]"
            >
              Bill / Place Name
            </label>
            <Input
              id="modal-bill-title"
              value={billTitle}
              onChange={(e) => setBillTitle(e.target.value)}
              placeholder="e.g. Dinner Bill"
              containerClassName="h-10"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-[#71717A]">
              Quick add:
            </span>
            {QUICK_PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => handleAddItem(preset.label, preset.amount)}
                className="inline-flex items-center gap-1 rounded-full bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.10] px-2.5 py-1 text-[11px] font-medium text-[#E4E4E7] transition-colors cursor-pointer tabular-nums"
              >
                <Plus className="h-3 w-3 text-[#34D399]" />
                <span>
                  {preset.label} ₹{preset.amount}
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* Line Items */}
        <div className="space-y-2">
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
                  containerClassName="h-10 sm:h-9 flex-1 bg-[#0D0D10]"
                  className="text-base sm:text-xs"
                />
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
                      ₹
                    </span>
                  }
                  containerClassName="h-10 sm:h-9 w-28 sm:w-32 bg-[#0D0D10]"
                  className="text-base sm:text-xs font-semibold tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveItem(it.id)}
                  disabled={items.length <= 1}
                  aria-label={`Remove ${it.name || 'item'}`}
                  className="h-9 w-9 rounded-lg flex items-center justify-center text-[#71717A] hover:text-[#FB7185] hover:bg-[#FB7185]/12 disabled:opacity-35 transition-colors cursor-pointer shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#71717A] mr-0.5">
                  Shared by:
                </span>
                {activeMembers.map((m) => {
                  const isAssigned = it.assignedMemberIds.includes(m.id);
                  const display = shortName(m.name) || m.name;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => handleToggleMember(it.id, m.id)}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-[11px] transition-colors cursor-pointer',
                        isAssigned
                          ? 'bg-[#10B981]/16 border-[#10B981]/40 text-[#34D399] font-semibold'
                          : 'bg-[#0D0D10] border-white/[0.08] text-[#A1A1AA] hover:text-[#F5F5F7]',
                      )}
                    >
                      {display}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => handleSelectAllFor(it.id)}
                  className="rounded-full border border-white/[0.10] bg-white/[0.04] hover:bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors cursor-pointer"
                >
                  All
                </button>
              </div>
            </div>
          ))}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => handleAddItem()}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Line Item</span>
          </Button>
        </div>

        {/* Tax & Tip */}
        <div className="rounded-xl bg-[#0D0D10] border border-white/[0.08] p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="space-y-1">
              <label
                htmlFor="modal-tax-pct"
                className="block text-[11px] font-medium text-[#A1A1AA]"
              >
                Tax / GST (%)
              </label>
              <Input
                id="modal-tax-pct"
                type="number"
                inputMode="decimal"
                value={taxPercent}
                onChange={(e) => setTaxPercent(e.target.value)}
                trailingElement={
                  <span className="text-xs text-[#71717A]">%</span>
                }
                containerClassName="h-10 sm:h-9 w-24"
                className="text-base sm:text-xs font-semibold tabular-nums"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="modal-tip-pct"
                className="block text-[11px] font-medium text-[#A1A1AA]"
              >
                Tip / Service (%)
              </label>
              <Input
                id="modal-tip-pct"
                type="number"
                inputMode="decimal"
                value={tipPercent}
                onChange={(e) => setTipPercent(e.target.value)}
                trailingElement={
                  <span className="text-xs text-[#71717A]">%</span>
                }
                containerClassName="h-10 sm:h-9 w-24"
                className="text-base sm:text-xs font-semibold tabular-nums"
              />
            </div>
          </div>

          <div className="text-right ml-auto">
            <p className="text-[11px] text-[#A1A1AA] tabular-nums">
              Sub ₹{calculations.subtotal.toFixed(2)} + Tax ₹
              {calculations.taxAmount.toFixed(2)} + Tip ₹
              {calculations.tipAmount.toFixed(2)}
            </p>
            <p className="text-lg font-bold text-[#F5F5F7] tabular-nums mt-0.5">
              Total ₹{calculations.grandTotal.toFixed(2)}
            </p>
          </div>
        </div>

        {/* Individual Breakdown */}
        <div className="rounded-xl bg-[#0D0D10] border border-white/[0.09] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F5F5F7]">
              Individual Shares (with proportional tax &amp; tip)
            </span>
            <Badge variant="emerald">
              <CheckCircle2 className="h-3 w-3" />
              <span>Exact Match</span>
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {activeMembers.map((m) => {
              const total = calculations.memberFinalTotals[m.id] || 0;
              const sub = calculations.memberSubtotals[m.id] || 0;
              const display = shortName(m.name) || m.name;
              return (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#141418] border border-white/[0.07] px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <UserAvatar
                      name={m.name || display}
                      avatarUrl={m.avatarUrl}
                      size="xs"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#F5F5F7] truncate">
                        {m.name?.trim() || display}
                      </p>
                      <p className="text-[10px] text-[#71717A] tabular-nums">
                        Items ₹{sub.toFixed(2)}
                      </p>
                    </div>
                  </div>
                  <span className="text-sm font-bold text-[#34D399] tabular-nums shrink-0">
                    ₹{total.toFixed(2)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
