import type * as React from 'react';

import {
  Tooltip as BaseTooltip,
  TooltipPopup,
  TooltipPortal,
  TooltipPositioner,
  TooltipTrigger,
} from '~/components/ui/tooltip';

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
    <BaseTooltip>
      <TooltipTrigger render={children} />
      <TooltipPortal>
        <TooltipPositioner sideOffset={5}>
          <TooltipPopup aria-label={ariaLabel}>{label}</TooltipPopup>
        </TooltipPositioner>
      </TooltipPortal>
    </BaseTooltip>
  );
}
