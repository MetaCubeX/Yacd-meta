import * as React from 'react';

import { Collapsible as BaseCollapsible, CollapsiblePanel } from '~/components/ui/collapsible';

const Collapsible = React.memo(function Collapsible({
  children,
  isOpen,
}: {
  children: React.ReactNode;
  isOpen: boolean;
}) {
  return (
    <BaseCollapsible open={isOpen}>
      <CollapsiblePanel>{children}</CollapsiblePanel>
    </BaseCollapsible>
  );
});

export default Collapsible;
