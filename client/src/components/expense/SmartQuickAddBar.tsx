'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Zap,
  Mic,
  MicOff,
  Send,
  Pencil,
  Users,
  User,
  X,
  History,
  AlertTriangle,
  Lightbulb,
  ArrowRight,
  Check,
  ChevronDown,
  ScanLine,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { groupApi, friendApi, expenseApi } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import { dispatchWizardAction } from '@/providers/OnboardingProvider';
import { triggerDataRefresh } from '@/lib/events';
import { createIdempotencyKey, idempotencyConfig } from '@/lib/optimistic';
import { formatINR } from '@/lib/utils';
import { routes } from '@/lib/routes';
import CategoryIconView from '@/components/common/CategoryIcon';
import { showToast } from '@/components/feedback/Toast';
import { Button } from '@/components/ui/button';
import ReceiptScanSheet, { type ScannedReceiptData } from './ReceiptScanSheet';

export const CATEGORY_LEXICON: Record<string, string> = {
  // Food & Dining
  food: 'FOOD', dinner: 'FOOD', lunch: 'FOOD', breakfast: 'FOOD', snack: 'FOOD', snacks: 'FOOD',
  pizza: 'FOOD', burger: 'FOOD', cafe: 'FOOD', coffee: 'FOOD', tea: 'FOOD', chai: 'FOOD',
  restaurant: 'FOOD', biryani: 'FOOD', swiggy: 'FOOD', zomato: 'FOOD', drinks: 'FOOD', beer: 'FOOD',
  // Transport & Travel
  uber: 'TRANSPORT', ola: 'TRANSPORT', cab: 'TRANSPORT', auto: 'TRANSPORT', taxi: 'TRANSPORT',
  petrol: 'TRANSPORT', fuel: 'TRANSPORT', metro: 'TRANSPORT', train: 'TRANSPORT', bus: 'TRANSPORT',
  toll: 'TRANSPORT', parking: 'TRANSPORT', flight: 'TRAVEL', hotel: 'TRAVEL', airbnb: 'TRAVEL',
  trip: 'TRAVEL', tour: 'TRAVEL', resort: 'TRAVEL',
  // Groceries & Home
  groceries: 'GROCERIES', grocery: 'GROCERIES', milk: 'GROCERIES', veggies: 'GROCERIES',
  vegetables: 'GROCERIES', fruits: 'GROCERIES', supermarket: 'GROCERIES', zepto: 'GROCERIES',
  blinkit: 'GROCERIES', instamart: 'GROCERIES',
  // Utilities & Bills
  wifi: 'UTILITIES', internet: 'UTILITIES', electricity: 'UTILITIES', power: 'UTILITIES',
  water: 'UTILITIES', gas: 'UTILITIES', cylinder: 'UTILITIES', bill: 'UTILITIES', recharge: 'UTILITIES',
  // Rent & Living
  rent: 'RENT', maintenance: 'RENT', maid: 'RENT', cook: 'RENT', flat: 'RENT',
  // Entertainment & Subscriptions
  movie: 'ENTERTAINMENT', cinema: 'ENTERTAINMENT', tickets: 'ENTERTAINMENT', show: 'ENTERTAINMENT',
  netflix: 'SUBSCRIPTIONS', spotify: 'SUBSCRIPTIONS', prime: 'SUBSCRIPTIONS', hotstar: 'SUBSCRIPTIONS',
  youtube: 'SUBSCRIPTIONS', game: 'ENTERTAINMENT', party: 'ENTERTAINMENT', club: 'ENTERTAINMENT',
  // Shopping & Health
  shopping: 'SHOPPING', amazon: 'SHOPPING', flipkart: 'SHOPPING', clothes: 'SHOPPING',
  doctor: 'HEALTH', medicine: 'HEALTH', pharmacy: 'HEALTH', hospital: 'HEALTH',
};

const QUICK_ADD_CATEGORIES = [
  'FOOD',
  'TRANSPORT',
  'GROCERIES',
  'UTILITIES',
  'RENT',
  'ENTERTAINMENT',
  'SUBSCRIPTIONS',
  'SHOPPING',
  'HEALTH',
  'TRAVEL',
  'GENERAL',
  'OTHER',
] as const;

