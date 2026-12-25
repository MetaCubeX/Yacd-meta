import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import type * as React from 'react';

import { cn } from '~/lib/utils';

export function Tabs({ className, ...props }: React.ComponentProps<typeof BaseTabs.Root>) {
  return <BaseTabs.Root className={cn(className)} {...props} />;
}

export function TabsList({ className, ...props }: React.ComponentProps<typeof BaseTabs.List>) {
  return (
    <BaseTabs.List
      className={cn(
        'relative inline-flex items-center gap-0.5 p-1 rounded-xl bg-secondary',
        className,
      )}
      {...props}
    />
  );
}

export function TabsTab({ className, ...props }: React.ComponentProps<typeof BaseTabs.Tab>) {
  return (
    <BaseTabs.Tab
      className={cn(
        'relative z-1 inline-flex items-center justify-center gap-1.5 appearance-none border-0 bg-transparent font-medium text-sm text-muted-foreground px-3.5 py-1.5 rounded-[9px] cursor-pointer whitespace-nowrap transition-colors duration-150 hover:not-data-active:text-foreground hover:not-data-active:bg-accent data-active:text-foreground-strong focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-1 disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
}

export function TabsIndicator({
  className,
  ...props
}: React.ComponentProps<typeof BaseTabs.Indicator>) {
  return (
    <BaseTabs.Indicator
      className={cn(
        'pointer-events-none absolute top-0 left-0 z-0 rounded-[9px] bg-card shadow-segment translate-x-[var(--active-tab-left)] translate-y-[var(--active-tab-top)] w-[var(--active-tab-width)] h-[var(--active-tab-height)] transition-[transform,width,height] duration-[280ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
        className,
      )}
      {...props}
    />
  );
}

export function TabsPanel({ className, ...props }: React.ComponentProps<typeof BaseTabs.Panel>) {
  return <BaseTabs.Panel className={cn('outline-none', className)} {...props} />;
}
