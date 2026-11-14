'use client';

import React from 'react';
import {
  Box,
  Typography,
  Chip,
  IconButton,
  Tooltip,
  useTheme,
} from '@mui/material';
import {
  ChevronRight,
  Edit,
  Delete,
  ContentCopy,
} from '@mui/icons-material';
import {
  Utensils,
  Car,
  Film,
  ShoppingBag,
  Zap,
  Home,
  HeartPulse,
  GraduationCap,
  Plane,
  ShoppingCart,
  Smartphone,
  Shield,
  Gift,
  Receipt,
  Tag,
  Heart,
  TrendingUp,
  DollarSign,
  Laptop,
} from 'lucide-react';
import { formatINR } from '@/lib/utils';

export const CATEGORY_ICONS: Record<string, React.ElementType> = {
  FOOD: Utensils,
  TRANSPORT: Car,
  ENTERTAINMENT: Film,
  SHOPPING: ShoppingBag,
  UTILITIES: Zap,
  RENT: Home,
  HEALTH: HeartPulse,
  EDUCATION: GraduationCap,
  TRAVEL: Plane,
  GROCERIES: ShoppingCart,
  SUBSCRIPTIONS: Smartphone,
  INSURANCE: Shield,
  GIFTS: Gift,
  GENERAL: Receipt,
  OTHER: Tag,
  DONATIONS: Heart,
  INVESTMENTS: TrendingUp,
  SALARY: DollarSign,
  FREELANCE: Laptop,
};

// Legacy backward-compatibility alias
export const CATEGORY_EMOJI: Record<string, string> = {
  FOOD: 'Food',
  TRANSPORT: 'Transport',
  ENTERTAINMENT: 'Entertainment',
  SHOPPING: 'Shopping',
  UTILITIES: 'Utilities',
  RENT: 'Rent',
  HEALTH: 'Health',
  EDUCATION: 'Education',
  TRAVEL: 'Travel',
  GROCERIES: 'Groceries',
  SUBSCRIPTIONS: 'Subscriptions',
  INSURANCE: 'Insurance',
  GIFTS: 'Gifts',
  GENERAL: 'General',
  OTHER: 'Other',
};

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  FOOD: { bg: 'rgba(245, 158, 11, 0.12)', text: '#F59E0B', border: 'rgba(245, 158, 11, 0.25)' },
  TRANSPORT: { bg: 'rgba(59, 130, 246, 0.12)', text: '#3B82F6', border: 'rgba(59, 130, 246, 0.25)' },
  ENTERTAINMENT: { bg: 'rgba(236, 72, 153, 0.12)', text: '#EC4899', border: 'rgba(236, 72, 153, 0.25)' },
  SHOPPING: { bg: 'rgba(168, 85, 247, 0.12)', text: '#A855F7', border: 'rgba(168, 85, 247, 0.25)' },
  UTILITIES: { bg: 'rgba(234, 179, 8, 0.12)', text: '#EAB308', border: 'rgba(234, 179, 8, 0.25)' },
  RENT: { bg: 'rgba(14, 165, 233, 0.12)', text: '#0EA5E9', border: 'rgba(14, 165, 233, 0.25)' },
  HEALTH: { bg: 'rgba(239, 68, 68, 0.12)', text: '#EF4444', border: 'rgba(239, 68, 68, 0.25)' },
  GROCERIES: { bg: 'rgba(34, 197, 94, 0.12)', text: '#22C55E', border: 'rgba(34, 197, 94, 0.25)' },
  TRAVEL: { bg: 'rgba(16, 185, 129, 0.15)', text: '#10B981', border: 'rgba(16, 185, 129, 0.3)' },
};

interface SplitwiseExpenseItemProps {
  expense: any;
  currentUserId?: string;
  currentSupabaseId?: string;
  currentUserEmail?: string;
  currency?: string;
  showGroupTag?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  onClick?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  onClone?: () => void;
}

