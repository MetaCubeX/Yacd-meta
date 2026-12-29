import { useAtomValue, useSetAtom } from 'jotai';
import { ArrowDown } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { useConfigsQuery, useUpdateConfigsMutation } from '~/features/config/hooks';
import { clashAPIConfigAtom, logStreamingPausedAtom } from '~/store/app';
import { clearLogsAtom, logsForDisplayAtom } from '~/store/logs';
import { Log } from '~/types';

import { useFilteredLogs, useLogsPage } from './hooks';
import { LogsHeader } from './LogsHeader';
import { LOG_TYPES } from './utils';

// 一屏最多几十行，但列表整体可以有几百行；memo 之后新日志进来只渲染新增的那一条
const LogLine = React.memo(function LogLine({ time, payload, type }: Log) {
  return (
    <div className="flex items-baseline gap-2.5 border-b border-border px-[18px] py-[5px] text-xs hover:bg-accent max-[768px]:flex-wrap max-[768px]:gap-1.5 max-[768px]:px-3 max-[768px]:py-1.5">
      <span className="w-[148px] shrink-0 font-mono text-[0.7rem] text-muted-foreground opacity-80 max-[768px]:w-auto">
        {time}
      </span>
      <span
        className="w-[44px] shrink-0 rounded py-[1px] text-center text-[0.6rem] font-bold uppercase data-[type=debug]:bg-success-soft data-[type=debug]:text-success data-[type=error]:bg-destructive-soft data-[type=error]:text-destructive data-[type=info]:bg-accent-soft data-[type=info]:text-accent-soft-foreground data-[type=warning]:bg-warn-soft data-[type=warning]:text-warn"
        data-type={type}
      >
        {LOG_TYPES[type]}
      </span>
      <span className="min-w-0 flex-1 leading-normal break-all text-foreground max-[768px]:basis-full">
        {payload}
      </span>
    </div>
  );
});

export default function Logs() {
  const { t } = useTranslation();
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const logStreamingPaused = useAtomValue(logStreamingPausedAtom);
  const { data: configs } = useConfigsQuery(apiConfig);
  const logLevel = configs?.['log-level'] ?? 'uninit';

  const logs = useAtomValue(logsForDisplayAtom);
  const { toggleIsRefreshPaused, scrollRef, isAtBottom, scrollToBottom, onScroll } = useLogsPage({
    logLevel,
    apiConfig,
    logs,
    logStreamingPaused,
  });

  const visibleLogs = useFilteredLogs(logs);
  const { mutate: updateConfigs } = useUpdateConfigsMutation(apiConfig);

  const setLogLevel = React.useCallback(
    (level: string) => updateConfigs({ 'log-level': level }),
    [updateConfigs],
  );
  const onClear = useSetAtom(clearLogsAtom);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <LogsHeader
        logLevel={logLevel}
        setLogLevel={setLogLevel}
        isPaused={logStreamingPaused}
        toggleIsPaused={toggleIsRefreshPaused}
        onClear={onClear}
      />

      <div className="mx-8 mt-3 mb-6 flex min-h-0 flex-1 flex-col max-[1024px]:mx-4 max-[1024px]:mb-4 max-[768px]:mx-3 max-[768px]:mt-2 max-[768px]:mb-2.5">
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-card max-[768px]:rounded-none max-[768px]:border-0 max-[768px]:bg-transparent max-[768px]:shadow-none">
          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-[3px] [&::-webkit-scrollbar-thumb]:bg-border"
            ref={scrollRef}
            onScroll={onScroll}
          >
            {visibleLogs.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-1.5">
                <span className="text-[0.88rem] text-foreground">
                  {logs.length === 0 ? t('no_logs') : t('logs_no_match')}
                </span>
                {logs.length === 0 ? (
                  <span className="text-[0.78rem] text-muted-foreground">
                    {t('logs_empty_hint')}
                  </span>
                ) : null}
              </div>
            ) : (
              visibleLogs.map((log, index) => <LogLine {...log} key={log.id || index} />)
            )}
          </div>

          {visibleLogs.length > 0 && !isAtBottom ? (
            <button
              type="button"
              className="absolute right-[18px] bottom-[52px] z-2 flex size-[34px] cursor-pointer appearance-none items-center justify-center rounded-full border border-border bg-card text-foreground shadow-popover transition-[border-color,color] duration-150 hover:border-primary hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              onClick={scrollToBottom}
              aria-label={t('logs_scroll_to_bottom')}
              title={t('logs_scroll_to_bottom')}
            >
              <ArrowDown size={16} />
            </button>
          ) : null}

          <div className="flex h-9 shrink-0 items-center gap-3.5 overflow-hidden border-t border-border bg-secondary px-[18px] text-[0.72rem] whitespace-nowrap text-muted-foreground">
            <span>{t('logs_shown', { count: visibleLogs.length })}</span>
            {logStreamingPaused ? (
              <span className="ml-auto text-warn">{t('logs_paused')}</span>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
