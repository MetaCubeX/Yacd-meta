import * as React from 'react';

import Modal from '~/components/shared/Modal';
import { ThemeSwitcher } from '~/components/shared/ThemeSwitcher';
import { DOES_NOT_SUPPORT_FETCH, errors } from '~/misc/errors';

type Props = {
  isOpen: boolean;
  onRequestClose: () => void;
  children: React.ReactNode;
};

export default function APIDiscovery({ isOpen, onRequestClose, children }: Props) {
  if (!window.fetch) {
    const { detail } = errors[DOES_NOT_SUPPORT_FETCH];
    const err = new Error(detail) as Error & { code?: number };
    err.code = DOES_NOT_SUPPORT_FETCH;
    throw err;
  }

  return (
    <Modal
      isOpen={isOpen}
      className="fixed inset-0 translate-x-0 translate-y-0 bg-transparent p-0 rounded-none! shadow-none! flex justify-center overflow-y-auto"
      overlayClassName="bg-background"
      shouldCloseOnOverlayClick={false}
      shouldCloseOnEsc={false}
      onRequestClose={onRequestClose}
    >
      {/* Full width so APIConfig's max-w-full resolves against the viewport instead of shrinking and overflowing left on narrow screens */}
      <div className="relative w-full box-border px-5 max-[30em]:px-4">{children}</div>

      <div className="fixed bottom-0 right-0 p-4">
        <ThemeSwitcher />
      </div>
    </Modal>
  );
}
