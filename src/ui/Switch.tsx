import { Switch as BaseSwitch } from '@base-ui/react/switch';
import type * as React from 'react';

import { cn } from '~/lib/utils';

export type SwitchProps = React.ComponentProps<typeof BaseSwitch.Root> & {
  size?: 'default' | 'sm';
};

export function Switch({ className, size = 'default', ...props }: SwitchProps) {
  const isSm = size === 'sm';
  return (
    <BaseSwitch.Root
      className={cn(
        'relative inline-flex shrink-0 items-center p-0 border-0 rounded-full bg-toggle-bg cursor-pointer transition-colors duration-200 ease-out [-webkit-tap-highlight-color:transparent] data-checked:bg-primary focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent-soft data-disabled:opacity-50 data-disabled:cursor-not-allowed',
        isSm ? 'w-[34px] h-[20px]' : 'w-[44px] h-[28px]',
        className,
      )}
      {...props}
    >
      <BaseSwitch.Thumb
        className={cn(
          'pointer-events-none block rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.3)] transition-transform duration-200 ease-out will-change-transform translate-x-[2px]',
          isSm
            ? 'size-[16px] data-checked:translate-x-[16px]'
            : 'size-[24px] data-checked:translate-x-[18px]',
        )}
      />
    </BaseSwitch.Root>
  );
}

type SwitchThemedProps = {
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  name?: string;
  disabled?: boolean;
  size?: 'default' | 'mini';
};

export default function SwitchThemed({
  checked = false,
  onChange,
  name,
  disabled,
  size = 'default',
}: SwitchThemedProps) {
  return (
    <Switch
      checked={checked}
      onCheckedChange={onChange ? (next) => onChange(next) : undefined}
      name={name}
      disabled={disabled}
      size={size === 'mini' ? 'sm' : 'default'}
    />
  );
}
