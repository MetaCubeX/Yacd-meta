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
      data-collapse-panel=""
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
  skipTransitionKey,
}: {
  children: React.ReactNode;
  isOpen: boolean;
  /** Incrementing this in the same commit as `isOpen` skips height measurement and transition. */
  skipTransitionKey?: number;
}) {
  // Remounting BaseCollapsible.Root with the target `open` state avoids Base UI's
  // per-panel scrollHeight measurement and height transition during bulk toggles,
  // while keeping subsequent single-card toggles animated.
  const [prev, setPrev] = React.useState({ isOpen, skipTransitionKey, resetKey: 0 });
  let resetKey = prev.resetKey;
  if (prev.isOpen !== isOpen || prev.skipTransitionKey !== skipTransitionKey) {
    const shouldSkip = prev.isOpen !== isOpen && prev.skipTransitionKey !== skipTransitionKey;
    resetKey = shouldSkip ? prev.resetKey + 1 : prev.resetKey;
    setPrev({ isOpen, skipTransitionKey, resetKey });
  }

  return (
    <BaseCollapsible.Root key={resetKey} open={isOpen}>
      <CollapsiblePanel>{children}</CollapsiblePanel>
    </BaseCollapsible.Root>
  );
});

export default Collapsible;
