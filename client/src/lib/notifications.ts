import { routes } from '@/lib/routes';

export interface NotificationTargetInput {
  type?: string | null;
  actionUrl?: string | null;
  url?: string | null;
  link?: string | null;
  data?: {
    url?: string | null;
    href?: string | null;
    actionUrl?: string | null;
    groupId?: string | null;
    expenseId?: string | null;
    settlementId?: string | null;
    requesterId?: string | null;
    friendshipId?: string | null;
  } | null;
}

function isSafeInternalPath(raw: unknown): raw is string {
  return (
    typeof raw === 'string' &&
    raw.startsWith('/') &&
    !raw.startsWith('//') &&
    !raw.startsWith('/\\') &&
    !/[\r\n]/.test(raw)
  );
}

/**
 * Resolves a notification object to a safe app-internal href.
 * Rejects protocol-relative or external URLs and falls back by type/data.
 */
export function resolveNotificationHref(
  notification: NotificationTargetInput | null | undefined,
): string {
  if (!notification) return routes.activity;

  const explicitCandidates = [
    notification.actionUrl,
    notification.url,
    notification.link,
    notification.data?.actionUrl,
    notification.data?.href,
    notification.data?.url,
  ];
  for (const candidate of explicitCandidates) {
    if (isSafeInternalPath(candidate)) {
      return candidate;
    }
  }

  const type = String(notification.type || '').toUpperCase();
  const groupId = notification.data?.groupId || undefined;
  const expenseId = notification.data?.expenseId || undefined;

  if (type === 'SETTLEMENT_REQUEST') {
    return `${routes.settlements}?tab=incoming`;
  }
  if (type === 'SETTLEMENT_CONFIRMED' || type === 'SETTLEMENT_REJECTED') {
    return `${routes.settlements}?tab=history`;
  }
  if (type.startsWith('SETTLEMENT')) {
    return routes.settlements;
  }

  if (type.startsWith('EXPENSE')) {
    if (expenseId && !type.includes('DELETED')) {
      return routes.expenseDetail(expenseId);
    }
    if (groupId) {
      return routes.groupDetail(groupId, 'expenses');
    }
    return routes.expenses;
  }

  if (type === 'FRIEND_REQUEST') {
    return `${routes.friends}?tab=incoming`;
  }
  if (type.startsWith('FRIEND')) {
    return routes.friends;
  }

  if (type.startsWith('GROUP')) {
    return groupId ? routes.groupDetail(groupId) : routes.groups;
  }

  if (type === 'BUDGET_ALERT' || type.startsWith('BUDGET')) {
    return routes.budgets;
  }

  if (type.startsWith('RECURRING')) {
    return routes.recurring;
  }

  if (groupId) {
    return routes.groupDetail(groupId);
  }
  if (expenseId) {
    return routes.expenseDetail(expenseId);
  }

  return routes.activity;
}
