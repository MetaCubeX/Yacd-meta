import { Search } from 'lucide-react';
import type * as React from 'react';

import { useSlidingIndicator } from '~/lib/hooks';
import { cn } from '~/lib/utils';

import { Skeleton } from './Skeleton';

export function PageHeader({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <header
      className={cn(
        'sticky top-0 z-10 flex items-center gap-3 px-8 pt-5 pb-[15px] bg-chrome backdrop-saturate-[180%] backdrop-blur-[20px] border-b border-chrome-border max-[1024px]:flex-wrap max-[1024px]:px-4 max-[1024px]:pt-4 max-[1024px]:pb-3 max-[768px]:gap-2 max-[768px]:px-3 max-[768px]:py-2.5 max-[768px]:bg-background max-[768px]:backdrop-blur-none max-[768px]:backdrop-saturate-100',
        className,
      )}
    >
      {children}
    </header>
  );
}

export function HeaderTitle({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="m-0 text-[1.6rem] font-bold leading-[1.2] tracking-[-0.01em] text-foreground-strong whitespace-nowrap max-[1024px]:text-[1.35rem] max-[768px]:text-[1.1rem]">
      {children}
    </h1>
  );
}

export function HeaderRowBreak({ className }: { className?: string }) {
  return (
    <span
      className={cn('hidden max-[768px]:block max-[768px]:basis-full max-[768px]:h-0', className)}
      aria-hidden
    />
  );
}

export function HeaderTabs({
  label,
  children,
  className,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  const { containerRef, indicatorRef } = useSlidingIndicator('[aria-selected="true"]');
  return (
    <div
      className={cn(
        'relative flex items-center gap-0.5 p-1 rounded-xl bg-secondary shrink-0 max-[768px]:p-0 max-[768px]:gap-1 max-[768px]:bg-transparent',
        className,
      )}
      role="tablist"
      aria-label={label}
      ref={containerRef}
    >
      <div
        className="pointer-events-none absolute top-0 left-0 z-0 box-border opacity-0 will-change-transform rounded-[9px] bg-card shadow-segment max-[768px]:border max-[768px]:border-border data-[animate=true]:transition-[transform,width,height] data-[animate=true]:duration-[280ms] data-[animate=true]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:data-[animate=true]:transition-none"
        ref={indicatorRef}
        aria-hidden="true"
      />
      {children}
    </div>
  );
}

function formatQty(n: number) {
  return n < 1000 ? String(n) : '999+';
}

export function HeaderTab({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count?: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className={cn(
        'relative z-1 inline-flex items-center gap-[7px] appearance-none border-0 bg-transparent font-sans text-[0.88rem] font-medium px-3.5 py-[7px] rounded-[9px] cursor-pointer whitespace-nowrap transition-[background-color,color] duration-150 motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-1 max-[768px]:gap-[5px] max-[768px]:px-2.5 max-[768px]:py-[5px] max-[768px]:text-[0.8rem]',
        active
          ? 'text-foreground-strong'
          : 'text-muted-foreground hover:text-foreground hover:bg-accent',
      )}
      onClick={onClick}
    >
      {label}
      {typeof count === 'number' ? (
        <span className="font-mono text-[0.72rem] font-medium text-muted-foreground max-[400px]:hidden">
          {formatQty(count)}
        </span>
      ) : null}
    </button>
  );
}

const searchContainerClass =
  'relative flex items-center flex-[1_1_240px] min-w-[160px] max-w-[340px] ml-auto max-[1024px]:basis-full max-[1024px]:min-w-0 max-[1024px]:max-w-none max-[1024px]:ml-0 [&_input]:w-full [&_input]:h-[38px] [&_input]:pl-[38px] [&_input]:pr-3 [&_input]:rounded-[10px] [&_input]:border [&_input]:border-border [&_input]:bg-secondary [&_input]:shadow-none [&_input]:text-foreground [&_input]:font-sans [&_input]:text-[0.85rem] [&_input]:outline-none [&_input]:appearance-none [&_input]:placeholder:text-muted-foreground [&_input]:placeholder:opacity-75 [&_input]:focus:border-ring [&_input]:focus:ring-0 [&_input]:focus:shadow-none max-[768px]:[&_input]:h-[34px] max-[768px]:[&_input]:pl-[34px] max-[768px]:[&_input]:text-[0.8rem] max-[768px]:[&_input]:bg-card';

export function HeaderSearch({
  placeholder,
  value,
  onChange,
  children,
  className,
}: {
  placeholder?: string;
  value?: string;
  onChange?: (value: string) => void;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn(searchContainerClass, className)}>
      <Search
        size={15}
        className="absolute left-[13px] text-muted-foreground pointer-events-none max-[768px]:left-[11px]"
        aria-hidden
      />
      {children ?? (
        <input
          type="text"
          name="filter"
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          onChange={(e) => onChange?.(e.target.value)}
        />
      )}
    </div>
  );
}

