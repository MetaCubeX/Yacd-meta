import type * as React from 'react';

import { cn } from '~/lib/utils';

type Props = {
  options: Array<string[]>;
  selected: string | undefined;
} & React.SelectHTMLAttributes<HTMLSelectElement>;

export default function Select({ options, selected, onChange, className, ...props }: Props) {
  return (
    <select
      className={cn(
        'yacd-select h-[38px] leading-normal w-full text-[0.95em] pl-3.5 pr-[34px] appearance-none bg-secondary text-foreground rounded-lg border border-border shadow-none transition-all duration-200 hover:border-ring hover:text-foreground-strong focus:border-ring focus:text-foreground-strong focus:outline-none focus:ring-3 focus:ring-accent-soft',
        className,
      )}
      value={selected ?? ''}
      onChange={onChange}
      {...props}
    >
      {options.map(([value, name]) => (
        <option key={value} value={value}>
          {name}
        </option>
      ))}
    </select>
  );
}
