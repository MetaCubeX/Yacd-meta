import { OTHER_TAG_KEY } from '~/store/logs';
import type { Log, LogLevel } from '~/types';

export const LOG_TYPES: Record<LogLevel, string> = {
  debug: 'debug',
  info: 'info',
  warning: 'warn',
  error: 'error',
};

export const LOG_LEVELS: readonly LogLevel[] = ['debug', 'info', 'warning', 'error'];
export const LOG_BUFFER_SIZE_OPTIONS: readonly number[] = [300, 1000, 2000, 5000];
export const LOGS_SCROLL_EDGE_THRESHOLD = 50;
export const LOGS_GAP_DIVIDER_MS = 5000;
export const LOGS_NEW_ANIMATION_WINDOW_MS = 900;

export type ParsedLogPayload = {
  kind: 'connection' | 'dns' | 'health' | 'plain';
  source?: string;
  target?: string;
  rule?: string;
  proxy?: string;
  dnsAction?: string;
  dnsDomain?: string;
  dnsResult?: string;
  healthStatus?: string;
  healthDetail?: string;
  raw: string;
};

export type TagGroupSummary = {
  key: string;
  label: string;
  isOther: boolean;
  count: number;
  warnCount: number;
  errorCount: number;
  latestTimestamp: number;
};

export type LogHistogramBucket = {
  start: number;
  end: number;
  debug: number;
  info: number;
  warning: number;
  error: number;
  total: number;
};

export type HighlightPart = { text: string; matched: boolean };

const CONNECTION_RE = /^(\S+)\s+-->\s+(\S+?)(?:\s+match\s+(.+?)\s+using\s+(.+))?$/;
const DNS_ACTION_RE = /^(cache hit|resolve)\s+(\S+)\s*(.*)$/i;
const DNS_ARROW_RE = /^(\S+)\s+-->\s+(.+)$/;
const HEALTH_RE =
  /^(Start New Health Checking|Start A Health Checking|Finish A Health Checking|Health Checked|Health Checking|Health Check),?\s*(.*)$/i;
const ENDPOINT_PORT_RE = /:\d+$/;
const CONNECTION_TAGS = new Set(['TCP', 'UDP', 'TUN', 'INBOUND']);

