import { Popover as BasePopover } from '@base-ui/react/popover';
import * as React from 'react';

import { cn } from '~/lib/utils';

export const PopoverTrigger = BasePopover.Trigger;
export const PopoverPortal = BasePopover.Portal;
export const PopoverClose = BasePopover.Close;

export function PopoverPositioner({
  className,
  sideOffset = 8,
  collisionPadding = 12,
  ...props
}: React.ComponentProps<typeof BasePopover.Positioner>) {
  return (
    <BasePopover.Positioner
      sideOffset={sideOffset}
      collisionPadding={collisionPadding}
      className={cn('z-30 outline-none', className)}
      {...props}
    />
  );
}

export function PopoverPopup({
  className,
  ...props
}: React.ComponentProps<typeof BasePopover.Popup>) {
  return (
    <BasePopover.Popup
      className={cn(
        'bg-card text-foreground border border-border rounded-[14px] shadow-popover px-4 py-3.5 overflow-y-auto [scrollbar-gutter:stable] overscroll-contain max-w-[calc(100vw-24px)] max-h-[max(160px,var(--available-height))] outline-none origin-[var(--transform-origin)] transition-[opacity,transform] duration-150 ease-out data-starting-style:opacity-0 data-starting-style:-translate-y-1 data-[side=top]:data-starting-style:translate-y-1 data-ending-style:opacity-0 data-ending-style:-translate-y-1 data-[side=top]:data-ending-style:translate-y-1 motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  );
}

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
    <BasePopover.Root open={isOpen} onOpenChange={handleOpenChange}>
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
    </BasePopover.Root>
  );
}
