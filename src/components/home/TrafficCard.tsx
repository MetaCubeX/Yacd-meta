import cx from 'clsx';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { Skeleton, SkeletonText } from '~/components/shared/Skeleton';
import { chartStyles } from '~/misc/chart';
import { CHART_WINDOW, useTrafficStream } from '~/modules/home/hooks';
import { formatClockTime, splitTrafficRate } from '~/modules/home/utils';
import { ClashAPIConfig } from '~/types';

import s from './Home.module.scss';
import TrafficChart, { type TrafficChartHandle, type TrafficHoverSample } from './TrafficChart';

const { useCallback, useRef, useState } = React;

type Props = {
  apiConfig: ClashAPIConfig;
  selectedChartStyleIndex: number;
};

function Legend({
  label,
  color,
  rate,
  isLoading,
}: {
  label: string;
  color: string;
  rate: number;
  isLoading: boolean;
}) {
  const { value, unit } = splitTrafficRate(rate);
  return (
    <div className={s.legendItem}>
      <span className={s.legendLabel}>
        <span className={s.dot} style={{ backgroundColor: color }} />
        {label}
      </span>
      <span className={s.legendValue}>
        {isLoading ? (
          <SkeletonText width={88} className={s.legendSkeleton} />
        ) : (
          <>
            <span>{value}</span>
            <em className={s.unit}>{unit}</em>
          </>
        )}
      </span>
    </div>
  );
}

export default function TrafficCard({ apiConfig, selectedChartStyleIndex }: Props) {
  const { t } = useTranslation();
  const { stream, latest, isLoading } = useTrafficStream(apiConfig);
  const style = chartStyles[selectedChartStyleIndex] || chartStyles[0];

  const [hovered, setHovered] = useState<TrafficHoverSample | null>(null);
  const [isFollowingLive, setIsFollowingLive] = useState(true);
  const chartHandleRef = useRef<TrafficChartHandle>(null);

  const handleBackToLive = useCallback(() => {
    chartHandleRef.current?.scrollToLive();
  }, []);

  const displayedDown = hovered ? hovered.down : (latest?.down ?? 0);
  const displayedUp = hovered ? hovered.up : (latest?.up ?? 0);

  return (
    <section className={cx(s.card, s.trafficCard)}>
      <div className={s.cardHead}>
        <div>
          <h2 className={s.cardTitle}>{t('realtime_traffic')}</h2>
          <div className={s.cardSubtitleRow}>
            <p className={s.cardSubtitle}>
              {hovered
                ? formatClockTime(hovered.time)
                : t('last_n_seconds', { seconds: CHART_WINDOW })}
            </p>
            {!isFollowingLive && (
              <button type="button" className={s.liveButton} onClick={handleBackToLive}>
                {t('back_to_live')}
              </button>
            )}
          </div>
        </div>
        <div className={s.legend}>
          <Legend
            label={t('Download')}
            color={style.down.borderColor}
            rate={displayedDown}
            isLoading={isLoading}
          />
          <Legend
            label={t('Upload')}
            color={style.up.borderColor}
            rate={displayedUp}
            isLoading={isLoading}
          />
        </div>
      </div>
      <div className={s.chart}>
        {isLoading ? (
          <Skeleton height="100%" radius={8} />
        ) : (
          <TrafficChart
            ref={chartHandleRef}
            stream={stream}
            styleIndex={selectedChartStyleIndex}
            onHover={setHovered}
            onFollowChange={setIsFollowingLive}
          />
        )}
      </div>
    </section>
  );
}
