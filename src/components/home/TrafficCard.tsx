import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { Skeleton, SkeletonText } from '~/components/shared/Skeleton';
import { chartStyles } from '~/misc/chart';
import { CHART_WINDOW, useTrafficStream } from '~/modules/home/hooks';
import { formatClockTime, splitTrafficRate } from '~/modules/home/utils';
import { ClashAPIConfig } from '~/types';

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
    <div className="flex min-w-[104px] flex-col items-start md:items-end">
      <span className="flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground">
        <span
          className="inline-block size-2 shrink-0 rounded-full"
          style={{ backgroundColor: color }}
        />
        {label}
      </span>
      <span className="mt-1 flex items-baseline gap-1 text-2xl font-extrabold tracking-[-0.02em] tabular-nums text-foreground-strong">
        {isLoading ? (
          <SkeletonText width={88} className="my-[0.15em]" />
        ) : (
          <>
            <span>{value}</span>
            <em className="text-sm font-semibold not-italic text-muted-foreground">{unit}</em>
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
    <section className="flex min-w-0 flex-col rounded-2xl border border-separator bg-card p-5 shadow-card md:col-span-2">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="m-0 text-base font-bold text-foreground-strong">
            {t('realtime_traffic')}
          </h2>
          <div className="mt-0.5 flex items-center gap-2">
            <p className="m-0 text-[0.8125rem] tabular-nums text-muted-foreground">
              {hovered
                ? formatClockTime(hovered.time)
                : t('last_n_seconds', { seconds: CHART_WINDOW })}
            </p>
            {!isFollowingLive && (
              <button
                type="button"
                className="cursor-pointer rounded-md border border-transparent bg-accent-soft px-[7px] py-[1px] text-xs leading-normal font-semibold text-accent-soft-foreground hover:brightness-106"
                onClick={handleBackToLive}
              >
                {t('back_to_live')}
              </button>
            )}
          </div>
        </div>
        <div className="flex gap-7">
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
      <div className="mt-3.5 h-[236px]">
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
