import * as React from 'react';

import { Input as UiInput } from '~/components/ui/input';

const { useState, useRef, useEffect, useCallback } = React;

export default function Input(props: React.ComponentProps<'input'>) {
  return <UiInput {...props} />;
}

export function SelfControlledInput({
  value,
  className,
  ...restProps
}: React.InputHTMLAttributes<HTMLInputElement>) {
  const [internalValue, setInternalValue] = useState(value);
  const refValue = useRef(value);
  useEffect(() => {
    if (refValue.current !== value) {
      setInternalValue(value);
    }
    refValue.current = value;
  }, [value]);
  const onChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => setInternalValue(e.target.value),
    [],
  );

  return <UiInput className={className} value={internalValue} onChange={onChange} {...restProps} />;
}
