import type * as React from 'react';

import { Skeleton as UiSkeleton } from '~/components/ui/skeleton';
import { cn } from '~/lib/utils';

type Props = {
  width?: React.CSSProperties['width'];
  height?: React.CSSProperties['height'];
  radius?: React.CSSProperties['borderRadius'];
  className?: string;
};

export function Skeleton({ width, height, radius, className }: Props) {
  return <UiSkeleton className={className} style={{ width, height, borderRadius: radius }} />;
}

export function SkeletonText({ width, className }: { width?: Props['width']; className?: string }) {
  return <Skeleton width={width} className={cn('h-[0.9em] rounded', className)} />;
}
