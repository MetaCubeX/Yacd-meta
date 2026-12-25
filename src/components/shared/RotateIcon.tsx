import { RotateCw } from 'lucide-react';

import { cn } from '~/lib/utils';

export function RotateIcon({ isRotating }: { isRotating: boolean }) {
  return (
    <span className={cn('inline-flex', isRotating && 'animate-[spin_3s_linear_infinite]')}>
      <RotateCw width={16} />
    </span>
  );
}
