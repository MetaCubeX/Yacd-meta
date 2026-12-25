import React from 'react';
import { useTranslation } from 'react-i18next';

import Button from '~/components/shared/Button';
import Modal from '~/components/shared/Modal';

const { useRef, useCallback } = React;

type Props = {
  confirm?: string;
  isOpen: boolean;
  onRequestClose: () => void;
  primaryButtonOnTap: (e: React.MouseEvent<HTMLButtonElement>) => unknown;
};

export default function Comp({
  confirm = 'close_all_confirm',
  isOpen,
  onRequestClose,
  primaryButtonOnTap,
}: Props) {
  const { t } = useTranslation();
  const primaryButtonRef = useRef<HTMLButtonElement | null>(null);
  const onAfterOpen = useCallback(() => {
    if (primaryButtonRef.current) {
      primaryButtonRef.current.focus();
    }
  }, []);
  return (
    <Modal
      isOpen={isOpen}
      onRequestClose={onRequestClose}
      onAfterOpen={onAfterOpen}
      title={t(confirm)}
      className="bg-popover text-foreground max-w-[300px] leading-[1.4]"
      overlayClassName="bg-black/60"
    >
      <p>{t(confirm)}</p>
      <div className="flex items-center justify-center mt-[30px]">
        <Button onClick={primaryButtonOnTap} ref={primaryButtonRef}>
          {t('close_all_confirm_yes')}
        </Button>
        <div className="w-5" />
        <Button onClick={onRequestClose}>{t('close_all_confirm_no')}</Button>
      </div>
    </Modal>
  );
}
