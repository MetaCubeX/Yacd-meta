import { Toast } from '@base-ui/react/toast';

export type ToastKind = 'success' | 'error' | 'info';

const DEFAULT_DURATION_MS = 6000;

export const toastManager = Toast.createToastManager();

export function dismissToast(id: string) {
  toastManager.close(id);
}

export function toast(kind: ToastKind, message: string, duration = DEFAULT_DURATION_MS): string {
  return toastManager.add({
    type: kind,
    description: message,
    timeout: duration,
    priority: kind === 'error' ? 'high' : 'low',
  });
}
