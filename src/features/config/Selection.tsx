import type * as React from 'react';

type SelectionProps = {
  OptionComponent: (...args: any[]) => any;
  optionPropsList: any[];
  selectedIndex: number;
  onChange: (value: string) => void;
};

export function Selection2({
  OptionComponent,
  optionPropsList,
  selectedIndex,
  onChange,
}: SelectionProps) {
  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    onChange(e.target.value);
  };
  return (
    <fieldset className="m-0 flex flex-row flex-wrap gap-2 border-0 p-0">
      {optionPropsList.map((props, idx) => {
        return (
          <label key={idx} className="cursor-pointer">
            <input
              type="radio"
              checked={selectedIndex === idx}
              name="selection"
              value={idx}
              aria-labelledby={'traffic chart type ' + idx}
              onChange={onInputChange}
              className="peer sr-only"
            />
            <div className="rounded-lg border border-border bg-secondary/60 transition-[border-color,background-color,box-shadow] duration-150 hover:border-ring/60 peer-focus-visible:border-ring peer-focus-visible:ring-3 peer-focus-visible:ring-accent-soft peer-checked:border-ring peer-checked:bg-accent-soft/40 peer-checked:shadow-segment">
              <OptionComponent {...props} />
            </div>
          </label>
        );
      })}
    </fieldset>
  );
}
