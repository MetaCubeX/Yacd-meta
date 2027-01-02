import { ArrowDown, ArrowUp } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import prettyBytes from '~/lib/pretty-bytes';
import { cn } from '~/lib/utils';
import { SkeletonText } from '~/ui/Skeleton';

function splitBytes(n: number): [string, string] {
  const [value, unit] = prettyBytes(n).split(' ');
  return [value, unit];
}

type Props = {
  isLoading: boolean;
  tcpCount: number;
  udpCount: number;
  downloadSpeed: number;
  uploadSpeed: number;
  downloadTotal: number;
  uploadTotal: number;
};

const speedValueClass =
  'text-[0.95rem] font-semibold tracking-[-0.01em] tabular-nums max-[768px]:text-[0.82rem]';

function SpeedItem({
  direction,
  label,
  value,
  unit,
  isLoading,
}: {
  direction: 'download' | 'upload';
  label: string;
  value: string;
  unit: string;
  isLoading: boolean;
}) {
  const isDownload = direction === 'download';
  const colorClass = isDownload ? 'text-success' : 'text-primary';

  return (
    <div
      className={cn(
        'flex items-baseline gap-1 min-w-0',
        isDownload ? 'min-[769px]:min-w-[106px]' : 'min-[769px]:min-w-[98px]',
      )}
      title={label}
      aria-label={label}
    >
      <span className={cn('inline-flex items-center self-center shrink-0', colorClass)} aria-hidden>
        {isDownload ? (
          <ArrowDown size={14} strokeWidth={2.2} />
        ) : (
          <ArrowUp size={14} strokeWidth={2.2} />
        )}
      </span>
      {isLoading ? (
        <SkeletonText width={62} className={speedValueClass} />
      ) : (
        <>
          <span className={cn(speedValueClass, colorClass)}>{value}</span>
          <span className="text-[0.72rem] tabular-nums text-muted-foreground max-[768px]:text-[0.68rem]">
            {unit}/s
          </span>
        </>
      )}
    </div>
  );
}

function ProtocolBadge({
  label,
  count,
  dotClass,
  isLoading,
}: {
  label: string;
  count: number;
  dotClass: string;
  isLoading: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-badge text-[0.75rem] tabular-nums text-muted-foreground">
      <span className={cn('size-1.5 rounded-full shrink-0', dotClass)} aria-hidden />
      <span>{label}</span>
      {isLoading ? (
        <SkeletonText width={18} className="text-[0.75rem]" />
      ) : (
        <span className="font-medium text-foreground-strong">{count}</span>
      )}
    </span>
  );
}

export function ConnectionStats({
  isLoading,
  tcpCount,
  udpCount,
  downloadSpeed,
  uploadSpeed,
  downloadTotal,
  uploadTotal,
}: Props) {
  const { t } = useTranslation();

  const [dlValue, dlUnit] = splitBytes(downloadSpeed);
  const [ulValue, ulUnit] = splitBytes(uploadSpeed);
  const [totalValue, totalUnit] = splitBytes(downloadTotal + uploadTotal);
  const dlTotalText = prettyBytes(downloadTotal);
  const ulTotalText = prettyBytes(uploadTotal);

  return (
    <div className="pt-3 px-8 max-[1024px]:pt-2.5 max-[1024px]:px-4 max-[768px]:pt-2 max-[768px]:px-3">
      {/* Desktop: single compact metric strip */}
      <div className="hidden min-[769px]:flex items-center justify-between gap-4 min-h-[44px] px-4 py-2 rounded-xl bg-card border border-border">
        <div className="flex items-center gap-4 min-w-0">
          <div className="flex items-center gap-3.5 shrink-0">
            <SpeedItem
              direction="download"
              label={t('c_dl_speed')}
              value={dlValue}
              unit={dlUnit}
              isLoading={isLoading}
            />
            <SpeedItem
              direction="upload"
              label={t('c_ul_speed')}
              value={ulValue}
              unit={ulUnit}
              isLoading={isLoading}
            />
          </div>

          <span className="h-4 w-px shrink-0 bg-separator" aria-hidden />

          <div className="flex items-baseline gap-2 min-w-0">
            <span className="text-[0.75rem] text-muted-foreground shrink-0">
              {t('total_traffic')}
            </span>
            {isLoading ? (
              <SkeletonText width={88} className="text-[0.88rem]" />
            ) : (
              <>
                <span className="text-[0.88rem] font-semibold tabular-nums text-foreground-strong shrink-0">
                  {totalValue}{' '}
                  <span className="text-[0.72rem] font-normal text-muted-foreground">
                    {totalUnit}
                  </span>
                </span>
                <span className="text-[0.75rem] tabular-nums text-muted-foreground opacity-85 truncate max-[920px]:hidden">
                  (↓ {dlTotalText} · ↑ {ulTotalText})
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ProtocolBadge label="TCP" count={tcpCount} dotClass="bg-success" isLoading={isLoading} />
          <ProtocolBadge label="UDP" count={udpCount} dotClass="bg-udp" isLoading={isLoading} />
        </div>
      </div>

      {/* Mobile: two-row compact strip */}
      <div className="grid min-[769px]:hidden grid-cols-2 gap-x-2 gap-y-1.5 px-3 py-2 rounded-xl bg-card border border-border">
        <div className="flex items-center gap-2.5 min-w-0">
          <SpeedItem
            direction="download"
            label={t('c_dl_speed')}
            value={dlValue}
            unit={dlUnit}
            isLoading={isLoading}
          />
          <SpeedItem
            direction="upload"
            label={t('c_ul_speed')}
            value={ulValue}
            unit={ulUnit}
            isLoading={isLoading}
          />
        </div>

        <div className="flex items-baseline justify-end gap-1 min-w-0">
          <span className="text-[0.7rem] text-muted-foreground truncate">{t('total_traffic')}</span>
          {isLoading ? (
            <SkeletonText width={48} className="text-[0.82rem]" />
          ) : (
            <span className="text-[0.82rem] font-semibold tabular-nums text-foreground-strong shrink-0">
              {totalValue}{' '}
              <span className="text-[0.68rem] font-normal text-muted-foreground">{totalUnit}</span>
            </span>
          )}
        </div>

        <div className="col-span-2 flex items-center justify-between gap-2 pt-1 border-t border-separator text-[0.7rem] tabular-nums text-muted-foreground">
          {isLoading ? (
            <SkeletonText width={92} />
          ) : (
            <>
              <span className="shrink-0">
                TCP {tcpCount} · UDP {udpCount}
              </span>
              <span className="truncate">
                ↓ {dlTotalText} · ↑ {ulTotalText}
              </span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
