import { useAtomValue, useSetAtom } from 'jotai';
import { ArrowDown, ArrowUp, RotateCw } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { useConfigsQuery, useUpdateConfigsMutation } from '~/features/config/hooks';
import { cn } from '~/lib/utils';
import {
  clashAPIConfigAtom,
  logsSettingsAtom,
  logStreamingPausedAtom,
  updateLogsSettings,
} from '~/store/app';
import { clearLogsAtom, logsForDisplayAtom, logStreamStatusAtom } from '~/store/logs';
import { toast } from '~/store/toast';
import type { Log, LogsStreamStatus } from '~/types';

import { useLogsFilters, useLogsPage } from './hooks';
import { LogDetailSheet } from './LogDetailSheet';
import { LogGroupedView } from './LogGroupedView';
import { LogGapDivider, LogRow } from './LogRow';
import { LogsHeader } from './LogsHeader';
import { LogsSettingsModal } from './LogsSettingsModal';
import { LogsStatsBar } from './LogsStatsBar';
import { exportLogsFile, LOGS_GAP_DIVIDER_MS } from './utils';

const STATUS_META: Record<
  LogsStreamStatus,
  { dotClass: string; textClass?: string; labelKey: string }
> = {
  live: {
    dotClass: 'bg-success animate-pulse',
    textClass: 'text-success',
    labelKey: 'logs_status_live',
  },
  fallback: {
    dotClass: 'bg-primary',
    textClass: 'text-primary',
    labelKey: 'logs_status_fallback',
  },
  connecting: {
    dotClass: 'bg-warn animate-pulse',
    textClass: 'text-warn',
    labelKey: 'logs_status_connecting',
  },
  idle: {
    dotClass: 'bg-warn animate-pulse',
    textClass: 'text-warn',
    labelKey: 'logs_status_connecting',
  },
  paused: {
    dotClass: 'bg-warn',
    textClass: 'text-warn',
    labelKey: 'logs_status_paused',
  },
  disconnected: {
    dotClass: 'bg-destructive',
    textClass: 'text-destructive',
    labelKey: 'logs_status_disconnected',
  },
};

