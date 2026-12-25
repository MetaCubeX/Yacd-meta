import type * as React from 'react';

import { cn } from '~/lib/utils';

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return (
    <input
      className={cn(
        'appearance-none inline-block w-full h-[35px] px-[15px] rounded-lg border border-border bg-secondary text-foreground text-[small] outline-none box-border transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground placeholder:opacity-75 focus:border-ring focus:ring-3 focus:ring-accent-soft disabled:cursor-not-allowed disabled:opacity-50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        className,
      )}
      {...props}
    />
  );
}
