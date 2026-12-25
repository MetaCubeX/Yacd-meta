import type { PrimitiveAtom } from 'jotai';

import { useTextInput } from '~/hooks/useTextInput';

export function TextFilter(props: { textAtom: PrimitiveAtom<string>; placeholder?: string }) {
  const [onChange, text] = useTextInput(props.textAtom);
  return (
    <input
      className="appearance-none bg-input-bg rounded-lg border border-transparent box-border text-foreground inline-block text-[0.95em] outline-none px-4 transition-all duration-200 w-full h-10 shadow-[0_2px_6px_rgba(0,0,0,0.06)] placeholder:text-muted-foreground placeholder:opacity-60 focus:border-ring focus:ring-3 focus:ring-accent-soft"
      type="text"
      value={text}
      onChange={onChange}
      placeholder={props.placeholder}
    />
  );
}
