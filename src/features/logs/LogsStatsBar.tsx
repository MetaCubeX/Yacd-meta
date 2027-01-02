import { X } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { cn, pad0 } from '~/lib/utils';
import { OTHER_TAG_KEY } from '~/store/logs';
import type { Log, LogLevel } from '~/types';

import {
  compareLogTagKeys,
  computeLogHistogram,
  LOG_LEVELS,
  LOG_TYPES,
  type LogHistogramBucket,
  summarizeLogTags,
  type TagGroupSummary,
} from './utils';

export type LogsStatsBarProps = {
  logs: Log[];
  visibleLevels: Record<LogLevel, boolean>;
  onToggleLevel: (level: LogLevel) => void;
  selectedTags: string[];
  onToggleTag: (tagKey: string) => void;
  onClearTags: () => void;
  timeBucketRange: [number, number] | null;
  onSelectTimeBucket: (range: [number, number] | null) => void;
};

const LEVEL_STYLES: Record<LogLevel, { dot: string; countAccent?: string }> = {
  debug: {
    dot: 'bg-muted-foreground/65',
  },
  info: {
    dot: 'bg-primary',
  },
  warning: {
    dot: 'bg-warn',
    countAccent: 'text-warn font-medium',
  },
  error: {
    dot: 'bg-destructive',
    countAccent: 'text-destructive font-medium',
  },
};

const STACK_LEVELS: ReadonlyArray<{ level: LogLevel; fill: string; opacity?: number }> = [
  { level: 'debug', fill: 'var(--fg-muted)', opacity: 0.45 },
  { level: 'info', fill: 'var(--accent-primary)' },
  { level: 'warning', fill: 'var(--fg-warn)' },
  { level: 'error', fill: 'var(--fg-danger)' },
];

const STATS_THROTTLE_MS = 300;
const HISTOGRAM_BUCKET_MS = 2000;
const HISTOGRAM_BUCKET_COUNT = 32;
const SVG_WIDTH = 256;
const SVG_HEIGHT = 32;
const BASELINE_Y = 30;
const USABLE_HEIGHT = 27;

function useThrottledLogs(logs: Log[], intervalMs = STATS_THROTTLE_MS): Log[] {
  const [snapshot, setSnapshot] = React.useState<Log[]>(logs);
  const lastUpdateRef = React.useRef<number>(Date.now());
  const latestLogsRef = React.useRef<Log[]>(logs);
  const prevLengthRef = React.useRef<number>(logs.length);
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    latestLogsRef.current = logs;
    const prevLen = prevLengthRef.current;
    prevLengthRef.current = logs.length;

    const isImmediate = logs.length === 0 || (prevLen === 0 && logs.length > 0);
    if (isImmediate) {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      lastUpdateRef.current = Date.now();
      setSnapshot(logs);
      return;
    }

    const elapsed = Date.now() - lastUpdateRef.current;
    if (elapsed >= intervalMs) {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      lastUpdateRef.current = Date.now();
      setSnapshot(logs);
      return;
    }

    if (timerRef.current === null) {
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        lastUpdateRef.current = Date.now();
        setSnapshot(latestLogsRef.current);
      }, intervalMs - elapsed);
    }
  }, [logs, intervalMs]);

  React.useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  return snapshot;
}

function formatClock(timestamp: number): string {
  const d = new Date(timestamp);
  return `${pad0(d.getHours(), 2)}:${pad0(d.getMinutes(), 2)}:${pad0(d.getSeconds(), 2)}`;
}

function formatBucketTooltip(bucket: LogHistogramBucket): string {
  return `${formatClock(bucket.start)}–${formatClock(bucket.end)} (${bucket.total}) · D:${bucket.debug} I:${bucket.info} W:${bucket.warning} E:${bucket.error}`;
}

type StackSegment = {
  level: LogLevel;
  y: number;
  height: number;
  fill: string;
  opacity?: number;
};

