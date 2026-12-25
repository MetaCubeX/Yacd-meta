import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { SkeletonText } from '~/components/shared/Skeleton';
import { cn } from '~/lib/utils';
import prettyBytes from '~/misc/pretty-bytes';

/** prettyBytes 的输出拆成数值和单位，便于两者用不同字号 */
function splitBytes(n: number): [string, string] {
  const [value, unit] = prettyBytes(n).split(' ');
  return [value, unit];
}

type Props = {
  isLoading: boolean;
  activeCount: number;
  downloadSpeed: number;
  uploadSpeed: number;
  downloadTotal: number;
  uploadTotal: number;
};

const valueBaseClass =
  'text-[1.35rem] font-semibold tracking-[-0.02em] tabular-nums text-foreground-strong max-[768px]:text-[0.95rem]';

function Stat({
  label,
  value,
  unit,
  hint,
  tone,
  isLoading,
}: {
  label: string;
  value: string;
  unit: string;
  hint?: string;
  tone?: 'download' | 'upload';
  isLoading: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 py-[13px] px-[15px] rounded-[14px] bg-card border border-border shadow-card min-w-0 max-[768px]:gap-px max-[768px]:py-[7px] max-[768px]:px-2 max-[768px]:rounded-[10px] max-[768px]:shadow-none">
      <span className="text-[0.72rem] tracking-[0.02em] text-muted-foreground truncate max-[768px]:text-[0.62rem]">
        {label}
      </span>
      <div className="flex items-baseline gap-[5px] min-w-0">
        {isLoading ? (
          <SkeletonText width={64} className={valueBaseClass} />
        ) : (
          <>
            <span
              className={cn(
                valueBaseClass,
                tone === 'download' && 'text-success',
                tone === 'upload' && 'text-primary',
              )}
            >
              {value}
            </span>
            <span className="text-[0.72rem] text-muted-foreground max-[768px]:text-[0.6rem]">
              {unit}
            </span>
          </>
        )}
      </div>
      {/* 空 hint 也占位，四张卡片高度才对齐 */}
      <span className="text-[0.7rem] text-muted-foreground opacity-80 min-h-[1em] truncate max-[768px]:hidden">
        {isLoading ? '' : (hint ?? '')}
      </span>
    </div>
  );
}

export function ConnectionStats({
  isLoading,
  activeCount,
  downloadSpeed,
  uploadSpeed,
  downloadTotal,
  uploadTotal,
}: Props) {
  const { t } = useTranslation();

  const [dlValue, dlUnit] = splitBytes(downloadSpeed);
  const [ulValue, ulUnit] = splitBytes(uploadSpeed);
  const [totalValue, totalUnit] = splitBytes(downloadTotal + uploadTotal);

  return (
    <div className="grid grid-cols-4 gap-3 pt-4 px-8 max-[1024px]:pt-3 max-[1024px]:px-4 max-[768px]:gap-1.5 max-[768px]:pt-2 max-[768px]:px-3">
      <Stat
        label={t('Active Connections')}
        value={String(activeCount)}
        unit={t('conn_unit')}
        isLoading={isLoading}
      />
      <Stat
        label={t('c_dl_speed')}
        value={dlValue}
        unit={`${dlUnit}/s`}
        tone="download"
        isLoading={isLoading}
      />
      <Stat
        label={t('c_ul_speed')}
        value={ulValue}
        unit={`${ulUnit}/s`}
        tone="upload"
        isLoading={isLoading}
      />
      <Stat
        isLoading={isLoading}
        label={t('total_traffic')}
        value={totalValue}
        unit={totalUnit}
        hint={`↓ ${prettyBytes(downloadTotal)} · ↑ ${prettyBytes(uploadTotal)}`}
      />
    </div>
  );
}
