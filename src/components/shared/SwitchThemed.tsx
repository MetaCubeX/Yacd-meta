import * as React from 'react';

import { Switch } from '~/components/ui/switch';

type Props = {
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
}: Props) {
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
