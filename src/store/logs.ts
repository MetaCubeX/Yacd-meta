import { atom, getDefaultStore } from 'jotai';

import { fetchLogs, getLogStreamStatus, reconnect, stop, subscribeLogStatus } from '~/api/logs';
import type { Log, LogLevel, LogsAPIConfig, LogsStreamStatus } from '~/types';

import { logsSettingsAtom } from './app';

export const OTHER_TAG_KEY = '__other__';

export const logFilterText = atom('');
export const logFilterRegexAtom = atom(false);
export const logFilterCaseSensitiveAtom = atom(false);
export const logFilterExcludeAtom = atom('');
export const logVisibleLevelsAtom = atom<Record<LogLevel, boolean>>({
  debug: true,
  info: true,
  warning: true,
  error: true,
});
export const logSelectedTagsAtom = atom<string[]>([]);
export const logTimeBucketRangeAtom = atom<[number, number] | null>(null);
export const logStreamStatusAtom = atom<LogsStreamStatus>(getLogStreamStatus());

type LogsBuffer = {
  logs: Log[];
  tail: number;
  capacity: number;
  version: number;
};

const store = getDefaultStore();

// Mutate `logs` in place on append and swap the outer wrapper object to notify derived atoms.
const logsBufferAtom = atom<LogsBuffer>({
  logs: [],
  tail: -1,
  capacity: store.get(logsSettingsAtom).maxBufferSize,
  version: 0,
});

function flattenBuffer({ logs, tail, capacity }: LogsBuffer): Log[] {
  const len = logs.length;
  if (len === 0 || tail < 0) return [];
  const ordered: Log[] = [];
  if (len >= capacity) {
    for (let i = tail + 1; i < len; i++) {
      ordered.push(logs[i]);
    }
  }
  for (let i = 0; i <= tail && i < len; i++) {
    ordered.push(logs[i]);
  }
  return ordered;
}

function resizeBuffer(buf: LogsBuffer, nextCapacity: number): LogsBuffer {
  const capacity = Math.max(1, Math.floor(nextCapacity));
  if (capacity === buf.capacity) return buf;
  const ordered = flattenBuffer(buf);
  const kept = ordered.length > capacity ? ordered.slice(ordered.length - capacity) : ordered;
  return {
    logs: kept,
    tail: kept.length - 1,
    capacity,
    version: buf.version + 1,
  };
}

export const logsForDisplayAtom = atom((get) => flattenBuffer(get(logsBufferAtom)));

export const appendLogAtom = atom(null, (get, set, log: Log) => {
  const targetCapacity = get(logsSettingsAtom).maxBufferSize;
  let buf = get(logsBufferAtom);
  if (buf.capacity !== targetCapacity) {
    buf = resizeBuffer(buf, targetCapacity);
  }
  const tail = buf.tail >= buf.capacity - 1 ? 0 : buf.tail + 1;
  buf.logs[tail] = log;
  set(logsBufferAtom, {
    logs: buf.logs,
    tail,
    capacity: buf.capacity,
    version: buf.version + 1,
  });
});

export const resizeLogsBufferAtom = atom(null, (get, set, nextCapacity: number) => {
  const buf = get(logsBufferAtom);
  const next = resizeBuffer(buf, nextCapacity);
  if (next !== buf) set(logsBufferAtom, next);
});

export const clearLogsAtom = atom(null, (get, set) => {
  const { capacity, version } = get(logsBufferAtom);
  set(logsBufferAtom, { logs: [], tail: -1, capacity, version: version + 1 });
});

let streamUnsub: (() => void) | null = null;
let statusBound = false;

function ensureStatusSync() {
  if (statusBound) return;
  statusBound = true;
  subscribeLogStatus((next) => {
    store.set(logStreamStatusAtom, next);
  });
}

ensureStatusSync();

const handleIncomingLog = (log: Log) => {
  store.set(appendLogAtom, log);
};

export function ensureLogsStream(apiConfig: LogsAPIConfig, isPaused: boolean) {
  ensureStatusSync();
  if (isPaused) {
    if (streamUnsub) {
      streamUnsub();
      streamUnsub = null;
    }
    if (getLogStreamStatus() !== 'paused') {
      stop();
    }
    return;
  }
  if (apiConfig.logLevel === 'uninit') return;

  if (streamUnsub) {
    streamUnsub();
    streamUnsub = null;
  }
  streamUnsub = fetchLogs(apiConfig, handleIncomingLog) ?? null;
}

export function pauseLogsStream() {
  ensureStatusSync();
  if (streamUnsub) {
    streamUnsub();
    streamUnsub = null;
  }
  stop();
}

export function resumeLogsStream(apiConfig: LogsAPIConfig) {
  ensureStatusSync();
  if (apiConfig.logLevel === 'uninit') return;
  if (streamUnsub) {
    streamUnsub();
    streamUnsub = null;
  }
  reconnect(apiConfig);
  streamUnsub = fetchLogs(apiConfig, handleIncomingLog) ?? null;
}

export function disconnectLogsStreamIfNeeded(keepInBackground: boolean) {
  if (keepInBackground) return;
  if (streamUnsub) {
    streamUnsub();
    streamUnsub = null;
  }
  stop();
}
