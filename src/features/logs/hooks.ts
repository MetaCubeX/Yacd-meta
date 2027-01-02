import { useAtom, useSetAtom } from 'jotai';
import * as React from 'react';

import { updateAppConfig } from '~/store/app';
import {
  disconnectLogsStreamIfNeeded,
  ensureLogsStream,
  logFilterCaseSensitiveAtom,
  logFilterExcludeAtom,
  logFilterRegexAtom,
  logFilterText,
  logSelectedTagsAtom,
  logTimeBucketRangeAtom,
  logVisibleLevelsAtom,
  OTHER_TAG_KEY,
  pauseLogsStream,
  resizeLogsBufferAtom,
  resumeLogsStream,
} from '~/store/logs';
import type { LogsOrder, LogsSettings } from '~/store/types';
import type { ClashAPIConfig, Log, LogLevel } from '~/types';

import { buildSearchMatcher, LOGS_SCROLL_EDGE_THRESHOLD } from './utils';

const { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } = React;

const DEFAULT_VISIBLE_LEVELS: Record<LogLevel, boolean> = {
  debug: true,
  info: true,
  warning: true,
  error: true,
};

function parseLogSeq(id: string): number {
  const dash = id.lastIndexOf('-');
  if (dash < 0) return 0;
  const n = Number(id.slice(dash + 1));
  return Number.isFinite(n) ? n : 0;
}

function isLogNewerThan(log: Log, timestamp: number, seq: number): boolean {
  if (log.timestamp > timestamp) return true;
  if (log.timestamp < timestamp) return false;
  return parseLogSeq(log.id) > seq;
}

export function useLogsFilters(logs: Log[], order: LogsOrder) {
  const [filterText, setFilterText] = useAtom(logFilterText);
  const [filterRegex, setFilterRegex] = useAtom(logFilterRegexAtom);
  const [filterCaseSensitive, setFilterCaseSensitive] = useAtom(logFilterCaseSensitiveAtom);
  const [filterExclude, setFilterExclude] = useAtom(logFilterExcludeAtom);
  const [visibleLevels, setVisibleLevels] = useAtom(logVisibleLevelsAtom);
  const [selectedTags, setSelectedTags] = useAtom(logSelectedTagsAtom);
  const [timeBucketRange, setTimeBucketRange] = useAtom(logTimeBucketRangeAtom);

  const searchMatcher = useMemo(
    () => buildSearchMatcher(filterText, filterRegex, filterCaseSensitive),
    [filterText, filterRegex, filterCaseSensitive],
  );

  const excludeMatcher = useMemo(
    () => buildSearchMatcher(filterExclude, filterRegex, filterCaseSensitive),
    [filterExclude, filterRegex, filterCaseSensitive],
  );

  const filteredLogs = useMemo(() => {
    const selectedTagSet = selectedTags.length > 0 ? new Set(selectedTags) : null;
    const searchRe = searchMatcher.matcher;
    const excludeRe = excludeMatcher.matcher;

    return logs.filter((log) => {
      if (visibleLevels[log.type as LogLevel] === false) return false;

      if (selectedTagSet && !selectedTagSet.has(log.tag || OTHER_TAG_KEY)) {
        return false;
      }

      if (
        timeBucketRange !== null &&
        (log.timestamp < timeBucketRange[0] || log.timestamp >= timeBucketRange[1])
      ) {
        return false;
      }

      if (searchRe) {
        searchRe.lastIndex = 0;
        if (!searchRe.test(log.payload)) return false;
      }

      if (excludeRe) {
        excludeRe.lastIndex = 0;
        if (excludeRe.test(log.payload)) return false;
      }

      return true;
    });
  }, [
    logs,
    visibleLevels,
    selectedTags,
    timeBucketRange,
    searchMatcher.matcher,
    excludeMatcher.matcher,
  ]);

  const orderedLogs = useMemo(
    () => (order === 'newest-top' ? [...filteredLogs].reverse() : filteredLogs),
    [filteredLogs, order],
  );

  const hasActiveFilters = useMemo(() => {
    if (filterText !== '' || filterExclude !== '') return true;
    if (selectedTags.length > 0 || timeBucketRange !== null) return true;
    return Object.values(visibleLevels).some((visible) => !visible);
  }, [filterText, filterExclude, selectedTags.length, timeBucketRange, visibleLevels]);

  const toggleLevel = useCallback(
    (level: LogLevel) => {
      setVisibleLevels((prev) => ({ ...prev, [level]: prev[level] === false }));
    },
    [setVisibleLevels],
  );

  const toggleTag = useCallback(
    (tagKey: string) => {
      setSelectedTags((prev) =>
        prev.includes(tagKey) ? prev.filter((item) => item !== tagKey) : [...prev, tagKey],
      );
    },
    [setSelectedTags],
  );

  const filterByTag = useCallback(
    (tagKey: string) => {
      setSelectedTags((prev) => (prev.length === 1 && prev[0] === tagKey ? [] : [tagKey]));
    },
    [setSelectedTags],
  );

  const clearTags = useCallback(() => {
    setSelectedTags([]);
  }, [setSelectedTags]);

  const clearAllFilters = useCallback(() => {
    setFilterText('');
    setFilterExclude('');
    setVisibleLevels({ ...DEFAULT_VISIBLE_LEVELS });
    setSelectedTags([]);
    setTimeBucketRange(null);
  }, [setFilterText, setFilterExclude, setVisibleLevels, setSelectedTags, setTimeBucketRange]);

  return {
    filteredLogs,
    orderedLogs,
    highlightMatcher: searchMatcher.matcher,
    searchRegexError: searchMatcher.error,
    excludeRegexError: excludeMatcher.error,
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
  };
}

