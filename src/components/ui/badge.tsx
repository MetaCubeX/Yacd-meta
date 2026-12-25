import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '~/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap border border-transparent',
  {
    variants: {
      variant: {
        default: 'bg-badge text-badge-foreground',
        primary: 'bg-accent-soft text-accent-soft-foreground',
        success: 'bg-success-soft text-success',
        destructive: 'bg-destructive-soft text-destructive',
        warn: 'bg-warn-soft text-warn',
        udp: 'bg-udp-soft text-udp',
        outline: 'bg-transparent border-border text-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export type BadgeProps = React.ComponentProps<'span'> & VariantProps<typeof badgeVariants>;

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
