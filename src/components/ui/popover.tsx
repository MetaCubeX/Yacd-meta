import { Popover as BasePopover } from '@base-ui/react/popover';
import type * as React from 'react';

import { cn } from '~/lib/utils';

export const Popover = BasePopover.Root;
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
