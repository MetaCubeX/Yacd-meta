import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible';
import * as React from 'react';

import { cn } from '~/lib/utils';

export const CollapsibleTrigger = BaseCollapsible.Trigger;

export function CollapsiblePanel({
  className,
  ...props
}: React.ComponentProps<typeof BaseCollapsible.Panel>) {
  return (
    <BaseCollapsible.Panel
      className={cn(
        'overflow-hidden h-[var(--collapsible-panel-height)] opacity-100 transition-[height,opacity] duration-[260ms] ease-out data-starting-style:h-0 data-starting-style:opacity-0 data-ending-style:h-0 data-ending-style:opacity-0 motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  );
}

const Collapsible = React.memo(function Collapsible({
  children,
  isOpen,
}: {
  children: React.ReactNode;
  isOpen: boolean;
}) {
  return (
    <BaseCollapsible.Root open={isOpen}>
      <CollapsiblePanel>{children}</CollapsiblePanel>
    </BaseCollapsible.Root>
  );
});

export default Collapsible;
