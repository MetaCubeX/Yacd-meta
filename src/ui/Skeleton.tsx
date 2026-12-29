import type * as React from 'react';

import { cn } from '~/lib/utils';

type Props = {
  width?: React.CSSProperties['width'];
  height?: React.CSSProperties['height'];
  radius?: React.CSSProperties['borderRadius'];
  className?: string;
};

export function Skeleton({ width, height, radius, className }: Props) {
  return (
    <span
      className={cn(
        'block shrink-0 max-w-full rounded-md bg-separator animate-pulse motion-reduce:animate-none',
        className,
      )}
      style={{ width, height, borderRadius: radius }}
      aria-hidden
    />
  );
}

export function SkeletonText({ width, className }: { width?: Props['width']; className?: string }) {
  return <Skeleton width={width} className={cn('h-[0.9em] rounded', className)} />;
}
