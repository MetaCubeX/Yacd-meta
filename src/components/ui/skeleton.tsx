import type * as React from 'react';

import { cn } from '~/lib/utils';

export function Skeleton({ className, ...props }: React.ComponentProps<'span'>) {
  return (
    <span
      className={cn(
        'block shrink-0 max-w-full rounded-md bg-separator animate-pulse motion-reduce:animate-none',
        className,
      )}
      aria-hidden
      {...props}
    />
  );
}
