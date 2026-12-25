import type { Popover as BasePopover } from '@base-ui/react/popover';
import * as React from 'react';

import {
  Popover as BasePopoverRoot,
  PopoverPopup,
  PopoverPortal,
  PopoverPositioner,
} from '~/components/ui/popover';
import { cn } from '~/lib/utils';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  /** Trigger element; clicking inside it is ignored by outside-press dismissal so caller toggle handlers work. */
  trigger: React.ReactNode;
  children: React.ReactNode;
  /** Alignment edge of the popup relative to the trigger. */
  align?: 'left' | 'right';
  /** Side of the trigger where the popup opens. */
  placement?: 'top' | 'bottom';
  /** Applied to the anchor wrapper around trigger. */
  className?: string;
  label?: string;
};

export function Popover({
  isOpen,
  onClose,
  trigger,
  children,
  align = 'right',
  placement = 'bottom',
  className,
  label,
}: Props) {
  const anchorRef = React.useRef<HTMLDivElement>(null);

  const handleOpenChange = React.useCallback(
    (open: boolean, details: BasePopover.Root.ChangeEventDetails) => {
      if (open) return;
      if (
        details.reason === 'outside-press' &&
        details.event.target instanceof Node &&
        anchorRef.current?.contains(details.event.target)
      ) {
        details.cancel();
        return;
      }
      onClose();
    },
    [onClose],
  );

  return (
    <BasePopoverRoot open={isOpen} onOpenChange={handleOpenChange}>
      <div className={cn('relative inline-flex', className)} ref={anchorRef}>
        {trigger}
      </div>
      <PopoverPortal>
        <PopoverPositioner
          anchor={anchorRef}
          side={placement}
          align={align === 'left' ? 'start' : 'end'}
          sideOffset={8}
          collisionPadding={12}
        >
          <PopoverPopup aria-label={label} initialFocus={false}>
            {children}
          </PopoverPopup>
        </PopoverPositioner>
      </PopoverPortal>
    </BasePopoverRoot>
  );
}
