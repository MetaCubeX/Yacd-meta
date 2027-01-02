import { pad0 } from '~/lib/utils';
import type { Log, LogsAPIConfig, LogsStreamStatus } from '~/types';

import { buildLogsWebSocketURL, getURLAndInit } from './request-helper';

type AppendLogFn = (x: Log) => void;
type StatusListener = (status: LogsStreamStatus) => void;
type UnsubscribeFn = () => void;

enum WebSocketReadyState {
  Connecting = 0,
  Open = 1,
  Closing = 2,
  Closed = 3,
}

const endpoint = '/logs';
const textDecoder = new TextDecoder('utf-8');
const RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 15000] as const;

// Match `[Tag]` only at line start so mid-line IPv6 addresses or IP lists are not treated as tags.
const LEADING_TAG_RE = /^\s*\[([A-Za-z0-9_.\- /]{1,32})\]\s*([\s\S]*)$/;
// Classify unprefixed mihomo health-check logs (e.g. "Health Checked, ...", "Start New Health Checking ...").
const HEALTH_CHECK_PREFIX_RE =
  /^\s*(?:(?:Start|Finish)\s+(?:A|New)\s+)?Health\s+Check(?:ing|ed)?\b/i;
// Classify mihomo DoH upstream client logs emitted without a `[DNS]` prefix.
const DOH_DNS_PREFIX_RE =
  /^\s*(?:\[https?:\/\/[^\]]+\]\s+using HTTP\/\d|re-creating the http client due to requesting https?:\/\/)/i;

let seq = 0;
let decoded = '';
let ws: WebSocket | undefined;
let controller: AbortController | undefined;
let usingFetchFallback = false;
let currentConnStr = '';
let lastApiConfig: LogsAPIConfig | undefined;
let status: LogsStreamStatus = 'idle';
let stoppedManually = false;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let reconnectAttempt = 0;
// Monotonically incremented on every teardown/open so stale socket/fetch callbacks become no-ops.
let connectionGen = 0;

// The WS/fetch stream is a module-level singleton so switching away from and
// back to the Logs page doesn't tear down and re-handshake the connection.
const subscribers: AppendLogFn[] = [];
const statusListeners = new Set<StatusListener>();

function setStatus(next: LogsStreamStatus) {
  if (status === next) return;
  status = next;
  statusListeners.forEach((listener) => listener(next));
}

export function getLogStreamStatus(): LogsStreamStatus {
  return status;
}

export function subscribeLogStatus(listener: StatusListener): UnsubscribeFn {
  statusListeners.add(listener);
  listener(status);
  return function unsubscribe() {
    statusListeners.delete(listener);
  };
}

function broadcast(log: Log) {
  subscribers.forEach((listener) => listener(log));
}

function extractTag(payload: string): { tag: string; message: string } {
  const match = LEADING_TAG_RE.exec(payload);
  if (match) {
    const tag = match[1].trim();
    if (tag) return { tag, message: match[2] };
  }
  if (HEALTH_CHECK_PREFIX_RE.test(payload)) {
    return { tag: 'HealthCheck', message: payload };
  }
  if (DOH_DNS_PREFIX_RE.test(payload)) {
    return { tag: 'DNS', message: payload };
  }
  return { tag: '', message: payload };
}

function formatShortTime(d: Date) {
  const HH = pad0(d.getHours(), 2);
  const mm = pad0(d.getMinutes(), 2);
  const ss = pad0(d.getSeconds(), 2);
  const SSS = pad0(d.getMilliseconds(), 3);
  return `${HH}:${mm}:${ss}.${SSS}`;
}

function formatDate(d: Date, shortTime: string) {
  const YY = pad0(d.getFullYear() % 100, 2);
  const MM = pad0(d.getMonth() + 1, 2);
  const dd = pad0(d.getDate(), 2);
  return `${YY}-${MM}-${dd} ${shortTime}`;
}

function appendData(s: string) {
  const trimmed = s.trim();
  if (!trimmed) return;

  let parsed: { type?: unknown; payload?: unknown };
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    console.log('JSON.parse error', trimmed);
    return;
  }

  const now = new Date();
  const timestamp = now.getTime();
  const shortTime = formatShortTime(now);
  const time = formatDate(now, shortTime);
  const payload = typeof parsed.payload === 'string' ? parsed.payload : '';
  const type = typeof parsed.type === 'string' ? parsed.type : 'info';
  const { tag, message } = extractTag(payload);

  broadcast({
    id: `${timestamp}-${++seq}`,
    timestamp,
    time,
    shortTime,
    payload,
    type,
    tag,
    message,
  });
}

function makeConnStr(c: LogsAPIConfig) {
  const keys = Object.keys(c);
  keys.sort();
  return keys.map((k) => c[k as keyof LogsAPIConfig]).join('|');
}

function isConnectionLiveOrConnecting() {
  return (
    (ws !== undefined &&
      (ws.readyState === WebSocketReadyState.Connecting ||
        ws.readyState === WebSocketReadyState.Open)) ||
    usingFetchFallback
  );
}

