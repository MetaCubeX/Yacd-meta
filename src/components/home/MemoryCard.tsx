import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { Skeleton, SkeletonText } from '~/components/shared/Skeleton';
import prettyBytes from '~/misc/pretty-bytes';
import { useMemoryStream, useRulesCount } from '~/modules/home/hooks';
import { formatClockTime, formatCount, splitBytes } from '~/modules/home/utils';
import { ClashAPIConfig } from '~/types';

import MemoryChart, { type MemoryHoverSample } from './MemoryChart';

const { useState } = React;

type Props = {
  apiConfig: ClashAPIConfig;
  selectedChartStyleIndex: number;
};

export default function MemoryCard({ apiConfig, selectedChartStyleIndex }: Props) {
  const { t } = useTranslation();
  const { stream, latest, peak, isLoading } = useMemoryStream(apiConfig);
  const rulesCount = useRulesCount(apiConfig);
  const [hovered, setHovered] = useState<MemoryHoverSample | null>(null);

  const { value, unit } = splitBytes(hovered ? hovered.inuse : latest);

  return (
    <section className="flex min-w-0 flex-col rounded-2xl border border-separator bg-card p-5 shadow-card">
      <h2 className="m-0 text-base font-bold text-foreground-strong">{t('Memory Usage')}</h2>
      <p className="mt-0.5 mb-0 text-[0.8125rem] tabular-nums text-muted-foreground">
        {hovered ? formatClockTime(hovered.time) : t('current_process_memory')}
      </p>
      <div className="mt-2.5 flex items-baseline gap-1.5 text-4xl leading-[1.1] font-extrabold tracking-[-0.02em] tabular-nums text-foreground-strong">
        {isLoading ? (
          <SkeletonText width={112} className="my-[0.1em]" />
        ) : (
          <>
            <span>{value}</span>
            <em className="text-sm font-semibold not-italic text-muted-foreground">{unit}</em>
          </>
        )}
      </div>
      <div className="mt-3 h-[108px]">
        {isLoading ? (
          <Skeleton height="100%" radius={8} />
        ) : (
          <MemoryChart
            stream={stream}
            peak={peak}
            styleIndex={selectedChartStyleIndex}
            onHover={setHovered}
          />
        )}
      </div>
      <div className="mt-4 divide-y divide-separator border-t border-separator">
        <div className="flex items-center justify-between gap-3 py-2.5 text-[0.8125rem] text-muted-foreground">
          <span>{t('memory_peak')}</span>
          {isLoading ? (
            <SkeletonText width={56} />
          ) : (
            <span className="font-semibold tabular-nums text-foreground">{prettyBytes(peak)}</span>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 py-2.5 text-[0.8125rem] text-muted-foreground">
          <span>{t('rule_count')}</span>
          {rulesCount === undefined ? (
            <SkeletonText width={40} />
          ) : (
            <span className="font-semibold tabular-nums text-foreground">
              {formatCount(rulesCount)}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
