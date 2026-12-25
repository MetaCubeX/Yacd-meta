import type * as React from 'react';

import { cn } from '~/lib/utils';

export type SegmentedOption<T extends string | number> = {
  value: T;
  label: React.ReactNode;
  title?: string;
};

type Props<T extends string | number> = {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label?: string;
  className?: string;
};

export function SegmentedControl<T extends string | number>({
  options,
  value,
  onChange,
  label,
  className,
}: Props<T>) {
  return (
    <div
      className={cn(
        'flex items-center gap-0.5 p-[3px] min-w-0 rounded-[10px] bg-secondary border border-border',
        className,
      )}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            title={o.title}
            className={cn(
              'flex-1 min-w-0 appearance-none border-0 bg-transparent text-muted-foreground font-sans text-[0.8rem] font-medium leading-none px-2.5 py-[7px] rounded-lg cursor-pointer whitespace-nowrap overflow-hidden text-ellipsis transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-1',
              selected
                ? 'bg-card text-foreground-strong shadow-segment'
                : 'hover:text-foreground hover:bg-accent',
            )}
            onClick={() => onChange(o.value)}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
