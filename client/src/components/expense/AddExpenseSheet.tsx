'use client';

import React, { useState, useEffect, useRef } from 'react';
import Sheet from '@/components/ui/Sheet';
import ActionButton from '@/components/feedback/ActionButton';
import CategoryIcon from '@/components/common/CategoryIcon';
import { haptic } from '@/components/feedback/haptic';
import { showToast } from '@/components/feedback/Toast';
import { groupApi, expenseApi } from '@/lib/api';
import { triggerDataRefresh } from '@/lib/events';
import { useAuth } from '@/providers/AuthProvider';
import { Users, User, ChevronDown, Check } from 'lucide-react';

interface AddExpenseSheetProps {
  open: boolean;
  onClose: () => void;
  initialGroupId?: string;
}

const CATEGORIES = [
  'FOOD', 'TRANSPORT', 'GROCERIES', 'ENTERTAINMENT', 'SHOPPING',
  'UTILITIES', 'RENT', 'HEALTH', 'TRAVEL', 'GIFTS', 'GENERAL',
];

export default function AddExpenseSheet({
  open,
  onClose,
  initialGroupId,
}: AddExpenseSheetProps) {
  const { user } = useAuth();
  const [scope, setScope] = useState<'PERSONAL' | 'GROUP'>(initialGroupId ? 'GROUP' : 'GROUP');
  const [amountStr, setAmountStr] = useState('0');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('FOOD');
  const [groups, setGroups] = useState<any[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState(initialGroupId || '');
  const [showKeypad, setShowKeypad] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Group selector sub-sheet
  const [groupSheetOpen, setGroupSheetOpen] = useState(false);

  useEffect(() => {
    if (open) {
      groupApi.list().then((res) => {
        const list = res.data?.data || [];
        setGroups(list);
        if (!selectedGroupId && list.length > 0) {
          setSelectedGroupId(list[0].id);
        }
      }).catch(() => {});
      setAmountStr('0');
      setTitle('');
      setErrorMsg('');
      setShowKeypad(true);
    }
  }, [open, selectedGroupId]);

  const handleKeypadPress = (val: string) => {
    haptic('tick');
    if (val === '⌫') {
      setAmountStr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
    } else if (val === '.') {
      if (!amountStr.includes('.')) {
        setAmountStr((prev) => prev + '.');
      }
    } else {
      setAmountStr((prev) => (prev === '0' ? val : prev + val));
    }
  };

  const handleSave = async (): Promise<boolean> => {
    const numAmount = parseFloat(amountStr);
    if (isNaN(numAmount) || numAmount <= 0) {
      setErrorMsg('Please enter a valid amount.');
      return false;
    }
    if (!title.trim()) {
      setErrorMsg('Please enter an expense description.');
      return false;
    }

    try {
      const payload: any = {
        title: title.trim(),
        amount: numAmount,
        category,
        date: new Date().toISOString(),
        splitType: 'EQUAL',
      };

      if (scope === 'GROUP' && selectedGroupId) {
        payload.groupId = selectedGroupId;
      }

      await expenseApi.create(payload);

      triggerDataRefresh();
      showToast({
        message: `Added ₹${numAmount.toLocaleString('en-IN')} • ${title.trim()}`,
        severity: 'success',
      });

      onClose();
      return true;
    } catch (err: any) {
      setErrorMsg(err?.response?.data?.error || 'Failed to save expense.');
      return false;
    }
  };

  const selectedGroup = groups.find((g) => g.id === selectedGroupId);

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
          {/* Top Scope Segmented Control */}
          <div className="flex items-center justify-between">
            <span className="text-base font-bold text-slate-100">Add Expense</span>
            <div className="flex p-0.5 rounded-lg bg-white/[0.06] border border-white/8 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setScope('PERSONAL')}
                className={`px-3 py-1 rounded-md transition-all ${
                  scope === 'PERSONAL'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Personal
              </button>
              <button
                type="button"
                onClick={() => setScope('GROUP')}
                className={`px-3 py-1 rounded-md transition-all ${
                  scope === 'GROUP'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Group
              </button>
            </div>
          </div>

          {/* Amount Display */}
          <div
            onClick={() => setShowKeypad(true)}
            className="flex items-center justify-center py-2 cursor-pointer"
          >
            <span className="text-2xl font-bold text-emerald-400 mr-1.5">₹</span>
            <span className="text-4xl sm:text-5xl font-extrabold font-mono tracking-tight text-white">
              {amountStr}
            </span>
            <span className="w-0.5 h-9 bg-emerald-400 ml-1.5 animate-pulse" />
          </div>

          {/* What was it for input */}
          <div className="relative">
            <input
              type="text"
              placeholder="What was it for? (e.g. Dinner, Uber)"
              value={title}
              onFocus={() => setShowKeypad(false)}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrorMsg('');
              }}
              className="w-full px-4 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm font-medium text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/70 focus:ring-2 focus:ring-emerald-500/15"
              style={{ fontSize: '16px' }}
            />
          </div>

          {/* Category Snap Chips */}
          <div className="flex gap-1.5 overflow-x-auto py-1 scrollbar-none scroll-y">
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
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 transition-all ${
                    active
                      ? 'bg-emerald-600/25 border border-emerald-400/50 text-emerald-300'
                      : 'bg-white/[0.03] border border-white/8 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <CategoryIcon category={cat} size={14} />
                  <span>{cat.charAt(0) + cat.slice(1).toLowerCase()}</span>
                </button>
              );
            })}
          </div>

          {/* Group Picker Chip (if Group scope) */}
          {scope === 'GROUP' && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setGroupSheetOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
              >
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                <span>{selectedGroup?.name || 'Select Group'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
          )}

          {/* Inline Error Message */}
          {errorMsg && (
            <p className="text-xs font-semibold text-rose-400 text-center animate-shake">
              {errorMsg}
            </p>
          )}

          {/* Custom 3x4 Keypad (Collapsible when keyboard is active) */}
          {showKeypad && (
            <div className="grid grid-cols-3 gap-2 pt-1 transition-all">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0', '⌫'].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeypadPress(key)}
                  className="h-12 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] active:scale-95 border border-white/6 text-lg font-bold font-mono text-slate-100 flex items-center justify-center transition-all select-none"
                >
                  {key}
                </button>
              ))}
            </div>
          )}

          {/* Save Action Button */}
          <div className="pt-2">
            <ActionButton
              fullWidth
              onAction={handleSave}
              successLabel="Expense Saved"
              errorLabel="Failed to Save"
              sx={{
                py: 1.25,
                borderRadius: 2,
                fontSize: '0.9rem',
                fontWeight: 750,
                bgcolor: '#10B981',
                boxShadow: '0 4px 14px rgba(16, 185, 129, 0.35)',
              }}
            >
              Save Expense
            </ActionButton>
          </div>
        </div>
      </Sheet>

      {/* Select Group Sub-Sheet */}
      <Sheet
        open={groupSheetOpen}
        onClose={() => setGroupSheetOpen(false)}
        title="Select Expense Group"
        dragHandle={true}
        snapPoint="auto"
        maxWidth={440}
      >
        <div className="flex flex-col gap-2 pb-4">
          {groups.map((g) => {
            const isSelected = selectedGroupId === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setSelectedGroupId(g.id);
                  setGroupSheetOpen(false);
                  haptic('light');
                }}
                className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                  isSelected
                    ? 'bg-emerald-950/40 border-emerald-500/50 text-white'
                    : 'bg-white/[0.03] border-white/8 text-slate-300 hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span className="font-semibold text-sm">{g.name}</span>
                </div>
                {isSelected && <Check className="w-4 h-4 text-emerald-400" />}
              </button>
            );
          })}
        </div>
      </Sheet>
    </>
  );
}

