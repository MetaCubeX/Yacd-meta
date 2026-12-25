import type { Dialog as BaseDialog } from '@base-ui/react/dialog';
import * as React from 'react';

import {
  Dialog,
  DialogBackdrop,
  DialogPopup,
  DialogPortal,
  DialogTitle,
} from '~/components/ui/dialog';
import { cn } from '~/lib/utils';

// Legacy react-modal callers may still pass an object className; only `base` is used.
type ClassNameObj = { base?: string; afterOpen?: string; beforeClose?: string };

type Props = {
  isOpen: boolean;
  onRequestClose?: (...args: any[]) => any;
  onAfterOpen?: () => void;
  className?: string | ClassNameObj;
  overlayClassName?: string;
  shouldCloseOnOverlayClick?: boolean;
  shouldCloseOnEsc?: boolean;
  /** Accessible dialog title; visually hidden when callers render their own header. */
  title?: string;
  children: React.ReactNode;
};

function resolveClassName(className: Props['className']): string | undefined {
  if (!className) return undefined;
  return typeof className === 'string' ? className : className.base;
}

function ModalBase({
  isOpen,
  onRequestClose,
  onAfterOpen,
  className,
  overlayClassName,
  shouldCloseOnOverlayClick = true,
  shouldCloseOnEsc = true,
  title = 'Dialog',
  children,
}: Props) {
  const onOpenChange = React.useCallback(
    (open: boolean, details: BaseDialog.Root.ChangeEventDetails) => {
      if (!open) {
        if (details.reason === 'escape-key' && !shouldCloseOnEsc) {
          details.cancel();
          return;
        }
        onRequestClose?.();
      }
    },
    [onRequestClose, shouldCloseOnEsc],
  );

  // Returning false prevents Base UI from overriding focus set inside onAfterOpen.
  const initialFocus = React.useMemo(
    () =>
      onAfterOpen
        ? () => {
            onAfterOpen();
            return false;
          }
        : undefined,
    [onAfterOpen],
  );

  return (
    <Dialog
      open={isOpen}
      onOpenChange={onOpenChange}
      disablePointerDismissal={!shouldCloseOnOverlayClick}
    >
      <DialogPortal>
        <DialogBackdrop className={cn('bg-[#444] backdrop-blur-none', overlayClassName)} />
        <DialogPopup
          className={cn('border-0 shadow-card', resolveClassName(className))}
          initialFocus={initialFocus}
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          {children}
        </DialogPopup>
      </DialogPortal>
    </Dialog>
  );
}

export default React.memo(ModalBase);
