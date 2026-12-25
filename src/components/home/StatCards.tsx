import { useTranslation } from 'react-i18next';

import { SkeletonText } from '~/components/shared/Skeleton';
import { chartStyles } from '~/misc/chart';
import { useConnectionSummary } from '~/modules/home/hooks';
import { formatCount, splitBytes } from '~/modules/home/utils';
import { ClashAPIConfig } from '~/types';

type Props = {
  apiConfig: ClashAPIConfig;
  selectedChartStyleIndex: number;
};

type StatCardProps = {
  label: string;
  value: string;
  unit: string;
  meta: string;
  dotColor: string;
  isLoading: boolean;
};

function StatCard({ label, value, unit, meta, dotColor, isLoading }: StatCardProps) {
  return (
    <section className="flex min-w-0 flex-col rounded-2xl border border-separator bg-card p-5 shadow-card">
      <span className="text-[0.8125rem] font-medium text-muted-foreground">{label}</span>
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
      <div className="mt-3.5 flex items-center gap-2 text-[0.8125rem] tabular-nums text-muted-foreground">
        <span
          className="inline-block size-2 shrink-0 rounded-full"
          style={{ backgroundColor: dotColor }}
        />
        <span>{meta}</span>
      </div>
    </section>
  );
}

export default function StatCards({ apiConfig, selectedChartStyleIndex }: Props) {
  const { t } = useTranslation();
  const { isLoading, upTotal, dlTotal, connNumber, tcpNumber, udpNumber } =
    useConnectionSummary(apiConfig);
  const style = chartStyles[selectedChartStyleIndex] || chartStyles[0];

  const dl = splitBytes(dlTotal);
  const up = splitBytes(upTotal);

  return (
    <>
      <StatCard
        label={t('Download Total')}
        value={dl.value}
        unit={dl.unit}
        meta={t('since_core_start')}
        dotColor={style.down.borderColor}
        isLoading={isLoading}
      />
      <StatCard
        label={t('Upload Total')}
        value={up.value}
        unit={up.unit}
        meta={t('since_core_start')}
        dotColor={style.up.borderColor}
        isLoading={isLoading}
      />
      <StatCard
        label={t('Active Connections')}
        value={formatCount(connNumber)}
        unit={t('conn_unit')}
        meta={isLoading ? '' : `TCP ${formatCount(tcpNumber)} · UDP ${formatCount(udpNumber)}`}
        dotColor="#22c55e"
        isLoading={isLoading}
      />
    </>
  );
}
