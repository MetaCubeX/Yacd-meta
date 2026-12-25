import { cva, type VariantProps } from 'class-variance-authority';
import type * as React from 'react';

import { cn } from '~/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 whitespace-nowrap border font-medium cursor-pointer select-none appearance-none transition-[color,background-color,border-color,box-shadow,filter,opacity] duration-150 focus-visible:outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-accent-soft disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-foreground border-transparent hover:brightness-108',
        outline: 'bg-card text-foreground border-border hover:border-primary hover:text-primary',
        ghost:
          'bg-transparent text-foreground border-transparent hover:bg-accent hover:text-primary',
        secondary: 'bg-secondary text-secondary-foreground border-border hover:bg-accent',
        destructive:
          'bg-destructive text-destructive-foreground border-transparent hover:brightness-108',
      },
      size: {
        default: 'h-9 px-3.5 text-sm rounded-[10px]',
        sm: 'h-8 px-2.5 text-xs rounded-lg',
        lg: 'h-10 px-5 text-sm rounded-xl',
        icon: 'size-9 p-0 rounded-[10px]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
);

export type ButtonProps = React.ComponentProps<'button'> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return <button className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
