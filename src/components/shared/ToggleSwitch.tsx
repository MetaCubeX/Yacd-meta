import React, { useCallback, useMemo } from 'react';

import { cn } from '~/lib/utils';

type Props = {
  options: Array<{ label: string; value: string }>;
  value: string;
  name: string;
  onChange: React.ChangeEventHandler<HTMLInputElement>;
};

function ToggleSwitch({ options, value, name, onChange }: Props) {
  const idxSelected = useMemo(() => options.map((o) => o.value).indexOf(value), [options, value]);

  const getPortionPercentage = useCallback(
    (idx: number) => {
      const w = Math.floor(100 / options.length);
      if (idx === options.length - 1) {
        return 100 - options.length * w + w;
      } else if (idx > -1) {
        return w;
      }
      return 0;
    },
    [options],
  );

  const sliderStyle = useMemo(() => {
    return {
      width: getPortionPercentage(idxSelected) + '%',
      left: idxSelected * getPortionPercentage(0) + '%',
    };
  }, [idxSelected, getPortionPercentage]);

  return (
    <div className="select-none rounded border border-[#525252] text-foreground bg-toggle-bg flex relative outline-none focus:border-ring">
      <div
        className="z-1 absolute block left-0 h-full transition-[left] duration-200 ease-out bg-toggle-selected"
        style={sliderStyle}
      />
      {options.map((o, idx) => {
        const id = `${name}-${o.label}`;
        return (
          <label
            htmlFor={id}
            key={id}
            className={cn(
              'z-2 relative flex items-center justify-center py-2.5 cursor-pointer',
              idx > 0 && 'border-l border-[#555]',
            )}
            style={{
              width: getPortionPercentage(idx) + '%',
            }}
          >
            <input
              id={id}
              name={name}
              type="radio"
              value={o.value}
              checked={value === o.value}
              onChange={onChange}
              className="absolute left-0 opacity-0"
            />
            <div>{o.label}</div>
          </label>
        );
      })}
    </div>
  );
}

export default React.memo(ToggleSwitch);