export default function SplitwiseExpenseItem({
  expense,
  currentUserId,
  currentSupabaseId,
  currentUserEmail,
  currency = 'INR',
  showGroupTag = true,
  canEdit = false,
  canDelete = false,
  onClick,
  onEdit,
  onDelete,
  onClone,
}: SplitwiseExpenseItemProps) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const formatAmount = (val: number) => {
    return formatINR(val);
  };

  // Date parsing
  const dateObj = expense.date ? new Date(expense.date) : new Date();
  const monthShort = dateObj.toLocaleDateString('en-US', { month: 'short' }).toUpperCase();
  const dayNum = dateObj.getDate();

  // Splitwise Stance Calculation
  const totalAmount = Number(expense.amount || 0);
  const isPayer =
    Boolean(currentUserId || currentSupabaseId || currentUserEmail) &&
    (Boolean(currentUserId && (expense.paidById === currentUserId || expense.paidBy?.id === currentUserId || expense.paidBy?.supabase_id === currentUserId || expense.paidBy?.supabaseId === currentUserId)) ||
      Boolean(currentSupabaseId && (expense.paidById === currentSupabaseId || expense.paidBy?.id === currentSupabaseId || expense.paidBy?.supabaseId === currentSupabaseId)) ||
      Boolean(currentUserEmail && expense.paidBy?.email && expense.paidBy.email.toLowerCase() === currentUserEmail.toLowerCase()));

  const myShare = expense.shares?.find(
    (s: any) =>
      Boolean(currentUserId && (s.userId === currentUserId || s.user?.id === currentUserId || s.user?.supabase_id === currentUserId || s.user?.supabaseId === currentUserId)) ||
      Boolean(currentSupabaseId && (s.userId === currentSupabaseId || s.user?.id === currentSupabaseId || s.user?.supabaseId === currentSupabaseId)) ||
      Boolean(currentUserEmail && s.user?.email && s.user.email.toLowerCase() === currentUserEmail.toLowerCase())
  );
  const myShareAmount = myShare ? Number(myShare.amount || 0) : 0;

  let stance: 'lent' | 'borrowed' | 'paid' | 'not_involved' = 'not_involved';
  let stanceLabel = 'not involved';
  let stanceColor = 'var(--ink-2)';
  let stanceDisplayAmount = '';

  if (isPayer) {
    const othersOwed = Math.max(0, totalAmount - myShareAmount);
    if (othersOwed > 0.01) {
      stance = 'lent';
      stanceLabel = 'you lent';
      stanceColor = 'var(--pos)';
      stanceDisplayAmount = `+${formatINR(othersOwed)}`;
    } else {
      stance = 'paid';
      stanceLabel = 'you paid';
      stanceColor = 'var(--neg)';
      stanceDisplayAmount = formatINR(-totalAmount, { signed: true });
    }
  } else if (myShareAmount > 0.01) {
    stance = 'borrowed';
    stanceLabel = 'you owe';
    stanceColor = 'var(--neg)';
    stanceDisplayAmount = formatINR(-myShareAmount, { signed: true });
  } else {
    stance = 'not_involved';
    stanceLabel = 'not involved';
    stanceColor = 'var(--ink-2)';
    stanceDisplayAmount = '';
  }

  // Payer display string with username identifier
  const payerName = isPayer
    ? 'You'
    : expense.paidBy?.name || 'Someone';
  const payerSubtitle = `${payerName} paid ${formatINR(totalAmount)}`;

  const CategoryIconComponent = CATEGORY_ICONS[expense.category] || Receipt;

  return (
    <Box
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick?.();
        }
      }}
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        px: { xs: 1.25, sm: 2.5 },
        py: { xs: 1, sm: 1.25 },
        gap: { xs: 1, sm: 2 },
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all var(--t-fast) var(--ease)',
        position: 'relative',
        '&:hover': {
          bgcolor: 'rgba(255, 255, 255, 0.04)',
          '& .splitwise-category-icon': {
            borderColor: 'rgba(255, 255, 255, 0.2)',
          },
          '& .splitwise-actions': {
            opacity: 1,
            pointerEvents: 'auto',
          },
          '& .splitwise-chevron': {
            transform: 'translateX(3px)',
            color: 'var(--accent)',
          },
        },
      }}
    >
      {/* Left Group: Date Block + Category Icon + Title/Subtitle */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.75 }, minWidth: 0, flex: 1 }}>
        {/* Date Block (Stacked Month + Day, Splitwise style) */}
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            width: { xs: 30, sm: 38 },
            flexShrink: 0,
            userSelect: 'none',
          }}
        >
          <Typography
            variant="caption"
            sx={{
              fontSize: { xs: '0.6rem', sm: '0.65rem' },
              fontWeight: 600,
              letterSpacing: '0.04em',
              lineHeight: 1,
              color: 'var(--ink-2)',
              textTransform: 'uppercase',
            }}
          >
            {monthShort}
          </Typography>
          <Typography
            variant="body1"
            sx={{
              fontSize: { xs: '0.9rem', sm: '1.05rem' },
              fontWeight: 600,
              lineHeight: 1.15,
              mt: 0.2,
              color: 'var(--ink-0)',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {dayNum}
          </Typography>
        </Box>

        {/* Category Icon Container (Neutral glass chip with line icon) */}
        <Box
          className="splitwise-category-icon"
          sx={{
            width: { xs: 34, sm: 40 },
            height: { xs: 34, sm: 40 },
            borderRadius: 'var(--r-sm)',
            bgcolor: 'rgba(255, 255, 255, 0.05)',
            border: '1px solid var(--hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--accent)',
            flexShrink: 0,
            transition: 'all var(--t-fast) var(--ease)',
          }}
        >
          <CategoryIconComponent size={18} strokeWidth={1.75} />
        </Box>

        {/* Title, Payer & Meta Info */}
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography
              variant="subtitle1"
              noWrap
              sx={{
                fontWeight: 600,
                fontSize: { xs: '0.875rem', sm: '0.95rem' },
                color: 'var(--ink-0)',
                letterSpacing: '-0.01em',
              }}
            >
              {expense.description}
            </Typography>

            {/* Desktop Tags (Group & Split method) */}
            {showGroupTag && expense.group?.name && (
              <Chip
                label={expense.group.name}
                size="small"
                sx={{
                  display: { xs: 'none', md: 'inline-flex' },
                  height: 20,
                  fontSize: '0.7rem',
                  fontWeight: 500,
                  bgcolor: 'rgba(255, 255, 255, 0.06)',
                  color: 'var(--ink-1)',
                  border: '1px solid var(--hairline)',
                }}
              />
            )}
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.2, flexWrap: 'wrap' }}>
            <Typography
              variant="caption"
              noWrap
              sx={{
                color: 'var(--ink-1)',
                fontSize: { xs: '0.75rem', sm: '0.8rem' },
                fontWeight: 400,
              }}
            >
              {payerSubtitle}
            </Typography>
            {expense.shares?.length > 1 && (
              <Typography
                variant="caption"
                sx={{
                  display: { xs: 'none', sm: 'inline' },
                  color: 'var(--ink-2)',
                  fontSize: '0.75rem',
                }}
              >
                • {expense.shares.length} shares
              </Typography>
            )}
          </Box>
        </Box>
      </Box>

      {/* Right Group: Stance Block + Actions + Chevron */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.75, sm: 1.5 }, flexShrink: 0 }}>
        {/* Desktop Quick Actions (Edit / Delete) */}
        {(canEdit || canDelete) && (
          <Box
            className="splitwise-actions"
            onClick={(e) => e.stopPropagation()}
            sx={{
              display: { xs: 'none', sm: 'flex' },
              alignItems: 'center',
              gap: 0.5,
              opacity: 0,
              pointerEvents: 'none',
              transition: 'opacity 0.15s ease',
            }}
          >
            {onClone && (
              <Tooltip title="Clone / Re-record Expense">
                <IconButton
                  size="small"
                  onClick={onClone}
                  sx={{
                    color: 'var(--ink-2)',
                    p: 0.75,
                    '&:hover': { color: 'var(--accent)', bgcolor: 'rgba(255, 255, 255, 0.08)' },
                  }}
                >
                  <ContentCopy sx={{ fontSize: 16 }} />
                </IconButton>
              </Tooltip>
            )}
            {canEdit && onEdit && (
              <Tooltip title="Edit Expense">
                <IconButton
                  size="small"
                  onClick={onEdit}
                  sx={{
                    color: 'var(--ink-2)',
                    p: 0.75,
                    '&:hover': { color: 'var(--accent)', bgcolor: 'rgba(255, 255, 255, 0.08)' },
                  }}
                >
                  <Edit sx={{ fontSize: 18 }} />
                </IconButton>
              </Tooltip>
            )}
            {canDelete && onDelete && (
              <Tooltip title="Delete Expense">
                <IconButton
                  size="small"
                  onClick={onDelete}
                  sx={{
                    color: 'var(--ink-2)',
                    p: 0.75,
                    '&:hover': { color: 'var(--neg)', bgcolor: 'rgba(251, 113, 133, 0.12)' },
                  }}
                >
                  <Delete sx={{ fontSize: 18 }} />
                </IconButton>
              </Tooltip>
            )}
          </Box>
        )}

        {/* Stance Block (Splitwise style: you lent / you borrowed) */}
        <Box sx={{ textAlign: 'right', minWidth: { xs: 75, sm: 100 } }}>
          <Typography
            variant="caption"
            sx={{
              display: 'block',
              color: stanceColor,
              fontWeight: 700,
              fontSize: { xs: '0.625rem', sm: '0.725rem' },
              lineHeight: 1.1,
              letterSpacing: '0.01em',
              textTransform: 'lowercase',
            }}
          >
            {stanceLabel}
          </Typography>

          {stanceDisplayAmount ? (
            <Typography
              variant="body2"
              sx={{
                color: stanceColor,
                fontWeight: 800,
                fontSize: { xs: '0.825rem', sm: '1rem' },
                lineHeight: 1.25,
                mt: 0.2,
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-0.02em',
              }}
            >
              {stanceDisplayAmount}
            </Typography>
          ) : (
            <Typography
              variant="caption"
              sx={{
                color: 'text.secondary',
                fontSize: { xs: '0.75rem', sm: '0.8rem' },
              }}
            >
              —
            </Typography>
          )}
        </Box>

        {/* Right Arrow Chevron (Indicating click/tap opens details) */}
        <ChevronRight
          className="splitwise-chevron"
          sx={{
            fontSize: { xs: 20, sm: 22 },
            color: 'text.disabled',
            transition: 'all 0.18s ease',
            flexShrink: 0,
          }}
        />
      </Box>
    </Box>
  );
}
