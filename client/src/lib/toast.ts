'use client';

import { toast } from 'sonner';
import { triggerHaptic, type MotionHapticKind } from '@/lib/motion';

export interface ToastWithUndoOptions {
  undoLabel?: string;
  durationMs?: number;
  description?: string;
  severity?: 'success' | 'info' | 'warning' | 'error';
  haptic?: MotionHapticKind | false;
}

/**
 * Displays a Sonner toast with a 5-second Undo action (default 5000ms).
 * Pairs with subtle mobile haptic feedback when enabled.
 */
export function toastWithUndo(
  message: string,
  onUndo: () => void | Promise<void>,
  opts: ToastWithUndoOptions = {},
): string | number {
  const {
    undoLabel = 'Undo',
    durationMs = 5000,
    description,
    severity = 'success',
    haptic = severity === 'error' ? 'error' : severity === 'info' ? 'light' : 'success',
  } = opts;

  if (haptic !== false) {
    triggerHaptic(haptic);
  }

  const toastOptions = {
    duration: durationMs,
    description,
    action: {
      label: undoLabel,
      onClick: () => {
        triggerHaptic('light');
        void onUndo();
      },
    },
  };

  if (severity === 'error') return toast.error(message, toastOptions);
  if (severity === 'warning') return toast.warning(message, toastOptions);
  if (severity === 'info') return toast.info(message, toastOptions);
  return toast.success(message, toastOptions);
}
