import type { ClashAPIConfig } from '~/types';

export type ClashAPIConfigWithAddedAt = ClashAPIConfig & { addedAt?: number };

export const TITLE_SEGMENT_KINDS = [
  'upload',
  'download',
  'uploadTotal',
  'downloadTotal',
  'connections',
  'memory',
  'backend',
  'version',
  'appTitle',
  'text',
] as const;

export type TitleSegmentKind = (typeof TITLE_SEGMENT_KINDS)[number];

/** One piece of the tab title. `id` equals `kind`, except for text pieces, which can repeat. */
export type TitleSegment = { id: string; kind: TitleSegmentKind; text?: string };

export type TabTitleConfig = {
  /** When false the tab shows the static page title. */
  enabled: boolean;
  segments: TitleSegment[];
  /** Placed between consecutive segments. */
  separator: string;
  refreshSeconds: number;
};
export type LogsOrder = 'newest-bottom' | 'newest-top';
export type LogsViewMode = 'stream' | 'grouped';

export type LogsSettings = {
  order: LogsOrder;
  viewMode: LogsViewMode;
  maxBufferSize: number;
  wrapLines: boolean;
  animateNewLogs: boolean;
  showGapDivider: boolean;
  keepInBackground: boolean;
};

export type StateApp = {
  selectedClashAPIConfigIndex: number;
  clashAPIConfigs: ClashAPIConfigWithAddedAt[];

  latencyTestUrl: string;
  latencyTestTimeout: number;
  // expected HTTP status for the delay test (e.g. '200/204' or '200-299'); '' = don't send
  latencyTestExpectedStatus: string;
  // when true, group latency tests use the group's backend-configured testUrl,
  // falling back to latencyTestUrl; single-proxy/provider tests always use latencyTestUrl
  preferBackendLatencyTestUrl: boolean;
  // client-side timeout (ms) for a proxy-provider health check; see PROVIDER_HEALTHCHECK_TIMEOUT
  providerHealthcheckTimeout: number;
  selectedChartStyleIndex: number;
  theme: string;

  collapsibleIsOpen: Record<string, boolean>;
  proxySortBy: string;
  hideUnavailableProxies: boolean;
  autoCloseOldConns: boolean;
  logStreamingPaused: boolean;
  logsSettings: LogsSettings;
  proxiesLayout: string;
  proxyGroupByProvider: boolean;
  tabTitle: TabTitleConfig;
};

export type DelayMapping = Record<
  string,
  { number?: number; failed?: boolean; testing?: boolean; updatedAt?: number }
>;
