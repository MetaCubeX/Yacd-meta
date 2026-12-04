import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { Skeleton, SkeletonText } from '~/components/shared/Skeleton';
import prettyBytes from '~/misc/pretty-bytes';
import { useMemoryStream, useRulesCount } from '~/modules/home/hooks';
import { formatClockTime, formatCount, splitBytes } from '~/modules/home/utils';
import { ClashAPIConfig } from '~/types';

import s from './Home.module.scss';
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
    <section className={s.card}>
      <h2 className={s.cardTitle}>{t('Memory Usage')}</h2>
      <p className={s.cardSubtitle}>
        {hovered ? formatClockTime(hovered.time) : t('current_process_memory')}
      </p>
      <div className={s.value}>
        {isLoading ? (
          <SkeletonText width={112} className={s.valueSkeleton} />
        ) : (
          <>
            <span>{value}</span>
            <em className={s.unit}>{unit}</em>
          </>
        )}
      </div>
      <div className={s.memoryChart}>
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
      <div className={s.metaRows}>
        <div className={s.metaRow}>
          <span>{t('memory_peak')}</span>
          {isLoading ? (
            <SkeletonText width={56} />
          ) : (
            <span className={s.metaValue}>{prettyBytes(peak)}</span>
          )}
        </div>
        <div className={s.metaRow}>
          <span>{t('rule_count')}</span>
          {rulesCount === undefined ? (
            <SkeletonText width={40} />
          ) : (
            <span className={s.metaValue}>{formatCount(rulesCount)}</span>
          )}
        </div>
      </div>
    </section>
  );
}
