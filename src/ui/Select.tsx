import { Select as BaseSelect } from '@base-ui/react/select';
import { Check, ChevronsUpDown } from 'lucide-react';
import * as React from 'react';

import { cn } from '~/lib/utils';

type SelectChangeEvent = {
  target: { value: string };
};

type Props = {
  options: Array<readonly string[] | string[]>;
  selected: string | undefined;
  onChange?: (e: SelectChangeEvent) => void;
  className?: string;
  id?: string;
  name?: string;
  disabled?: boolean;
  required?: boolean;
  title?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
};

export default function Select({
  options,
  selected,
  onChange,
  className,
  id,
  name,
  disabled,
  required,
  title,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
}: Props) {
  const items = React.useMemo(
    () => options.map(([value, label]) => ({ value, label: label ?? value })),
    [options],
  );

  const handleValueChange = React.useCallback(
    (nextValue: string | null) => {
      if (nextValue === null || nextValue === selected) return;
      onChange?.({ target: { value: nextValue } });
    },
    [onChange, selected],
  );

  return (
    <BaseSelect.Root
      items={items}
      value={selected ?? ''}
      onValueChange={handleValueChange}
      id={id}
      name={name}
      disabled={disabled}
      required={required}
      modal={false}
    >
      <BaseSelect.Trigger
        title={title}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        className={cn(
          'inline-flex h-[38px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border bg-secondary pr-2.5 pl-3.5 text-left text-[0.95em] leading-normal text-foreground shadow-none transition-all duration-200 hover:border-ring hover:text-foreground-strong focus-visible:border-ring focus-visible:text-foreground-strong focus-visible:ring-3 focus-visible:ring-accent-soft focus-visible:outline-none data-[popup-open]:border-ring data-[popup-open]:text-foreground-strong data-[popup-open]:ring-3 data-[popup-open]:ring-accent-soft disabled:cursor-not-allowed disabled:opacity-50',
          className,
        )}
      >
        <BaseSelect.Value className="min-w-0 truncate" />
        <BaseSelect.Icon className="flex shrink-0 text-muted-foreground">
          <ChevronsUpDown size={14} strokeWidth={2} aria-hidden />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>

      <BaseSelect.Portal>
        <BaseSelect.Positioner
          sideOffset={6}
          collisionPadding={12}
          alignItemWithTrigger={false}
          className="z-50 outline-none"
        >
          <BaseSelect.Popup className="max-h-[min(60vh,360px)] min-w-[var(--anchor-width)] origin-[var(--transform-origin)] overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-1 text-foreground shadow-popover transition-[opacity,transform] duration-150 ease-out outline-none data-ending-style:-translate-y-1 data-ending-style:opacity-0 data-starting-style:-translate-y-1 data-starting-style:opacity-0 motion-reduce:transition-none">
            <BaseSelect.List className="flex flex-col gap-0.5">
              {items.map((item) => (
                <BaseSelect.Item
                  key={item.value}
                  value={item.value}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[0.85rem] text-foreground transition-colors duration-100 outline-none select-none data-[highlighted]:bg-accent data-[highlighted]:text-foreground-strong data-[selected]:bg-accent-soft data-[selected]:font-medium data-[selected]:text-accent-soft-foreground"
                >
                  <BaseSelect.ItemText className="truncate">{item.label}</BaseSelect.ItemText>
                  <BaseSelect.ItemIndicator className="inline-flex shrink-0 text-primary">
                    <Check size={14} strokeWidth={2.4} aria-hidden />
                  </BaseSelect.ItemIndicator>
                </BaseSelect.Item>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}
