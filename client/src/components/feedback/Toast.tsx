'use client';

import { toast } from 'sonner';
import { haptic } from './haptic';

export interface ToastItem {
  id?: string;
  message: string;
  severity?: 'success' | 'error' | 'info' | 'warning';
  onUndo?: () => void;
  undoLabel?: string;
  durationMs?: number;
}

/**
 * Unified Toast Helper routed directly to Sonner `<Toaster />` in RootLayout.
 */
export function showToast(item: ToastItem): void;
export function showToast(
  message: string,
  severity?: ToastItem['severity'],
): void;
export function showToast(
  itemOrMessage: ToastItem | string,
  maybeSeverity?: ToastItem['severity'],
): void {
  const {
    message,
    severity = 'info',
    onUndo,
    undoLabel = 'Undo',
    durationMs,
  }: ToastItem =
    typeof itemOrMessage === 'string'
      ? { message: itemOrMessage, severity: maybeSeverity ?? 'info' }
      : itemOrMessage;
  const duration = durationMs ?? (onUndo ? 5000 : 4000);
  const options = {
    duration,
    action: onUndo
      ? {
          label: undoLabel,
          onClick: onUndo,
        }
      : undefined,
  };

  if (severity === 'success') {
    haptic('success');
    toast.success(message, options);
  } else if (severity === 'error') {
    haptic('error');
    toast.error(message, options);
  } else if (severity === 'warning') {
    haptic('warning');
    toast.warning(message, options);
  } else {
    haptic('light');
    toast.info(message, options);
  }
}

/**
 * Compatibility stub kept for existing imports; Sonner handles portal rendering in layout.tsx.
 */
export function ToastContainer() {
  return null;
}
