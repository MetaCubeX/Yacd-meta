export type ClashAPIConfig = {
  baseURL: string;
  secret?: string;
  alias?: string;
};

export type LogsAPIConfig = ClashAPIConfig & { logLevel: string };

export type LogLevel = 'debug' | 'info' | 'warning' | 'error';

export type LogsStreamStatus =
  | 'idle'
  | 'connecting'
  | 'live'
  | 'fallback'
  | 'paused'
  | 'disconnected';

export type Log = {
  id: string;
  timestamp: number;
  time: string;
  shortTime: string;
  payload: string;
  type: string;
  /** Leading `[Tag]` extracted from payload (e.g. "DNS", "TCP", "Rule"); empty string when unprefixed. */
  tag: string;
  /** Payload with leading `[Tag]` stripped; equals payload when tag is empty. */
  message: string;
};
