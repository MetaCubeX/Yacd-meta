import { X } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';

import Modal from './Modal';

type Size = 'sm' | 'md';

const sizeClass: Record<Size, string> = {
  sm: 'w-[min(420px,calc(100vw-24px))]',
  md: 'w-[min(600px,calc(100vw-24px))]',
};

type Props = {
  isOpen: boolean;
  onRequestClose: () => void;
  shouldCloseOnEsc?: boolean;
  title: string;
  size?: Size;
  className?: string;
  children: React.ReactNode;
};

/**
 * Floating right-side settings sheet with a capped height, shared header/footer chrome,
 * and full-screen presentation on narrow viewports.
 */
export function SideSheet({
  isOpen,
  onRequestClose,
  shouldCloseOnEsc = true,
  title,
  size = 'sm',
  className,
  children,
}: Props) {
  const { t } = useTranslation();

  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={onRequestClose}
      shouldCloseOnEsc={shouldCloseOnEsc}
      title={title}
      // Docked to the right edge with capped height so page content stays visible.
      // Vertically centered via inset-y + my-auto (no transform/translate at rest) so
      // position: fixed descendants like dnd-kit DragOverlay are not offset.
      className={cn(
        'flex flex-col top-3 bottom-3 right-3 left-auto my-auto translate-none h-[min(800px,calc(100dvh-24px))] max-h-none p-0 rounded-2xl overflow-hidden border border-border shadow-popover transition-[opacity,translate] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-starting-style:scale-100 data-ending-style:scale-100 data-starting-style:translate-x-6 data-ending-style:translate-x-6 motion-reduce:transition-none max-[640px]:inset-0 max-[640px]:my-0 max-[640px]:w-screen max-[640px]:h-dvh max-[640px]:border-0 max-[640px]:rounded-none',
        sizeClass[size],
        className,
      )}
      overlayClassName="bg-transparent"
    >
      <div className="flex items-center shrink-0 py-4 px-[22px] border-b border-separator">
        <span className="text-base font-semibold text-foreground-strong">{title}</span>
        <button
          type="button"
          className="flex items-center justify-center ml-auto size-[26px] border-0 rounded-full bg-badge text-muted-foreground cursor-pointer hover:bg-accent hover:text-foreground-strong"
          onClick={onRequestClose}
          aria-label={t('close')}
        >
          <X size={15} />
        </button>
      </div>

      {children}

      <div className="flex items-center justify-end shrink-0 py-3 px-[22px] border-t border-separator">
        <button
          type="button"
          className="h-9 px-5 rounded-[10px] border-0 bg-primary text-primary-foreground font-[inherit] text-[0.8rem] font-medium cursor-pointer hover:brightness-108"
          onClick={onRequestClose}
        >
          {t('done')}
        </button>
      </div>
    </Modal>
  );
}
