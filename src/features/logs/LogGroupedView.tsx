import { ChevronRight, Filter } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';
import { OTHER_TAG_KEY } from '~/store/logs';
import type { LogsOrder } from '~/store/types';
import type { Log } from '~/types';

import { LogRow } from './LogRow';
import { compareLogTagKeys, getTagBadgeClass, LOG_TYPES } from './utils';

export type LogGroupedViewProps = {
  logs: Log[];
  order: LogsOrder;
  wrapLines: boolean;
  animateNew: boolean;
  mountTime: number;
  highlightMatcher: RegExp | null;
  onSelectLog: (log: Log) => void;
  onFilterByTag: (tagKey: string) => void;
};

type LogGroup = {
  key: string;
  label: string;
  isOther: boolean;
  items: Log[];
  warnCount: number;
  errorCount: number;
  latestTimestamp: number;
  latestShortTime: string;
};

const DEFAULT_EXPANDED_LIMIT = 4;
const AUTO_EXPAND_ALL_THRESHOLD = 6;

export function LogGroupedView({
  logs,
  order,
  wrapLines,
  animateNew,
  mountTime,
  highlightMatcher,
  onSelectLog,
  onFilterByTag,
}: LogGroupedViewProps): React.ReactElement {
  const { t } = useTranslation();
  const [openMap, setOpenMap] = React.useState<Record<string, boolean>>({});

  const groups = React.useMemo<LogGroup[]>(() => {
    const map = new Map<string, LogGroup>();

    for (const log of logs) {
      const isOther = !log.tag;
      const key = isOther ? OTHER_TAG_KEY : log.tag;
      let group = map.get(key);
      if (!group) {
        group = {
          key,
          label: log.tag,
          isOther,
          items: [],
          warnCount: 0,
          errorCount: 0,
          latestTimestamp: log.timestamp,
          latestShortTime: log.shortTime,
        };
        map.set(key, group);
      }

      group.items.push(log);
      if (log.type === 'warning') group.warnCount += 1;
      else if (log.type === 'error') group.errorCount += 1;

      if (log.timestamp >= group.latestTimestamp) {
        group.latestTimestamp = log.timestamp;
        group.latestShortTime = log.shortTime;
      }
    }

    return Array.from(map.values()).sort((a, b) => compareLogTagKeys(a.key, b.key));
  }, [logs]);

  const isGroupOpen = (key: string, index: number): boolean => {
    if (key in openMap) return openMap[key];
    return groups.length <= AUTO_EXPAND_ALL_THRESHOLD || index < DEFAULT_EXPANDED_LIMIT;
  };

  const toggleGroup = (key: string, currentOpen: boolean) => {
    setOpenMap((prev) => ({ ...prev, [key]: !currentOpen }));
  };

  const expandAll = () => {
    const next: Record<string, boolean> = {};
    for (const group of groups) next[group.key] = true;
    setOpenMap(next);
  };

  const collapseAll = () => {
    const next: Record<string, boolean> = {};
    for (const group of groups) next[group.key] = false;
    setOpenMap(next);
  };

  return (
    <div className="flex flex-col">
      {/* Top mini control bar */}
      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/60 px-3.5 py-1.5 text-[0.72rem] text-muted-foreground max-[768px]:px-2.5">
        <div className="flex items-center gap-1.5">
          <span className="font-medium text-foreground-strong">{t('logs_all_groups')}</span>
          <span className="rounded bg-badge px-1.5 py-[1px] font-mono text-[0.68rem] tabular-nums text-muted-foreground">
            {groups.length}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={expandAll}
            className="cursor-pointer rounded-md px-2 py-0.5 text-[0.72rem] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
          >
            {t('logs_expand_all')}
          </button>
          <span className="h-3 w-px bg-separator" aria-hidden />
          <button
            type="button"
            onClick={collapseAll}
            className="cursor-pointer rounded-md px-2 py-0.5 text-[0.72rem] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
          >
            {t('logs_collapse_all')}
          </button>
        </div>
      </div>

      {/* Collapsible tag groups */}
      {groups.map((group, idx) => {
        const isOpen = isGroupOpen(group.key, idx);
        const label = group.isOther ? t('logs_other_group') : group.label;

        return (
          <section key={group.key} className="border-b border-border last:border-b-0">
            <div
              className={cn(
                'sticky top-0 z-1 flex items-center justify-between gap-2 bg-card/95 px-3.5 py-2 backdrop-blur-xs transition-colors hover:bg-accent/50 max-[768px]:px-2.5',
                isOpen && 'border-b border-border/60',
              )}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(group.key, isOpen)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <ChevronRight
                  size={14}
                  className={cn(
                    'shrink-0 text-muted-foreground transition-transform duration-150',
                    isOpen && 'rotate-90',
                  )}
                  aria-hidden
                />

                <span
                  className={cn(
                    'max-w-[200px] truncate rounded px-1.5 py-[1px] font-mono text-[0.7rem] font-semibold',
                    getTagBadgeClass(group.isOther ? '' : group.key),
                  )}
                >
                  {label}
                </span>

                <span className="shrink-0 rounded-md bg-badge px-1.5 py-[1px] text-[0.68rem] tabular-nums text-muted-foreground">
                  {t('logs_group_count', { count: group.items.length })}
                </span>

                {group.errorCount > 0 ? (
                  <span className="shrink-0 rounded-md bg-destructive-soft px-1.5 py-[1px] text-[0.66rem] font-semibold tabular-nums uppercase text-destructive">
                    {LOG_TYPES.error} {group.errorCount}
                  </span>
                ) : null}

                {group.warnCount > 0 ? (
                  <span className="shrink-0 rounded-md bg-warn-soft px-1.5 py-[1px] text-[0.66rem] font-semibold tabular-nums uppercase text-warn">
                    {LOG_TYPES.warning} {group.warnCount}
                  </span>
                ) : null}
              </button>

              <div className="flex shrink-0 items-center gap-2">
                <span className="font-mono text-[0.68rem] tabular-nums text-muted-foreground opacity-80">
                  {group.latestShortTime}
                </span>
                <button
                  type="button"
                  onClick={() => onFilterByTag(group.key)}
                  title={t('logs_filter_by_group')}
                  aria-label={t('logs_filter_by_group')}
                  className="inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                >
                  <Filter size={12} />
                </button>
              </div>
            </div>

            {isOpen ? (
              <div>
                {group.items.map((log, logIdx) => (
                  <LogRow
                    key={log.id || `${group.key}-${logIdx}`}
                    log={log}
                    order={order}
                    wrapLines={wrapLines}
                    animateNew={animateNew}
                    mountTime={mountTime}
                    highlightMatcher={highlightMatcher}
                    hideTagBadge
                    onSelectLog={onSelectLog}
                  />
                ))}
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
