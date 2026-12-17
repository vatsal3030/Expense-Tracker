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

function appendHighlightParam(href: string, id?: string | null): string {
  if (!id) return href;
  const sep = href.includes('?') ? '&' : '?';
  return `${href}${sep}highlight=${encodeURIComponent(id)}`;
}

/**
 * Resolves a notification object to a safe app-internal href.
 * Rejects protocol-relative or external URLs and falls back by type/data.
 */
export function resolveNotificationHref(
  notification: NotificationTargetInput | null | undefined,
): string {
  if (!notification) return routes.activity;

  const settlementId = notification.data?.settlementId || undefined;
  const requesterId = notification.data?.requesterId || undefined;
  const friendshipId = notification.data?.friendshipId || undefined;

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
      if (settlementId && !candidate.includes('highlight=')) {
        return appendHighlightParam(candidate, settlementId);
      }
      return candidate;
    }
  }

  const type = String(notification.type || '').toUpperCase();
  const groupId = notification.data?.groupId || undefined;
  const expenseId = notification.data?.expenseId || undefined;

  if (type === 'SETTLEMENT_REQUEST') {
    return appendHighlightParam(`${routes.settlements}?tab=incoming`, settlementId);
  }
  if (type === 'SETTLEMENT_CONFIRMED' || type === 'SETTLEMENT_REJECTED') {
    return appendHighlightParam(`${routes.settlements}?tab=history`, settlementId);
  }
  if (type.startsWith('SETTLEMENT')) {
    return appendHighlightParam(routes.settlements, settlementId);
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
    return appendHighlightParam(`${routes.friends}?tab=incoming`, requesterId || friendshipId);
  }
  if (type.startsWith('FRIEND')) {
    return appendHighlightParam(routes.friends, requesterId || friendshipId);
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
