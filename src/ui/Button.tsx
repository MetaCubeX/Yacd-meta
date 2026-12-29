import * as React from 'react';

import { cn } from '~/lib/utils';

const { forwardRef, useCallback } = React;

export function LoadingDot() {
  return <span className="yacd-loading-dot" />;
}

type ButtonInternalProps = {
  children?: React.ReactNode;
  label?: string;
  text?: string;
  start?: React.ReactNode | (() => React.ReactNode);
};

type ButtonProps = {
  isLoading?: boolean;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => unknown;
  disabled?: boolean;
  kind?: 'primary' | 'minimal';
  className?: string;
  title?: string;
} & ButtonInternalProps;

function Button(props: ButtonProps, ref: React.Ref<HTMLButtonElement>) {
  const {
    onClick,
    disabled = false,
    isLoading,
    kind = 'primary',
    className,
    children,
    label,
    text,
    start,
    ...restProps
  } = props;
  const internalProps = { children, label, text, start };
  const internalOnClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (isLoading) return;
      onClick && onClick(e);
    },
    [isLoading, onClick],
  );
  const btnClassName = cn(
    'appearance-none outline-none select-none relative cursor-pointer inline-flex items-center justify-center rounded-full border text-[0.75em] px-[7px] py-1 min-[30em]:text-[small] min-[30em]:px-3 min-[30em]:py-1.5 transition-[color,background-color,border-color,box-shadow] duration-200 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-accent-soft disabled:opacity-50',
    kind === 'minimal'
      ? 'border-transparent bg-transparent text-foreground hover:not-disabled:text-primary hover:not-disabled:bg-accent hover:not-disabled:border-transparent'
      : 'text-foreground bg-card border-border hover:not-disabled:text-primary hover:not-disabled:border-primary',
    className,
  );
  return (
    <button
      className={btnClassName}
      ref={ref}
      onClick={internalOnClick}
      disabled={disabled}
      {...restProps}
    >
      {isLoading ? (
        <>
          <span className="inline-flex opacity-0">
            <ButtonInternal {...internalProps} />
          </span>
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 inline-flex">
            <LoadingDot />
          </span>
        </>
      ) : (
        <ButtonInternal {...internalProps} />
      )}
    </button>
  );
}

function ButtonInternal({ children, label, text, start }: ButtonInternalProps) {
  return (
    <div className="flex items-center justify-center gap-x-1">
      {start && (
        <span className="inline-flex items-center justify-center">
          {typeof start === 'function' ? start() : start}
        </span>
      )}
      {children || label || text}
    </div>
  );
}

export default forwardRef(Button);