export function HeaderActions({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex items-center gap-2 shrink-0 max-[1024px]:ml-auto max-[768px]:gap-1.5',
        className,
      )}
    >
      {children}
    </div>
  );
}

type ButtonVariant = 'ghost' | 'ghost-danger' | 'primary' | 'danger' | 'paused';

const variantClass: Record<ButtonVariant, string> = {
  ghost: 'bg-card border-border text-foreground hover:border-primary hover:text-primary',
  'ghost-danger':
    'bg-card border-border text-muted-foreground hover:border-destructive hover:text-destructive hover:bg-destructive-soft',
  primary: 'bg-primary text-white hover:not-disabled:brightness-108 disabled:cursor-default',
  danger: 'bg-destructive text-white hover:brightness-108',
  paused: 'bg-warn-soft text-warn border-transparent',
};

export function HeaderButton({
  variant = 'ghost',
  icon,
  label,
  title,
  busy,
  disabled,
  onClick,
}: {
  variant?: ButtonVariant;
  icon: React.ReactNode;
  label: string;
  title?: string;
  busy?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center appearance-none size-[38px] p-0 rounded-[10px] border border-transparent cursor-pointer transition-[background-color,border-color,color,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 max-[768px]:size-[34px]',
        variantClass[variant],
        busy && 'opacity-75',
      )}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={title ?? label}
    >
      {icon}
    </button>
  );
}

export function HeaderIconButton({
  icon,
  label,
  active,
  expanded,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  active?: boolean;
  expanded?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center appearance-none size-[38px] rounded-[10px] border cursor-pointer transition-[background-color,border-color,color] duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 max-[768px]:size-[34px]',
        active
          ? 'bg-primary border-primary text-white hover:text-white'
          : 'border-border bg-card text-muted-foreground hover:border-primary hover:text-primary',
      )}
      onClick={onClick}
      aria-label={label}
      aria-expanded={expanded}
      title={label}
    >
      {icon}
    </button>
  );
}

export function PageHeaderSkeleton({
  title,
  actionCount,
  searchClassName,
  actionsClassName,
}: {
  title: string;
  actionCount: number;
  searchClassName?: string;
  actionsClassName?: string;
}) {
  return (
    <PageHeader>
      <HeaderTitle>{title}</HeaderTitle>
      <Skeleton className="w-[180px] h-10 rounded-xl max-[768px]:w-[140px] max-[768px]:h-[30px] max-[768px]:rounded-[9px]" />
      <div className={cn(searchContainerClass, searchClassName)}>
        <Skeleton className="w-full h-[38px] rounded-[10px] max-[768px]:h-[34px]" />
      </div>
      {actionCount > 0 ? (
        <HeaderActions className={actionsClassName}>
          {Array.from({ length: actionCount }, (_, i) => (
            <Skeleton key={i} className="size-[38px] rounded-[10px] max-[768px]:size-[34px]" />
          ))}
        </HeaderActions>
      ) : null}
    </PageHeader>
  );
}

export const headerSelectClass =
  'h-[38px] w-auto shrink-0 rounded-[10px] border-border bg-secondary shadow-none text-[0.85rem] max-[768px]:h-[34px] max-[768px]:text-[0.8rem] max-[768px]:bg-card';

export const headerSearchInlineClass =
  'max-[768px]:flex-1 max-[768px]:basis-auto max-[768px]:min-w-0';