function buildStackSegments(bucket: LogHistogramBucket, maxTotal: number): StackSegment[] {
  if (bucket.total <= 0) return [];
  const barHeight = Math.max(3, (bucket.total / maxTotal) * USABLE_HEIGHT);
  const nonZero = STACK_LEVELS.filter((item) => bucket[item.level] > 0);
  if (nonZero.length === 0) return [];

  const rawHeights = nonZero.map((item) => (bucket[item.level] / bucket.total) * barHeight);
  const segments: StackSegment[] = [];
  let cursorY = BASELINE_Y;

  for (let i = 0; i < nonZero.length; i++) {
    const isLast = i === nonZero.length - 1;
    const minH = nonZero[i].level === 'error' || nonZero[i].level === 'warning' ? 1.75 : 1;
    const remaining = Math.max(0, cursorY - (BASELINE_Y - barHeight));
    const h = isLast ? remaining : Math.min(remaining, Math.max(minH, rawHeights[i]));
    if (h <= 0) continue;
    cursorY -= h;
    segments.push({
      level: nonZero[i].level,
      y: cursorY,
      height: h,
      fill: nonZero[i].fill,
      opacity: nonZero[i].opacity,
    });
  }

  return segments;
}

export function LogsStatsBar({
  logs,
  visibleLevels,
  onToggleLevel,
  selectedTags,
  onToggleTag,
  onClearTags,
  timeBucketRange,
  onSelectTimeBucket,
}: LogsStatsBarProps): React.ReactElement {
  const { t } = useTranslation();
  const throttledLogs = useThrottledLogs(logs, STATS_THROTTLE_MS);
  const seenTagKeysRef = React.useRef<Set<string>>(new Set());

  const levelCounts = React.useMemo(() => {
    const counts: Record<LogLevel, number> = {
      debug: 0,
      info: 0,
      warning: 0,
      error: 0,
    };
    for (const log of throttledLogs) {
      if (log.type in counts) {
        counts[log.type as LogLevel] += 1;
      }
    }
    return counts;
  }, [throttledLogs]);

  const buckets = React.useMemo(
    () => computeLogHistogram(throttledLogs, HISTOGRAM_BUCKET_MS, HISTOGRAM_BUCKET_COUNT),
    [throttledLogs],
  );

  const maxBucketTotal = React.useMemo(() => {
    let max = 1;
    for (const bucket of buckets) {
      if (bucket.total > max) max = bucket.total;
    }
    return max;
  }, [buckets]);

  const tagSummaries = React.useMemo<TagGroupSummary[]>(() => {
    const seen = seenTagKeysRef.current;
    if (throttledLogs.length === 0) {
      seen.clear();
    }

    const liveSummaries = summarizeLogTags(throttledLogs);
    const liveByKey = new Map<string, TagGroupSummary>();
    for (const summary of liveSummaries) {
      liveByKey.set(summary.key, summary);
      seen.add(summary.key);
    }

    const keys = new Set<string>(seen);
    for (const key of selectedTags) {
      keys.add(key);
    }

    if (keys.size === 0) return [];

    const merged: TagGroupSummary[] = [];
    for (const key of keys) {
      const existing = liveByKey.get(key);
      if (existing) {
        merged.push(existing);
      } else {
        const isOther = key === OTHER_TAG_KEY;
        merged.push({
          key,
          label: isOther ? '' : key,
          isOther,
          count: 0,
          warnCount: 0,
          errorCount: 0,
          latestTimestamp: 0,
        });
      }
    }

    return merged.sort((a, b) => compareLogTagKeys(a.key, b.key));
  }, [throttledLogs, selectedTags]);

  const selectedTagSet = React.useMemo(() => new Set(selectedTags), [selectedTags]);

  const slotWidth = SVG_WIDTH / Math.max(1, buckets.length);
  const barWidth = Math.max(2, slotWidth - 2);

  const handleBucketActivate = (bucket: LogHistogramBucket) => {
    if (bucket.total <= 0) return;
    const isSelected =
      timeBucketRange !== null &&
      timeBucketRange[0] === bucket.start &&
      timeBucketRange[1] === bucket.end;
    onSelectTimeBucket(isSelected ? null : [bucket.start, bucket.end]);
  };

  return (
    <div className="pt-3 px-8 max-[1024px]:pt-2.5 max-[1024px]:px-4 max-[768px]:pt-2 max-[768px]:px-3">
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {/* Row 1: Level toggles + Mini stacked volume histogram */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-3.5 py-2 max-[768px]:px-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {LOG_LEVELS.map((level) => {
              const active = visibleLevels[level];
              const count = levelCounts[level];
              const style = LEVEL_STYLES[level];
              const hasCount = count > 0;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleLevel(level)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2 py-0.5 text-[0.72rem] leading-tight transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                    active
                      ? 'border-border/80 bg-badge/80 text-foreground hover:bg-accent'
                      : 'border-transparent bg-transparent text-muted-foreground line-through opacity-45 hover:bg-accent/60 hover:opacity-75',
                  )}
                >
                  <span
                    className={cn(
                      'size-1.5 shrink-0 rounded-full',
                      active ? style.dot : 'bg-muted-foreground/45',
                      active && !hasCount && 'opacity-40',
                    )}
                    aria-hidden
                  />
                  <span className="font-semibold tracking-[0.02em] uppercase">
                    {LOG_TYPES[level]}
                  </span>
                  <span
                    className={cn(
                      'inline-block min-w-[3.5ch] text-right font-mono text-[0.7rem] tabular-nums',
                      active && hasCount && style.countAccent
                        ? style.countAccent
                        : hasCount
                          ? 'text-muted-foreground'
                          : 'text-muted-foreground/60',
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex min-w-0 items-center gap-2 max-[640px]:w-full max-[640px]:justify-between">
            {timeBucketRange ? (
              <button
                type="button"
                onClick={() => onSelectTimeBucket(null)}
                title={t('logs_bucket_clear')}
                aria-label={t('logs_bucket_clear')}
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-primary/30 bg-accent-soft px-1.5 py-0.5 text-[0.68rem] font-medium text-accent-soft-foreground transition-colors hover:bg-primary/20 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
              >
                <span>{t('logs_bucket_active')}</span>
                <X size={11} strokeWidth={2.4} aria-hidden />
              </button>
            ) : null}

            <div className="h-8 w-[220px] shrink-0 min-[1100px]:w-[256px] max-[640px]:w-auto max-[640px]:flex-1">
              <svg
                viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
                preserveAspectRatio="none"
                role="group"
                aria-label={t('logs_histogram_label')}
                className="block h-full w-full overflow-visible"
              >
                {buckets.length === 0
                  ? Array.from({ length: HISTOGRAM_BUCKET_COUNT }, (_, idx) => {
                      const emptySlot = SVG_WIDTH / HISTOGRAM_BUCKET_COUNT;
                      const emptyBar = Math.max(2, emptySlot - 2);
                      const x = idx * emptySlot + (emptySlot - emptyBar) / 2;
                      return (
                        <rect
                          key={idx}
                          x={x}
                          y={BASELINE_Y - 1.5}
                          width={emptyBar}
                          height={1.5}
                          rx={0.5}
                          fill="var(--bd-separator)"
                          opacity={0.4}
                        />
                      );
                    })
                  : buckets.map((bucket, idx) => {
                      const x = idx * slotWidth + (slotWidth - barWidth) / 2;
                      const isSelected =
                        timeBucketRange !== null &&
                        timeBucketRange[0] === bucket.start &&
                        timeBucketRange[1] === bucket.end;
                      const isDimmed = timeBucketRange !== null && !isSelected;
                      const segments = buildStackSegments(bucket, maxBucketTotal);
                      const tooltip = formatBucketTooltip(bucket);
                      const interactive = bucket.total > 0;

                      return (
                        <g
                          key={bucket.start}
                          opacity={isDimmed ? 0.3 : 1}
                          className={interactive ? 'cursor-pointer' : undefined}
                          role={interactive ? 'button' : undefined}
                          tabIndex={interactive ? 0 : undefined}
                          aria-pressed={interactive ? isSelected : undefined}
                          aria-label={interactive ? tooltip : undefined}
                          onClick={interactive ? () => handleBucketActivate(bucket) : undefined}
                          onKeyDown={
                            interactive
                              ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleBucketActivate(bucket);
                                  }
                                }
                              : undefined
                          }
                        >
                          <title>{tooltip}</title>
                          {isSelected ? (
                            <rect
                              x={idx * slotWidth + 0.5}
                              y={1}
                              width={Math.max(1, slotWidth - 1)}
                              height={SVG_HEIGHT - 2}
                              rx={1.5}
                              fill="var(--bg-accent-soft)"
                              stroke="var(--accent-primary)"
                              strokeWidth={0.75}
                            />
                          ) : null}
                          {segments.length === 0 ? (
                            <rect
                              x={x}
                              y={BASELINE_Y - 1.5}
                              width={barWidth}
                              height={1.5}
                              rx={0.5}
                              fill="var(--bd-separator)"
                              opacity={0.55}
                            />
                          ) : (
                            segments.map((seg) => (
                              <rect
                                key={seg.level}
                                x={x}
                                y={seg.y}
                                width={barWidth}
                                height={seg.height}
                                rx={0.75}
                                fill={seg.fill}
                                opacity={seg.opacity}
                              />
                            ))
                          )}
                          {interactive ? (
                            <rect
                              x={idx * slotWidth}
                              y={0}
                              width={slotWidth}
                              height={SVG_HEIGHT}
                              fill="transparent"
                            />
                          ) : null}
                        </g>
                      );
                    })}
              </svg>
            </div>
          </div>
        </div>

        {/* Row 2: Auto-detected [Tag] group filter strip */}
        {tagSummaries.length > 0 ? (
          <div className="flex items-center gap-1.5 overflow-x-auto border-t border-separator px-3.5 py-1.5 [scrollbar-width:none] max-[768px]:px-3 [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              aria-pressed={selectedTags.length === 0}
              onClick={onClearTags}
              className={cn(
                'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2 py-0.5 text-[0.72rem] leading-tight whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                selectedTags.length === 0
                  ? 'border-primary/35 bg-accent-soft font-medium text-accent-soft-foreground'
                  : 'border-transparent bg-badge/70 text-muted-foreground hover:bg-accent hover:text-foreground',
              )}
            >
              <span>{t('logs_all_groups')}</span>
              <span className="inline-block min-w-[3.5ch] text-right font-mono text-[0.68rem] tabular-nums opacity-80">
                {throttledLogs.length}
              </span>
            </button>

            {tagSummaries.map((group) => {
              const isSelected = selectedTagSet.has(group.key);
              const label = group.isOther ? t('logs_other_group') : group.label;
              const isEmptyUnselected = !isSelected && group.count === 0;
              return (
                <button
                  key={group.key}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onToggleTag(group.key)}
                  className={cn(
                    'inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border px-2 py-0.5 text-[0.72rem] leading-tight whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring',
                    isSelected
                      ? 'border-primary/35 bg-accent-soft font-medium text-accent-soft-foreground'
                      : isEmptyUnselected
                        ? 'border-transparent bg-badge/50 text-muted-foreground opacity-55 hover:bg-accent hover:text-foreground hover:opacity-85'
                        : 'border-transparent bg-badge/70 text-foreground/85 hover:bg-accent hover:text-foreground-strong',
                  )}
                >
                  <span className="font-mono text-[0.7rem]">{label}</span>
                  <span
                    className={cn(
                      'inline-block min-w-[3ch] text-right font-mono text-[0.68rem] tabular-nums',
                      isSelected ? 'opacity-80' : 'text-muted-foreground',
                    )}
                  >
                    {group.count}
                  </span>
                  {group.errorCount > 0 ? (
                    <span className="inline-flex items-center rounded-sm bg-destructive-soft px-1 text-[0.62rem] font-semibold tabular-nums text-destructive">
                      {group.errorCount}
                    </span>
                  ) : null}
                  {group.warnCount > 0 ? (
                    <span className="inline-flex items-center rounded-sm bg-warn-soft px-1 text-[0.62rem] font-semibold tabular-nums text-warn">
                      {group.warnCount}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}