const DYNAMIC_TAG_PALETTE = [
  {
    badge: 'bg-cyan-500/12 text-cyan-700 dark:text-cyan-300',
    dot: 'bg-cyan-500',
  },
  {
    badge: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
    dot: 'bg-indigo-500',
  },
  {
    badge: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
  {
    badge: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  {
    badge: 'bg-rose-500/12 text-rose-700 dark:text-rose-300',
    dot: 'bg-rose-500',
  },
] as const;

const KNOWN_TAG_STYLES: Record<string, { badge: string; dot: string }> = {
  TCP: {
    badge: 'bg-accent-soft text-accent-soft-foreground',
    dot: 'bg-primary',
  },
  UDP: {
    badge: 'bg-udp-soft text-udp',
    dot: 'bg-udp',
  },
  DNS: {
    badge: 'bg-success-soft text-success',
    dot: 'bg-success',
  },
  RULE: {
    badge: 'bg-warn-soft text-warn',
    dot: 'bg-warn',
  },
  RULES: {
    badge: 'bg-warn-soft text-warn',
    dot: 'bg-warn',
  },
  ERROR: {
    badge: 'bg-destructive-soft text-destructive',
    dot: 'bg-destructive',
  },
  FATAL: {
    badge: 'bg-destructive-soft text-destructive',
    dot: 'bg-destructive',
  },
  HEALTHCHECK: {
    badge: 'bg-teal-500/12 text-teal-700 dark:text-teal-300',
    dot: 'bg-teal-500',
  },
  'HEALTH CHECK': {
    badge: 'bg-teal-500/12 text-teal-700 dark:text-teal-300',
    dot: 'bg-teal-500',
  },
};

const OTHER_TAG_STYLE = {
  badge: 'bg-badge text-muted-foreground',
  dot: 'bg-muted-foreground',
};

function resolveTagStyle(tag: string): { badge: string; dot: string } {
  if (!tag || tag === OTHER_TAG_KEY) return OTHER_TAG_STYLE;
  const upper = tag.toUpperCase();
  const known = KNOWN_TAG_STYLES[upper];
  if (known) return known;
  let hash = 0;
  for (let i = 0; i < upper.length; i++) {
    hash = (hash * 31 + upper.charCodeAt(i)) >>> 0;
  }
  return DYNAMIC_TAG_PALETTE[hash % DYNAMIC_TAG_PALETTE.length];
}

export function getTagBadgeClass(tag: string): string {
  return resolveTagStyle(tag).badge;
}

export function getTagDotClass(tag: string): string {
  return resolveTagStyle(tag).dot;
}

export function parseLogPayload(log: Log): ParsedLogPayload {
  const raw = log.message;
  const upperTag = log.tag.toUpperCase();

  if (upperTag === 'DNS') {
    const connMatch = CONNECTION_RE.exec(raw);
    if (connMatch && connMatch[3] && connMatch[4]) {
      return {
        kind: 'connection',
        source: connMatch[1],
        target: connMatch[2],
        rule: connMatch[3],
        proxy: connMatch[4],
        raw,
      };
    }

    const dnsActionMatch = DNS_ACTION_RE.exec(raw);
    if (dnsActionMatch) {
      const cleanedResult = dnsActionMatch[3].trim().replace(/^-->\s*/, '');
      return {
        kind: 'dns',
        dnsAction: dnsActionMatch[1],
        dnsDomain: dnsActionMatch[2],
        dnsResult: cleanedResult || undefined,
        raw,
      };
    }

    const dnsArrowMatch = DNS_ARROW_RE.exec(raw);
    if (dnsArrowMatch) {
      return {
        kind: 'dns',
        dnsDomain: dnsArrowMatch[1],
        dnsResult: dnsArrowMatch[2].trim(),
        raw,
      };
    }
  } else {
    const connMatch = CONNECTION_RE.exec(raw);
    if (connMatch) {
      const hasRouting = Boolean(connMatch[3] && connMatch[4]);
      const isEndpointPair =
        ENDPOINT_PORT_RE.test(connMatch[1]) && ENDPOINT_PORT_RE.test(connMatch[2]);
      if (hasRouting || CONNECTION_TAGS.has(upperTag) || isEndpointPair) {
        return {
          kind: 'connection',
          source: connMatch[1],
          target: connMatch[2],
          rule: connMatch[3] || undefined,
          proxy: connMatch[4] || undefined,
          raw,
        };
      }
    }
  }

  const healthMatch = HEALTH_RE.exec(raw);
  if (healthMatch) {
    return {
      kind: 'health',
      healthStatus: healthMatch[1],
      healthDetail: healthMatch[2].trim() || undefined,
      raw,
    };
  }

  return { kind: 'plain', raw };
}

const TAG_SORT_ORDER = [
  'DNS',
  'TCP',
  'UDP',
  'RULE',
  'RULES',
  'SNIFFER',
  'HEALTHCHECK',
  'HEALTH CHECK',
  'TUN',
  'TLS',
  'INBOUND',
  'PROVIDER',
  'API',
] as const;

const TAG_SORT_PRIORITY = new Map<string, number>(TAG_SORT_ORDER.map((tag, index) => [tag, index]));

export function compareLogTagKeys(aKey: string, bKey: string): number {
  if (aKey === bKey) return 0;
  if (aKey === OTHER_TAG_KEY) return 1;
  if (bKey === OTHER_TAG_KEY) return -1;

  const aRank = TAG_SORT_PRIORITY.get(aKey.toUpperCase());
  const bRank = TAG_SORT_PRIORITY.get(bKey.toUpperCase());
  if (aRank !== undefined && bRank !== undefined) return aRank - bRank;
  if (aRank !== undefined) return -1;
  if (bRank !== undefined) return 1;

  return aKey.localeCompare(bKey, undefined, { sensitivity: 'base' });
}

export function summarizeLogTags(logs: Log[]): TagGroupSummary[] {
  const groups = new Map<string, TagGroupSummary>();

  for (const log of logs) {
    const isOther = !log.tag;
    const key = isOther ? OTHER_TAG_KEY : log.tag;
    let entry = groups.get(key);
    if (!entry) {
      entry = {
        key,
        label: isOther ? '' : log.tag,
        isOther,
        count: 0,
        warnCount: 0,
        errorCount: 0,
        latestTimestamp: log.timestamp,
      };
      groups.set(key, entry);
    }
    entry.count += 1;
    if (log.type === 'warning') entry.warnCount += 1;
    else if (log.type === 'error') entry.errorCount += 1;
    if (log.timestamp > entry.latestTimestamp) entry.latestTimestamp = log.timestamp;
  }

  return Array.from(groups.values()).sort((a, b) => compareLogTagKeys(a.key, b.key));
}

export function computeLogHistogram(
  logs: Log[],
  bucketMs = 2000,
  bucketCount = 30,
): LogHistogramBucket[] {
  if (logs.length === 0 || bucketMs <= 0 || bucketCount <= 0) return [];

  let minTs = logs[0].timestamp;
  let maxTs = logs[0].timestamp;
  for (let i = 1; i < logs.length; i++) {
    const ts = logs[i].timestamp;
    if (ts < minTs) minTs = ts;
    if (ts > maxTs) maxTs = ts;
  }

  let effectiveBucketMs = bucketMs;
  let end = (Math.floor(maxTs / effectiveBucketMs) + 1) * effectiveBucketMs;
  let start = end - effectiveBucketMs * bucketCount;

  if (minTs < start) {
    const span = maxTs - minTs;
    effectiveBucketMs = Math.max(bucketMs, Math.ceil((span + 1) / bucketCount));
    start = Math.floor(minTs / effectiveBucketMs) * effectiveBucketMs;
    end = start + effectiveBucketMs * bucketCount;
    if (maxTs >= end) {
      effectiveBucketMs = Math.max(effectiveBucketMs, Math.ceil((maxTs - start + 1) / bucketCount));
    }
  }

  const buckets: LogHistogramBucket[] = Array.from({ length: bucketCount }, (_, i) => ({
    start: start + i * effectiveBucketMs,
    end: start + (i + 1) * effectiveBucketMs,
    debug: 0,
    info: 0,
    warning: 0,
    error: 0,
    total: 0,
  }));

  for (const log of logs) {
    const rawIdx = Math.floor((log.timestamp - start) / effectiveBucketMs);
    const idx = Math.min(bucketCount - 1, Math.max(0, rawIdx));
    const bucket = buckets[idx];
    if (log.type === 'debug') {
      bucket.debug += 1;
      bucket.total += 1;
    } else if (log.type === 'info') {
      bucket.info += 1;
      bucket.total += 1;
    } else if (log.type === 'warning') {
      bucket.warning += 1;
      bucket.total += 1;
    } else if (log.type === 'error') {
      bucket.error += 1;
      bucket.total += 1;
    }
  }

  return buckets;
}

export function buildSearchMatcher(
  query: string,
  useRegex: boolean,
  caseSensitive: boolean,
): { matcher: RegExp | null; error: boolean } {
  if (!query) return { matcher: null, error: false };
  const flags = caseSensitive ? 'g' : 'gi';
  const pattern = useRegex ? query : query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try {
    return { matcher: new RegExp(pattern, flags), error: false };
  } catch {
    return { matcher: null, error: true };
  }
}

export function splitHighlightParts(text: string, matcher: RegExp | null): HighlightPart[] {
  if (!matcher || !text) return [{ text, matched: false }];
  const flags = matcher.flags.includes('g') ? matcher.flags : `${matcher.flags}g`;
  const re = new RegExp(matcher.source, flags);
  const parts: HighlightPart[] = [];
  let lastIndex = 0;

  while (true) {
    const match = re.exec(text);
    if (!match) break;
    if (match[0].length === 0) {
      re.lastIndex += 1;
      if (re.lastIndex > text.length) break;
      continue;
    }
    if (match.index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, match.index), matched: false });
    }
    parts.push({ text: match[0], matched: true });
    lastIndex = match.index + match[0].length;
  }

  if (parts.length === 0) return [{ text, matched: false }];
  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex), matched: false });
  }
  return parts;
}

export function formatLogLineForCopy(log: Log): string {
  return `${log.time} [${log.type.toUpperCase()}] ${log.payload}`;
}

function formatExportTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export function exportLogsFile(logs: Log[], format: 'txt' | 'json'): void {
  const isJson = format === 'json';
  const content = isJson
    ? JSON.stringify(logs, null, 2)
    : logs.map(formatLogLineForCopy).join('\n');
  const mime = isJson ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';
  const ext = isJson ? 'json' : 'log';
  const filename = `yacd-logs-${formatExportTimestamp(new Date())}.${ext}`;

  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