function cancelReconnectTimer() {
  if (reconnectTimer !== null) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function teardown() {
  connectionGen++;
  cancelReconnectTimer();
  if (ws) {
    ws.close();
    ws = undefined;
  }
  if (controller) {
    controller.abort();
    controller = undefined;
  }
  usingFetchFallback = false;
  decoded = '';
}

function scheduleReconnect() {
  if (stoppedManually || !lastApiConfig || reconnectTimer !== null) return;
  const delay = RECONNECT_DELAYS_MS[Math.min(reconnectAttempt, RECONNECT_DELAYS_MS.length - 1)];
  reconnectAttempt++;
  const cfg = lastApiConfig;
  const scheduledGen = connectionGen;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (stoppedManually || scheduledGen !== connectionGen) return;
    openConnection(cfg);
  }, delay);
}

function subscribe(listener: AppendLogFn): UnsubscribeFn {
  subscribers.push(listener);
  return function unsubscribe() {
    const idx = subscribers.indexOf(listener);
    if (idx !== -1) subscribers.splice(idx, 1);
  };
}

function pump(reader: ReadableStreamDefaultReader<Uint8Array>, gen: number): Promise<void> {
  return reader.read().then(({ done, value }) => {
    if (gen !== connectionGen) return;

    const str = textDecoder.decode(value, { stream: !done });
    decoded += str;

    const splits = decoded.split('\n');
    const lastSplit = splits[splits.length - 1];

    for (let i = 0; i < splits.length - 1; i++) {
      appendData(splits[i]);
    }

    if (done) {
      appendData(lastSplit);
      decoded = '';
      usingFetchFallback = false;
      if (!stoppedManually) {
        setStatus('disconnected');
        scheduleReconnect();
      }
      return;
    }

    decoded = lastSplit;
    return pump(reader, gen);
  });
}

function fetchLogsWithFetch(apiConfig: LogsAPIConfig, gen: number) {
  if (gen !== connectionGen || usingFetchFallback) return;
  usingFetchFallback = true;

  controller = new AbortController();
  const signal = controller.signal;

  const { url, init } = getURLAndInit(apiConfig);
  fetch(url + endpoint + '?level=' + encodeURIComponent(apiConfig.logLevel), {
    ...init,
    signal,
  })
    .then((response) => {
      if (gen !== connectionGen) return;
      if (!response.ok || !response.body) {
        usingFetchFallback = false;
        if (!stoppedManually) {
          setStatus('disconnected');
          scheduleReconnect();
        }
        return;
      }
      reconnectAttempt = 0;
      setStatus('fallback');
      return pump(response.body.getReader(), gen);
    })
    .catch((err) => {
      if (gen !== connectionGen || signal.aborted) return;
      usingFetchFallback = false;
      decoded = '';
      console.log('GET /logs error:', err instanceof Error ? err.message : err);
      if (!stoppedManually) {
        setStatus('disconnected');
        scheduleReconnect();
      }
    });
}

function openConnection(apiConfig: LogsAPIConfig) {
  cancelReconnectTimer();
  const gen = ++connectionGen;
  lastApiConfig = apiConfig;
  setStatus('connecting');

  let socket: WebSocket;
  try {
    const url = buildLogsWebSocketURL(apiConfig, endpoint);
    socket = new WebSocket(url);
  } catch {
    fetchLogsWithFetch(apiConfig, gen);
    return;
  }

  ws = socket;
  let opened = false;
  let fellBack = false;

  socket.addEventListener('open', () => {
    if (gen !== connectionGen) return;
    opened = true;
    reconnectAttempt = 0;
    setStatus('live');
  });

  socket.addEventListener('message', (event) => {
    if (gen !== connectionGen) return;
    if (typeof event.data === 'string') {
      appendData(event.data);
    }
  });

  socket.addEventListener('error', () => {
    if (gen !== connectionGen) return;
    if (!opened && !fellBack) {
      fellBack = true;
      ws = undefined;
      fetchLogsWithFetch(apiConfig, gen);
    }
  });

  socket.addEventListener('close', () => {
    if (gen !== connectionGen) return;
    ws = undefined;
    if (stoppedManually || fellBack) return;
    setStatus('disconnected');
    scheduleReconnect();
  });
}

export function fetchLogs(
  apiConfig: LogsAPIConfig,
  appendLog: AppendLogFn,
): UnsubscribeFn | undefined {
  if (apiConfig.logLevel === 'uninit') return undefined;

  stoppedManually = false;
  const connStr = makeConnStr(apiConfig);
  if (isConnectionLiveOrConnecting() && connStr === currentConnStr) {
    return subscribe(appendLog);
  }

  reconnectAttempt = 0;
  teardown();
  currentConnStr = connStr;
  openConnection(apiConfig);
  return subscribe(appendLog);
}

/** Explicitly stop streaming, e.g. when the user pauses or disables background capture. */
export function stop() {
  stoppedManually = true;
  reconnectAttempt = 0;
  teardown();
  setStatus('paused');
}

/** Force a fresh connection, e.g. after changing log level or resuming. */
export function reconnect(apiConfig: LogsAPIConfig) {
  if (apiConfig.logLevel === 'uninit') return;
  stoppedManually = false;
  reconnectAttempt = 0;
  teardown();
  currentConnStr = makeConnStr(apiConfig);
  openConnection(apiConfig);
}