export function useLogsPage({
  logLevel,
  apiConfig,
  orderedLogs,
  logStreamingPaused,
  settings,
}: {
  logLevel: string;
  apiConfig: ClashAPIConfig;
  orderedLogs: Log[];
  logStreamingPaused: boolean;
  settings: LogsSettings;
}) {
  const resizeBuffer = useSetAtom(resizeLogsBufferAtom);
  const keepInBackgroundRef = useRef(settings.keepInBackground);
  keepInBackgroundRef.current = settings.keepInBackground;

  useEffect(() => {
    ensureLogsStream({ ...apiConfig, logLevel }, logStreamingPaused);
  }, [apiConfig, logLevel, logStreamingPaused]);

  useEffect(() => {
    return () => {
      disconnectLogsStreamIfNeeded(keepInBackgroundRef.current);
    };
  }, []);

  useEffect(() => {
    resizeBuffer(settings.maxBufferSize);
  }, [resizeBuffer, settings.maxBufferSize]);

  const toggleIsRefreshPaused = useCallback(() => {
    if (logStreamingPaused) {
      updateAppConfig('logStreamingPaused', false);
      resumeLogsStream({ ...apiConfig, logLevel });
    } else {
      pauseLogsStream();
      updateAppConfig('logStreamingPaused', true);
    }
  }, [apiConfig, logLevel, logStreamingPaused]);

  const reconnectStream = useCallback(() => {
    updateAppConfig('logStreamingPaused', false);
    resumeLogsStream({ ...apiConfig, logLevel });
  }, [apiConfig, logLevel]);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [isAtLatest, setIsAtLatest] = useState(true);
  const isAtLatestRef = useRef(true);
  const [unreadCount, setUnreadCount] = useState(0);
  const [mountTime] = useState(() => Date.now());

  const lastSeenRef = useRef<{ id: string; timestamp: number; seq: number } | null>(null);
  const prevScrollHeightRef = useRef(0);
  const prevOrderRef = useRef(settings.order);
  const prevViewModeRef = useRef(settings.viewMode);
  const jumpingToLatestRef = useRef(false);
  const jumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearJumpTimer = useCallback(() => {
    if (jumpTimerRef.current !== null) {
      clearTimeout(jumpTimerRef.current);
      jumpTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearJumpTimer, [clearJumpTimer]);

  const scrollToLatest = useCallback(
    (smooth = false) => {
      const el = scrollRef.current;
      if (el) {
        const top =
          settings.viewMode === 'stream' && settings.order === 'newest-bottom'
            ? el.scrollHeight
            : 0;
        if (smooth) {
          jumpingToLatestRef.current = true;
          clearJumpTimer();
          jumpTimerRef.current = setTimeout(() => {
            jumpingToLatestRef.current = false;
            jumpTimerRef.current = null;
          }, 500);
          el.scrollTo({ top, behavior: 'smooth' });
        } else {
          jumpingToLatestRef.current = false;
          clearJumpTimer();
          el.scrollTop = top;
        }
        prevScrollHeightRef.current = el.scrollHeight;
      }
      isAtLatestRef.current = true;
      setIsAtLatest(true);
      setUnreadCount(0);
    },
    [settings.order, settings.viewMode, clearJumpTimer],
  );

  // Reset scroll anchor to the latest edge whenever order or view mode switches.
  useLayoutEffect(() => {
    if (prevOrderRef.current !== settings.order || prevViewModeRef.current !== settings.viewMode) {
      prevOrderRef.current = settings.order;
      prevViewModeRef.current = settings.viewMode;
      scrollToLatest(false);
    }
  }, [settings.order, settings.viewMode, scrollToLatest]);

  // Follow the latest edge when pinned; otherwise count newly arrived logs and anchor scroll in newest-top mode.
  useLayoutEffect(() => {
    const el = scrollRef.current;
    const len = orderedLogs.length;

    if (len === 0) {
      lastSeenRef.current = null;
      setUnreadCount(0);
      if (el) prevScrollHeightRef.current = el.scrollHeight;
      return;
    }

    const latestLog = settings.order === 'newest-bottom' ? orderedLogs[len - 1] : orderedLogs[0];
    const prevSeen = lastSeenRef.current;
    let newlyArrived = 0;

    if (prevSeen === null) {
      lastSeenRef.current = {
        id: latestLog.id,
        timestamp: latestLog.timestamp,
        seq: parseLogSeq(latestLog.id),
      };
    } else if (isLogNewerThan(latestLog, prevSeen.timestamp, prevSeen.seq)) {
      if (settings.order === 'newest-bottom') {
        for (let i = len - 1; i >= 0; i--) {
          const item = orderedLogs[i];
          if (item.id === prevSeen.id || !isLogNewerThan(item, prevSeen.timestamp, prevSeen.seq)) {
            break;
          }
          newlyArrived += 1;
        }
      } else {
        for (let i = 0; i < len; i++) {
          const item = orderedLogs[i];
          if (item.id === prevSeen.id || !isLogNewerThan(item, prevSeen.timestamp, prevSeen.seq)) {
            break;
          }
          newlyArrived += 1;
        }
      }

      lastSeenRef.current = {
        id: latestLog.id,
        timestamp: latestLog.timestamp,
        seq: parseLogSeq(latestLog.id),
      };
    }

    if (settings.viewMode !== 'stream') {
      if (el) prevScrollHeightRef.current = el.scrollHeight;
      return;
    }

    if (isAtLatestRef.current) {
      if (el) {
        el.scrollTop = settings.order === 'newest-bottom' ? el.scrollHeight : 0;
        prevScrollHeightRef.current = el.scrollHeight;
      }
      return;
    }

    if (newlyArrived > 0) {
      setUnreadCount((count) => count + newlyArrived);
      if (el && settings.order === 'newest-top') {
        const delta = el.scrollHeight - prevScrollHeightRef.current;
        if (delta > 0) {
          el.scrollTop += delta;
        }
      }
    }

    if (el) {
      prevScrollHeightRef.current = el.scrollHeight;
    }
  }, [orderedLogs, settings.order, settings.viewMode]);

  const onScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
      prevScrollHeightRef.current = scrollHeight;

      if (settings.viewMode !== 'stream') return;

      const atLatest =
        settings.order === 'newest-bottom'
          ? scrollHeight - scrollTop - clientHeight < LOGS_SCROLL_EDGE_THRESHOLD
          : scrollTop < LOGS_SCROLL_EDGE_THRESHOLD;

      if (atLatest) {
        jumpingToLatestRef.current = false;
        clearJumpTimer();
        if (!isAtLatestRef.current) {
          isAtLatestRef.current = true;
          setIsAtLatest(true);
        }
        setUnreadCount(0);
      } else if (!jumpingToLatestRef.current && isAtLatestRef.current) {
        isAtLatestRef.current = false;
        setIsAtLatest(false);
      }
    },
    [settings.order, settings.viewMode, clearJumpTimer],
  );

  return {
    toggleIsRefreshPaused,
    reconnectStream,
    scrollRef,
    isAtLatest,
    unreadCount,
    mountTime,
    scrollToLatest,
    onScroll,
  };
}
