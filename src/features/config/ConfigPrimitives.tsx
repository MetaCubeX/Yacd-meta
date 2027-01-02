import type * as React from 'react';

import { cn } from '~/lib/utils';
import SvgGithub from '~/ui/SvgGithub';

export const YACD_REPO_URL = 'https://github.com/MetaCubeX/Yacd-meta';

export function ConfigPaneHeader({
  title,
  description,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <h2 className="m-0 text-[1.15rem] font-bold leading-[1.25] tracking-[-0.01em] text-foreground-strong">
        {title}
      </h2>
      {description ? (
        <p className="mt-1 mb-0 text-[0.82rem] leading-[1.5] text-muted-foreground">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function ConfigGroup({
  title,
  description,
  children,
  className,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className="flex flex-col gap-2">
      {title || description ? (
        <div className="flex flex-wrap items-baseline justify-between gap-2 px-1">
          {title ? (
            <h3 className="m-0 text-[0.74rem] font-semibold tracking-[0.05em] uppercase text-muted-foreground">
              {title}
            </h3>
          ) : null}
          {description ? (
            <span className="text-[0.74rem] text-muted-foreground">{description}</span>
          ) : null}
        </div>
      ) : null}
      <div
        className={cn(
          'rounded-xl border border-border bg-card divide-y divide-separator overflow-hidden',
          className,
        )}
      >
        {children}
      </div>
    </section>
  );
}

export function ConfigRow({
  label,
  description,
  children,
  stackOnNarrow = true,
  align = 'center',
  className,
}: {
  label: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  stackOnNarrow?: boolean;
  align?: 'center' | 'start';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex justify-between gap-4 px-4 py-3.5 max-[768px]:px-3.5 max-[768px]:py-3',
        align === 'start' ? 'items-start' : 'items-center',
        stackOnNarrow && 'max-[560px]:flex-col max-[560px]:items-stretch max-[560px]:gap-2.5',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-[0.875rem] font-medium leading-[1.35] text-foreground">{label}</span>
        {description ? (
          <span className="text-[0.76rem] leading-[1.45] text-muted-foreground">{description}</span>
        ) : null}
      </div>
      <div
        className={cn(
          'flex shrink-0 items-center',
          stackOnNarrow && 'max-[560px]:w-full max-[560px]:justify-start',
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function VersionLine({
  version,
  link,
  className,
}: {
  version: string;
  link: string;
  className?: string;
}) {
  return (
    <div className={cn('inline-flex items-center gap-2', className)}>
      <span className="font-mono text-[0.84rem] text-foreground-strong tabular-nums">
        {version}
      </span>
      <a
        className="inline-flex items-center text-muted-foreground transition-colors hover:text-foreground-strong"
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="GitHub"
      >
        <SvgGithub size={16} />
      </a>
    </div>
  );
}