const FREQUENT_TEMPLATES = [
  { label: 'Chai / Coffee', amount: '₹120', text: 'Chai 120', category: 'FOOD' },
  { label: 'Cab / Auto', amount: '₹250', text: 'Cab 250', category: 'TRANSPORT' },
  { label: 'Dinner', amount: '₹650', text: 'Dinner 650', category: 'FOOD' },
  { label: 'Groceries', amount: '₹850', text: 'Groceries 850', category: 'GROCERIES' },
];

interface SmartQuickAddBarProps {
  initialGroupId?: string;
  onExpenseCreated?: () => void;
  placeholder?: string;
  dismissible?: boolean;
}

function getEditDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  const matrix: number[][] = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1,
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

export default function SmartQuickAddBar({
  initialGroupId,
  onExpenseCreated,
  placeholder = 'Quick add: "Dinner 1200 Goa" or "Chai 40"',
  dismissible = true,
}: SmartQuickAddBarProps) {
  const router = useRouter();
  const { user, profile } = useAuth();
  const userKey = profile?.id ?? user?.id ?? null;

  const [input, setInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [acknowledgedUnmatchedInput, setAcknowledgedUnmatchedInput] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);

  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [manualCategory, setManualCategory] = useState<string | null>(null);

  const [groupMenuOpen, setGroupMenuOpen] = useState(false);
  const [manualGroup, setManualGroup] = useState<any | null>(null);
  const [scanSheetOpen, setScanSheetOpen] = useState(false);

  const categoryMenuRef = useRef<HTMLDivElement>(null);
  const groupMenuRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (!dismissible || typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem(`owino_quickadd_hidden_${userKey || 'default'}`);
      if (saved === 'true') setCollapsed(true);
    } catch {}
  }, [dismissible, userKey]);

  const toggleCollapsed = (next: boolean) => {
    setCollapsed(next);
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(`owino_quickadd_hidden_${userKey || 'default'}`, String(next));
    } catch {}
  };

  const { data: groups = [] } = useQuery<any[]>({
    queryKey: ['groups', userKey],
    enabled: Boolean(userKey),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await groupApi.list();
      return res.data?.data ?? [];
    },
  });

  const { data: friends = [] } = useQuery<any[]>({
    queryKey: ['friends', 'list', userKey],
    enabled: Boolean(userKey),
    staleTime: 60_000,
    queryFn: async () => {
      const res = await friendApi.list();
      return res.data?.data ?? [];
    },
  });

  useEffect(() => {
    if (!initialGroupId || groups.length === 0) return;
    const found = groups.find((g: any) => g.id === initialGroupId);
    if (found) setManualGroup(found);
  }, [initialGroupId, groups]);

  useEffect(() => {
    if (!categoryMenuOpen && !groupMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (categoryMenuOpen && categoryMenuRef.current && !categoryMenuRef.current.contains(target)) {
        setCategoryMenuOpen(false);
      }
      if (groupMenuOpen && groupMenuRef.current && !groupMenuRef.current.contains(target)) {
        setGroupMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCategoryMenuOpen(false);
        setGroupMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [categoryMenuOpen, groupMenuOpen]);

  const toggleListening = () => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      showToast({
        message: 'Voice dictation is not supported in this browser. Try Chrome, Edge, or Safari.',
        severity: 'error',
      });
      return;
    }

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
      return;
    }

    try {
      const recog = new SpeechRecognition();
      recog.continuous = false;
      recog.interimResults = true;
      recog.lang = navigator.language || 'en-IN';

      recog.onstart = () => {
        setIsListening(true);
        showToast({
          message: 'Listening — speak naturally (e.g. "Pizza 1200 Goa Trip" or "Chai 40")',
          severity: 'info',
        });
      };

      recog.onresult = (e: any) => {
        let interim = '';
        let final = '';
        for (let i = 0; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) {
            final += res[0].transcript;
          } else {
            interim += res[0].transcript;
          }
        }
        const text = (final || interim).trim();
        if (text) setInput(text);
      };

      recog.onerror = (e: any) => {
        setIsListening(false);
        if (e.error === 'not-allowed') {
          showToast({
            message: 'Microphone permission blocked. Allow mic access in your browser.',
            severity: 'error',
          });
        } else if (e.error === 'no-speech') {
          showToast({
            message: 'No speech detected. Try speaking closer to the mic.',
            severity: 'warning',
          });
        } else if (e.error === 'network') {
          showToast({
            message: 'Voice dictation network error. Check your internet connection.',
            severity: 'error',
          });
        }
      };

      recog.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recog;
      recog.start();
    } catch (err: any) {
      setIsListening(false);
      showToast({
        message: `Could not activate microphone: ${err?.message || 'unknown error'}`,
        severity: 'error',
      });
    }
  };

  useEffect(() => {
    if (input.trim().length >= 3 || manualCategory !== null || manualGroup !== null) {
      dispatchWizardAction('quickadd_interact');
    }
  }, [input, manualCategory, manualGroup]);

  const parsed = useMemo(() => {
    const raw = input.replace(/\s+/g, ' ').trim();
    if (!raw) {
      return {
        amount: 0,
        category: manualCategory || 'GENERAL',
        description: '',
        targetGroup: manualGroup || null,
        targetFriend: null as any | null,
        unmatchedGroupCandidate: null as string | null,
        isValid: false,
        validationError: null as string | null,
      };
    }

    let detectedAmount = 0;
    let matchedAmountSubstring = '';

    const kMultiplierRegex = /\b(\d+(?:\.\d+)?)\s*(?:k|kilo)\b/i;
    const kMatch = raw.match(kMultiplierRegex);

    if (kMatch) {
      detectedAmount = Math.round(parseFloat(kMatch[1]) * 1000);
      matchedAmountSubstring = kMatch[0];
    } else {
      const normalizedWithCleanNumbers = raw.replace(/(\d+),(\d+)/g, '$1$2');
      const explicitCurrencyRegex =
        /(?:₹|\$|rs\.?|inr)\s*(\d+(?:\.\d{1,2})?)|\b(\d+(?:\.\d{1,2})?)\s*(?:rs\.?|inr|\/-)/i;
      const explicitMatch = normalizedWithCleanNumbers.match(explicitCurrencyRegex);

      if (explicitMatch) {
        const numStr = explicitMatch[1] || explicitMatch[2];
        detectedAmount = parseFloat(numStr);
        matchedAmountSubstring = explicitMatch[0];
      } else {
        const tokens = normalizedWithCleanNumbers.split(' ');
        let candidateNumber = 0;
        let candidateToken = '';

        for (let i = 0; i < tokens.length; i++) {
          const t = tokens[i].replace(/[₹$,/-]/g, '');
          const prev = i > 0 ? tokens[i - 1].toLowerCase() : '';
          const isPrefixWord =
            /^(flat|room|table|apt|apartment|sector|gate|no|item|phase|block)$/i.test(prev);

          if (!isPrefixWord && /^\d+(?:\.\d{1,2})?$/.test(t)) {
            const val = parseFloat(t);
            if (val > 0) {
              candidateNumber = val;
              candidateToken = tokens[i];
            }
          }
        }

        if (candidateNumber > 0) {
          detectedAmount = candidateNumber;
          matchedAmountSubstring = candidateToken;
        }
      }
    }

    let detectedCategory = manualCategory || 'GENERAL';
    if (!manualCategory) {
      const words = raw.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/);
      for (const w of words) {
        if (CATEGORY_LEXICON[w]) {
          detectedCategory = CATEGORY_LEXICON[w];
          break;
        }
      }
    }

    let targetGroup = manualGroup || null;
    let targetFriend: any = null;
    let unmatchedGroupCandidate: string | null = null;

    if (!targetGroup) {
      const lowerRaw = raw.toLowerCase();
      const explicitGroupMarkerRegex =
        /(?:@|in\s+group\s+|group\s*:\s*|in\s+|to\s+|for\s+group\s+)([a-z0-9\s-_]+)$/i;
      const markerMatch = raw.match(explicitGroupMarkerRegex);
      const explicitGroupName = markerMatch ? markerMatch[1].trim() : null;

      let matchedGroup = groups.find((g: any) => {
        const gName = (g.name || '').toLowerCase().trim();
        return gName.length > 1 && (lowerRaw === gName || lowerRaw.includes(gName));
      });

      if (!matchedGroup) {
        matchedGroup = groups.find((g: any) => {
          const gName = (g.name || '').toLowerCase().trim();
          if (gName.length < 3) return false;
          const gWords = gName.split(/\s+/);
          return gWords.some((gw: string) => gw.length >= 3 && lowerRaw.includes(gw));
        });
      }

      if (!matchedGroup && groups.length > 0) {
        const candidateToTest = explicitGroupName || raw.split(/\s+/).slice(-2).join(' ');
        if (candidateToTest && candidateToTest.length >= 4) {
          matchedGroup = groups.find((g: any) => {
            const gName = (g.name || '').toLowerCase().trim();
            return getEditDistance(candidateToTest.toLowerCase(), gName) <= 2;
          });
        }
      }

      if (matchedGroup) {
        targetGroup = matchedGroup;
      } else if (explicitGroupName && explicitGroupName.length > 1) {
        unmatchedGroupCandidate = explicitGroupName;
      } else {
        const matchedFriend = friends.find((f: any) => {
          const fName = (f.name || '').toLowerCase().trim();
          return fName.length > 2 && lowerRaw.includes(fName);
        });
        if (matchedFriend) {
          targetFriend = matchedFriend;
        } else if (matchedAmountSubstring) {
          const amountIdx = raw.indexOf(matchedAmountSubstring);
          const afterAmount = raw.slice(amountIdx + matchedAmountSubstring.length).trim();
          const cleanAfter = afterAmount.replace(/\b(rs|inr|with|and|paid|by)\b/gi, '').trim();
          if (cleanAfter.length >= 3 && !CATEGORY_LEXICON[cleanAfter.toLowerCase()]) {
            unmatchedGroupCandidate = cleanAfter;
          }
        }
      }
    }

    let cleanDesc = raw;
    if (matchedAmountSubstring) {
      cleanDesc = cleanDesc.replace(matchedAmountSubstring, '');
    }
    if (targetGroup?.name) {
      const gRegex = new RegExp(
        `\\b${targetGroup.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`,
        'gi',
      );
      cleanDesc = cleanDesc.replace(gRegex, '');
    }
    cleanDesc = cleanDesc
      .replace(/[@#]([a-z0-9_-]+)/gi, '')
      .replace(/\b(with|for|at|in|paid|by|to|and|rs|inr|group)\b/gi, ' ')
      .replace(/[^\w\s-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanDesc) {
      cleanDesc =
        detectedCategory === 'FOOD'
          ? 'Food / Dining'
          : detectedCategory === 'TRANSPORT'
            ? 'Cab / Ride'
            : detectedCategory === 'GROCERIES'
              ? 'Groceries'
              : 'Shared Expense';
    } else {
      cleanDesc = cleanDesc.charAt(0).toUpperCase() + cleanDesc.slice(1);
    }

    let validationError: string | null = null;
    if (detectedAmount <= 0) {
      validationError = 'Please specify an amount (e.g. 1200 or ₹500)';
    } else if (cleanDesc.length === 0) {
      validationError = 'Please enter an expense name';
    }

    return {
      amount: detectedAmount,
      category: detectedCategory,
      description: cleanDesc,
      targetGroup,
      targetFriend,
      unmatchedGroupCandidate,
      isValid: detectedAmount > 0 && cleanDesc.length > 0,
      validationError,
    };
  }, [input, manualCategory, manualGroup, groups, friends]);

  const handleInstantSubmit = async (overrideGroup?: any) => {
    const actorId = profile?.id ?? user?.id;
    if (!parsed.isValid || submitting || !actorId) {
      if (parsed.validationError) {
        showToast({ message: parsed.validationError, severity: 'warning' });
      }
      return;
    }

    const finalGroup = overrideGroup || parsed.targetGroup;

    if (
      !finalGroup &&
      parsed.unmatchedGroupCandidate &&
      !overrideGroup &&
      acknowledgedUnmatchedInput !== input
    ) {
      setAcknowledgedUnmatchedInput(input);
      showToast({
        message: `Group "${parsed.unmatchedGroupCandidate}" not found. Tap the Group chip to pick one, or tap Quick Log again for Personal.`,
        severity: 'warning',
      });
      return;
    }

    setSubmitting(true);
    const savedInput = input;

    let splitsPayload: Array<{ userId: string }> = [];
    if (finalGroup?.id) {
      const cachedGrp = groups.find((g: any) => g.id === finalGroup.id);
      const members = cachedGrp?.members || [];
      if (members.length > 0) {
        splitsPayload = members.map((m: any) => ({
          userId: m.userId || m.user?.id || m.id,
        }));
      } else {
        splitsPayload = [{ userId: actorId }];
      }
    } else if (parsed.targetFriend?.id) {
      splitsPayload = [{ userId: actorId }, { userId: parsed.targetFriend.id }];
    } else {
      splitsPayload = [{ userId: actorId }];
    }

    const expensePayload = {
      description: parsed.description,
      amount: parsed.amount,
      currency: finalGroup?.currency || 'INR',
      category: parsed.category,
      splitType: 'EQUAL' as const,
      groupId: finalGroup?.id || null,
      paidById: actorId,
      splits: splitsPayload,
      date: new Date().toISOString(),
    };

    setInput('');
    setAcknowledgedUnmatchedInput(null);
    showToast({
      message: `Logged "${parsed.description}" (${formatINR(parsed.amount)})`,
      severity: 'success',
    });

    const optimisticExpense = {
      ...expensePayload,
      id: `temp_${Date.now()}`,
      paidBy: {
        id: actorId,
        name: profile?.name || (user as any)?.user_metadata?.name || 'You',
        avatarUrl: profile?.avatarUrl || null,
      },
      group: finalGroup ? { id: finalGroup.id, name: finalGroup.name } : null,
      shares: splitsPayload.map((s) => ({
        userId: s.userId,
        amount: Math.round((parsed.amount / splitsPayload.length) * 100) / 100,
      })),
      createdAt: new Date().toISOString(),
    };

    triggerDataRefresh({ type: 'expense', data: optimisticExpense });

    try {
      await expenseApi.create(
        expensePayload,
        idempotencyConfig(createIdempotencyKey('quick')),
      );

      setManualCategory(null);
      if (!initialGroupId) setManualGroup(null);
      onExpenseCreated?.();
      triggerDataRefresh({ type: 'expense' });
    } catch (err: any) {
      setInput(savedInput);
      showToast({
        message: err?.response?.data?.error || 'Failed to log expense. Input restored.',
        severity: 'error',
      });
      triggerDataRefresh({ type: 'expense' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenDetailed = () => {
    const params = new URLSearchParams();
    if (parsed.description) params.set('description', parsed.description);
    if (parsed.amount) params.set('amount', String(parsed.amount));
    if (parsed.category) params.set('category', parsed.category);
    if (parsed.targetGroup?.id) params.set('groupId', parsed.targetGroup.id);
    if (parsed.targetFriend?.id) params.set('friendId', parsed.targetFriend.id);
    router.push(`${routes.expenseNew}?${params.toString()}`);
  };

  const handleReceiptApplied = (receipt: ScannedReceiptData) => {
    const label = (receipt.merchantName || 'Receipt').trim();
    setInput(`${label} ${receipt.grandTotal}`);
    if (
      receipt.category &&
      QUICK_ADD_CATEGORIES.includes(receipt.category as (typeof QUICK_ADD_CATEGORIES)[number])
    ) {
      setManualCategory(receipt.category);
    }
    showToast({
      message: `Scanned ${label} (${formatINR(receipt.grandTotal)}) — review and tap Quick Log.`,
      severity: 'success',
    });
  };

  if (dismissible && collapsed) {
    return (
      <div data-tour="quick-add-bar" className="w-full flex items-center justify-between gap-2 rounded-xl bg-[#0D0D10] border border-white/[0.08] px-3 py-2">
        <button
          type="button"
          onClick={() => toggleCollapsed(false)}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors cursor-pointer"
        >
          <Zap className="w-3.5 h-3.5 text-[#10B981]" />
          <span>Quick Add bar hidden · Tap to show</span>
        </button>
        <button
          type="button"
          onClick={() => toggleCollapsed(false)}
          className="rounded-lg bg-white/[0.06] hover:bg-white/[0.1] px-2.5 py-1 text-[11px] font-semibold text-[#34D399] transition-colors cursor-pointer shrink-0"
        >
          Show
        </button>
      </div>
    );
  }

  return (
    <div data-tour="quick-add-bar" className="w-full">
      <div
        className={`rounded-xl bg-[#0D0D10] p-3 sm:p-4 transition-colors duration-150 shadow-[0_8px_28px_-8px_rgba(0,0,0,0.65)] border ${
          isListening
            ? 'border-[#10B981]/60 ring-2 ring-[#10B981]/20'
            : 'border-white/[0.09] hover:border-white/[0.15]'
        }`}
      >
        {/* Main Input Row */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="flex flex-1 min-w-0 items-center gap-2 h-10 sm:h-11 rounded-xl bg-[#141418] border border-white/[0.09] focus-within:border-[#10B981]/60 focus-within:ring-2 focus-within:ring-[#10B981]/15 px-2.5 sm:px-3 transition-colors">
            <Zap className="w-4 h-4 text-[#10B981] shrink-0" />
            <input
              type="text"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (acknowledgedUnmatchedInput) setAcknowledgedUnmatchedInput(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && parsed.isValid) {
                  void handleInstantSubmit();
                }
              }}
              placeholder={placeholder}
              aria-label="Quick add expense"
              className="h-full w-full min-w-0 bg-transparent text-base sm:text-sm text-[#F5F5F7] placeholder:text-[#71717A] focus:outline-none"
            />
            {input ? (
              <button
                type="button"
                onClick={() => {
                  setInput('');
                  setAcknowledgedUnmatchedInput(null);
                }}
                aria-label="Clear quick add input"
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#71717A] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
            <button
              type="button"
              onClick={toggleListening}
              title={isListening ? 'Listening... click to stop' : 'Voice Dictate Expense'}
              aria-label={isListening ? 'Stop voice dictation' : 'Start voice dictation'}
              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isListening
                  ? 'bg-[#FB7185]/15 text-[#FB7185]'
                  : 'text-[#71717A] hover:text-[#F5F5F7] hover:bg-white/[0.06]'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>

          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={!parsed.isValid || submitting}
            loading={submitting}
            onClick={() => void handleInstantSubmit()}
            className="h-10 sm:h-11 rounded-xl px-3 sm:px-4 shrink-0"
          >
            {!submitting ? <Send className="w-4 h-4" /> : null}
            <span className="hidden sm:inline">Quick Log</span>
          </Button>

          {dismissible ? (
            <button
              type="button"
              onClick={() => toggleCollapsed(true)}
              title="Hide Quick Add"
              aria-label="Hide Quick Add bar"
              className="h-10 w-8 sm:h-11 sm:w-9 rounded-xl border border-white/[0.08] bg-[#141418] text-[#71717A] hover:text-[#F5F5F7] hover:bg-white/[0.06] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>

        {/* Live Parsed Preview & Fast Overrides */}
        {input.trim().length > 0 ? (
          <div className="mt-3 pt-3 border-t border-white/[0.08] flex items-center justify-between flex-wrap gap-2 animate-fade-in">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-[#71717A] mr-0.5">Detected:</span>

              {/* Amount Badge */}
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                  parsed.amount > 0
                    ? 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30'
                    : 'bg-[#FB7185]/14 text-[#FB7185] border-[#FB7185]/30'
                }`}
              >
                {parsed.amount > 0 ? formatINR(parsed.amount) : 'Enter amount'}
              </span>

              {/* Category Dropdown */}
              <div ref={categoryMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setGroupMenuOpen(false);
                    setCategoryMenuOpen((v) => !v);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.10] px-2.5 py-0.5 text-[11px] font-medium text-[#F5F5F7] transition-colors cursor-pointer"
                >
                  <CategoryIconView category={parsed.category} size={13} />
                  <span>{parsed.category}</span>
                  <ChevronDown className="w-3 h-3 text-[#71717A]" />
                </button>

                {categoryMenuOpen ? (
                  <div className="absolute left-0 top-full mt-1.5 z-40 w-48 max-h-64 overflow-y-auto rounded-xl bg-[#101014] border border-white/[0.12] p-1 shadow-[0_18px_40px_-8px_rgba(0,0,0,0.88)]">
                    {QUICK_ADD_CATEGORIES.map((cat) => {
                      const active = parsed.category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => {
                            setManualCategory(cat);
                            setCategoryMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#10B981]/14 text-[#34D399]'
                              : 'text-[#E4E4E7] hover:bg-white/[0.06]'
                          }`}
                        >
                          <span className="flex items-center gap-2">
                            <CategoryIconView category={cat} size={14} />
                            <span>{cat.charAt(0) + cat.slice(1).toLowerCase()}</span>
                          </span>
                          {active ? <Check className="w-3.5 h-3.5" /> : null}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              {/* Group / Target Dropdown */}
              <div ref={groupMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryMenuOpen(false);
                    setGroupMenuOpen((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                    parsed.unmatchedGroupCandidate && !parsed.targetGroup
                      ? 'bg-[#FBBF24]/14 text-[#FBBF24] border-[#FBBF24]/35'
                      : parsed.targetGroup || parsed.targetFriend
                        ? 'bg-[#10B981]/14 text-[#34D399] border-[#10B981]/30'
                        : 'bg-[#141418] text-[#A1A1AA] border-white/[0.10] hover:bg-[#1B1B21]'
                  }`}
                >
                  {parsed.unmatchedGroupCandidate && !parsed.targetGroup ? (
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                  ) : (
                    <Users className="w-3 h-3 shrink-0" />
                  )}
                  <span className="max-w-[200px] truncate">
                    {parsed.targetGroup
                      ? `Group: ${parsed.targetGroup.name}`
                      : parsed.targetFriend
                        ? `Friend: ${parsed.targetFriend.name}`
                        : parsed.unmatchedGroupCandidate
                          ? `Group "${parsed.unmatchedGroupCandidate}" not found`
                          : 'Personal Expense'}
                  </span>
                  <ChevronDown className="w-3 h-3 opacity-70" />
                </button>

                {groupMenuOpen ? (
                  <div className="absolute right-0 sm:left-0 top-full mt-1.5 z-40 w-56 max-w-[calc(100vw-32px)] max-h-64 overflow-y-auto rounded-xl bg-[#101014] border border-white/[0.12] p-1 shadow-[0_18px_40px_-8px_rgba(0,0,0,0.88)]">
                    <button
                      type="button"
                      onClick={() => {
                        setManualGroup(null);
                        setGroupMenuOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                        !manualGroup
                          ? 'bg-[#10B981]/14 text-[#34D399]'
                          : 'text-[#E4E4E7] hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <User className="w-3.5 h-3.5" />
                        <span>Personal Expense</span>
                      </span>
                      {!manualGroup ? <Check className="w-3.5 h-3.5" /> : null}
                    </button>

                    {groups.map((g: any) => {
                      const active = manualGroup?.id === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            setManualGroup(g);
                            setGroupMenuOpen(false);
                          }}
                          className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#10B981]/14 text-[#34D399]'
                              : 'text-[#E4E4E7] hover:bg-white/[0.06]'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <Users className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{g.name}</span>
                          </span>
                          {active ? <Check className="w-3.5 h-3.5 shrink-0" /> : null}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            </div>

            <button
              type="button"
              onClick={handleOpenDetailed}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#34D399] transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Add more details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          /* Quick Presets & Syntax Hint — single compact strip on mobile so primary balances sit higher */
          <div className="mt-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible">
            <button
              type="button"
              onClick={() => setScanSheetOpen(true)}
              className="inline-flex sm:hidden items-center gap-1.5 rounded-lg bg-[#2FD39A]/14 border border-[#2FD39A]/35 px-2.5 py-1 text-[11px] font-semibold text-[#2FD39A] hover:bg-[#2FD39A]/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ScanLine className="w-3 h-3" />
              <span>Scan a bill</span>
            </button>

            <span className="inline-flex items-center gap-1 rounded-lg bg-[#141418] border border-dashed border-white/[0.12] px-2 py-1 text-[11px] font-medium text-[#71717A] whitespace-nowrap shrink-0">
              <Lightbulb className="w-3 h-3 text-[#FBBF24]" />
              <span>item ₹ [group]</span>
            </span>

            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[#71717A] ml-1">
              <History className="w-3 h-3" />
              <span>Presets:</span>
            </span>

            {FREQUENT_TEMPLATES.map((tpl, idx) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => setInput(tpl.text)}
                className={`${idx >= 2 ? 'hidden sm:inline-flex' : 'inline-flex'} items-center gap-1.5 rounded-lg bg-[#141418] hover:bg-[#1B1B21] border border-white/[0.08] hover:border-white/[0.16] px-2.5 py-1 text-[11px] font-medium text-[#E4E4E7] transition-colors cursor-pointer whitespace-nowrap shrink-0`}
              >
                <CategoryIconView category={tpl.category} size={12} />
                <span>{tpl.label}</span>
                <span className="text-[#71717A] tabular-nums">{tpl.amount}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <ReceiptScanSheet
        open={scanSheetOpen}
        onClose={() => setScanSheetOpen(false)}
        onApply={handleReceiptApplied}
      />
    </div>
  );
}
