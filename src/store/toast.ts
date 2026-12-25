import { Toast } from '@base-ui/react/toast';

export type ToastKind = 'success' | 'error' | 'info';

const DEFAULT_DURATION_MS = 6000;

export const toastManager = Toast.createToastManager();

export function dismissToast(id: string) {
  toastManager.close(id);
}

export type ToastAction = {
  label: string;
  onClick: () => void;
};

export type ToastOptions = {
  duration?: number;
  action?: ToastAction;
};

export function toast(
  kind: ToastKind,
  message: string,
  durationOrOptions: number | ToastOptions = DEFAULT_DURATION_MS,
): string {
  const opts: ToastOptions =
    typeof durationOrOptions === 'number' ? { duration: durationOrOptions } : durationOrOptions;
  return toastManager.add({
    type: kind,
    description: message,
    timeout: opts.duration ?? DEFAULT_DURATION_MS,
    priority: kind === 'error' ? 'high' : 'low',
    actionProps: opts.action
      ? {
          children: opts.action.label,
          onClick: opts.action.onClick,
        }
      : undefined,
  });
}
