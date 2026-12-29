import { Tooltip as BaseTooltip } from '@base-ui/react/tooltip';
import type * as React from 'react';

import { cn } from '~/lib/utils';

export const TooltipProvider = BaseTooltip.Provider;
export const TooltipTrigger = BaseTooltip.Trigger;
export const TooltipPortal = BaseTooltip.Portal;

export function TooltipPositioner({
  className,
  sideOffset = 5,
  ...props
}: React.ComponentProps<typeof BaseTooltip.Positioner>) {
  return (
    <BaseTooltip.Positioner
      sideOffset={sideOffset}
      className={cn('z-[1100]', className)}
      {...props}
    />
  );
}

export function TooltipPopup({
  className,
  ...props
}: React.ComponentProps<typeof BaseTooltip.Popup>) {
  return (
    <BaseTooltip.Popup
      className={cn(
        'pointer-events-none px-2 py-1 text-[85%] leading-snug whitespace-nowrap rounded bg-tooltip-bg text-foreground border border-tooltip-border shadow-[2px_2px_10px_hsla(0,0%,0%,0.1)] transition-[opacity,scale] duration-150 ease-out data-starting-style:opacity-0 data-starting-style:scale-95 data-ending-style:opacity-0 data-ending-style:scale-95 data-instant:transition-none motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  );
}

export function Tooltip({
  label,
  children,
  'aria-label': ariaLabel,
}: {
  label: React.ReactNode;
  children: React.ReactElement;
  'aria-label'?: string;
}) {
  return (
    <BaseTooltip.Root>
      <TooltipTrigger render={children} />
      <TooltipPortal>
        <TooltipPositioner sideOffset={5}>
          <TooltipPopup aria-label={ariaLabel}>{label}</TooltipPopup>
        </TooltipPositioner>
      </TooltipPortal>
    </BaseTooltip.Root>
  );
}