export default function Logs() {
  const { t } = useTranslation();
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const logStreamingPaused = useAtomValue(logStreamingPausedAtom);
  const settings = useAtomValue(logsSettingsAtom);
  const streamStatus = useAtomValue(logStreamStatusAtom);
  const { data: configs } = useConfigsQuery(apiConfig);
  const logLevel = configs?.['log-level'] ?? 'uninit';

  const logs = useAtomValue(logsForDisplayAtom);
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [selectedLog, setSelectedLog] = React.useState<Log | null>(null);

  const {
    orderedLogs,
    highlightMatcher,
    searchRegexError,
    excludeRegexError,
    hasActiveFilters,
    clearAllFilters,
    filterText,
    setFilterText,
    filterRegex,
    setFilterRegex,
    filterCaseSensitive,
    setFilterCaseSensitive,
    filterExclude,
    setFilterExclude,
    visibleLevels,
    toggleLevel,
    selectedTags,
    toggleTag,
    filterByTag,
    clearTags,
    timeBucketRange,
    setTimeBucketRange,
  } = useLogsFilters(logs, settings.order);

  const {
    toggleIsRefreshPaused,
    reconnectStream,
    scrollRef,
    isAtLatest,
    unreadCount,
    mountTime,
    scrollToLatest,
    onScroll,
  } = useLogsPage({
    logLevel,
    apiConfig,
    orderedLogs,
    logStreamingPaused,
    settings,
  });

  const { mutate: updateConfigs } = useUpdateConfigsMutation(apiConfig);

  const setLogLevel = React.useCallback(
    (level: string) => updateConfigs({ 'log-level': level }),
    [updateConfigs],
  );
  const onClear = useSetAtom(clearLogsAtom);

  const handleToggleRegex = React.useCallback(() => {
    setFilterRegex((prev) => !prev);
  }, [setFilterRegex]);

  const handleToggleOrder = React.useCallback(() => {
    updateLogsSettings({
      order: settings.order === 'newest-bottom' ? 'newest-top' : 'newest-bottom',
    });
  }, [settings.order]);

  const handleToggleViewMode = React.useCallback(() => {
    updateLogsSettings({
      viewMode: settings.viewMode === 'stream' ? 'grouped' : 'stream',
    });
  }, [settings.viewMode]);

  const handleExport = React.useCallback(
    (format: 'txt' | 'json') => {
      const target = orderedLogs.length > 0 ? orderedLogs : logs;
      exportLogsFile(target, format);
      toast('info', t('logs_exported', { count: target.length }));
    },
    [orderedLogs, logs, t],
  );

  const effectiveStatus: LogsStreamStatus = logStreamingPaused ? 'paused' : streamStatus;
  const statusMeta = STATUS_META[effectiveStatus];
  const isSilentLevel = logLevel.toLowerCase() === 'silent';

  return (
    <div className="flex h-full min-h-0 flex-col">
      <LogsHeader
        logLevel={logLevel}
        setLogLevel={setLogLevel}
        searchText={filterText}
        onChangeSearchText={setFilterText}
        filterRegex={filterRegex}
        onToggleRegex={handleToggleRegex}
        searchRegexError={searchRegexError}
        order={settings.order}
        onToggleOrder={handleToggleOrder}
        viewMode={settings.viewMode}
        onToggleViewMode={handleToggleViewMode}
        isPaused={logStreamingPaused}
        toggleIsPaused={toggleIsRefreshPaused}
        onExport={handleExport}
        onClear={onClear}
        isSettingsOpen={isSettingsOpen}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <LogsStatsBar
        logs={logs}
        visibleLevels={visibleLevels}
        onToggleLevel={toggleLevel}
        selectedTags={selectedTags}
        onToggleTag={toggleTag}
        onClearTags={clearTags}
        timeBucketRange={timeBucketRange}
        onSelectTimeBucket={setTimeBucketRange}
      />

      <div className="mx-8 mt-3 mb-6 flex min-h-0 flex-1 flex-col max-[1024px]:mx-4 max-[1024px]:mb-4 max-[768px]:mx-3 max-[768px]:mt-2 max-[768px]:mb-2.5">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card max-[768px]:rounded-none max-[768px]:border-0 max-[768px]:bg-transparent max-[768px]:shadow-none">
          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain [overflow-anchor:none] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-[3px] [&::-webkit-scrollbar-thumb]:bg-border"
            ref={scrollRef}
            onScroll={onScroll}
          >
            {orderedLogs.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-2 px-4 text-center">
                {logs.length === 0 ? (
                  <>
                    <span className="text-[0.88rem] text-foreground">{t('no_logs')}</span>
                    <span className="text-[0.78rem] text-muted-foreground">
                      {isSilentLevel ? t('logs_silent_hint') : t('logs_empty_hint')}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[0.88rem] text-foreground">{t('logs_no_match')}</span>
                    <button
                      type="button"
                      className="mt-1 inline-flex h-8 cursor-pointer items-center justify-center rounded-[9px] border border-border bg-card px-3 font-sans text-[0.78rem] font-medium text-foreground transition-[border-color,color] duration-150 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                      onClick={clearAllFilters}
                    >
                      {t('logs_filter_clear')}
                    </button>
                  </>
                )}
              </div>
            ) : settings.viewMode === 'grouped' ? (
              <LogGroupedView
                logs={orderedLogs}
                order={settings.order}
                wrapLines={settings.wrapLines}
                animateNew={settings.animateNewLogs}
                mountTime={mountTime}
                highlightMatcher={highlightMatcher}
                onSelectLog={setSelectedLog}
                onFilterByTag={filterByTag}
              />
            ) : (
              orderedLogs.map((log, index) => {
                const prev = index > 0 ? orderedLogs[index - 1] : null;
                const gapMs = prev ? Math.abs(log.timestamp - prev.timestamp) : 0;
                const showGap = settings.showGapDivider && gapMs >= LOGS_GAP_DIVIDER_MS;
                return (
                  <React.Fragment key={log.id || index}>
                    {showGap ? <LogGapDivider gapSeconds={Math.round(gapMs / 1000)} /> : null}
                    <LogRow
                      log={log}
                      order={settings.order}
                      wrapLines={settings.wrapLines}
                      animateNew={settings.animateNewLogs}
                      mountTime={mountTime}
                      highlightMatcher={highlightMatcher}
                      onTagClick={toggleTag}
                      onSelectLog={setSelectedLog}
                    />
                  </React.Fragment>
                );
              })
            )}
          </div>

          {settings.viewMode === 'stream' && orderedLogs.length > 0 && !isAtLatest ? (
            <button
              type="button"
              className={cn(
                'absolute right-[18px] bottom-[50px] z-2 inline-flex h-[34px] cursor-pointer appearance-none items-center justify-center rounded-full border shadow-popover transition-[background-color,border-color,color,filter] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                unreadCount > 0
                  ? 'gap-1.5 border-primary/35 bg-primary px-3 text-[0.74rem] font-medium text-white hover:brightness-108'
                  : 'w-[34px] border-border bg-card text-foreground hover:border-primary hover:text-primary',
              )}
              onClick={() => scrollToLatest(true)}
              aria-label={t('logs_scroll_to_latest')}
              title={t('logs_scroll_to_latest')}
            >
              {settings.order === 'newest-top' ? (
                <ArrowUp size={unreadCount > 0 ? 14 : 16} />
              ) : (
                <ArrowDown size={unreadCount > 0 ? 14 : 16} />
              )}
              {unreadCount > 0 ? (
                <span className="tabular-nums">{t('logs_new_count', { count: unreadCount })}</span>
              ) : null}
            </button>
          ) : null}

          <div className="flex h-9 shrink-0 items-center gap-3.5 overflow-hidden border-t border-border bg-secondary px-[18px] text-[0.72rem] whitespace-nowrap text-muted-foreground max-[768px]:gap-2.5 max-[768px]:px-3">
            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className={cn('size-2 shrink-0 rounded-full', statusMeta.dotClass)}
                aria-hidden
              />
              <span className={cn('font-medium', statusMeta.textClass)}>
                {t(statusMeta.labelKey)}
              </span>
              {effectiveStatus === 'disconnected' ? (
                <button
                  type="button"
                  className="ml-1 inline-flex cursor-pointer items-center gap-1 rounded border-0 bg-transparent px-1 py-0.5 font-sans text-[0.72rem] font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                  onClick={reconnectStream}
                >
                  <RotateCw size={11} />
                  <span>{t('logs_reconnect')}</span>
                </button>
              ) : null}
            </div>

            <span className="truncate tabular-nums">
              {hasActiveFilters
                ? t('logs_shown_filtered', { shown: orderedLogs.length, total: logs.length })
                : t('logs_shown', { count: logs.length })}
            </span>

            <div className="ml-auto hidden shrink-0 items-center gap-2 sm:flex">
              <span>
                {settings.order === 'newest-top'
                  ? t('logs_order_newest_top')
                  : t('logs_order_newest_bottom')}
              </span>
              <span className="text-border" aria-hidden>
                ·
              </span>
              <span className="font-mono tabular-nums">
                {logs.length}/{settings.maxBufferSize}
              </span>
            </div>
          </div>
        </div>
      </div>

      <LogsSettingsModal
        isOpen={isSettingsOpen}
        onRequestClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={updateLogsSettings}
        filterRegex={filterRegex}
        onToggleRegex={setFilterRegex}
        filterCaseSensitive={filterCaseSensitive}
        onToggleCaseSensitive={setFilterCaseSensitive}
        filterExclude={filterExclude}
        onChangeExclude={setFilterExclude}
        excludeRegexError={excludeRegexError}
      />

      <LogDetailSheet
        log={selectedLog}
        onClose={() => setSelectedLog(null)}
        onFilterByTag={filterByTag}
      />
    </div>
  );
}
