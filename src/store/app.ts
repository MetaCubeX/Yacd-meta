import { atom, getDefaultStore } from 'jotai';
import { selectAtom } from 'jotai/utils';

import { DEFAULT_LATENCY_TEST_URL, PROVIDER_HEALTHCHECK_TIMEOUT } from '~/lib/constants';
import { loadState, saveState } from '~/lib/storage';
import { trimTrailingSlash } from '~/lib/utils';
import type { ClashAPIConfig } from '~/types';

import {
  type LogsSettings,
  type StateApp,
  type TabTitleConfig,
  TITLE_SEGMENT_KINDS,
} from './types';

const store = getDefaultStore();

const rootEl = document.documentElement;
type ThemeType = 'dark' | 'light' | 'auto';

const THEME_COLOR_DARK = '#111827';
const THEME_COLOR_LIGHT = '#eef2f6';

function syncThemeColorMeta(theme: ThemeType) {
  const darkMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"][media*="dark"]',
  );
  const lightMeta = document.querySelector<HTMLMetaElement>(
    'meta[name="theme-color"][media*="light"]',
  );
  if (darkMeta) {
    darkMeta.content = theme === 'light' ? THEME_COLOR_LIGHT : THEME_COLOR_DARK;
  }
  if (lightMeta) {
    lightMeta.content = theme === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
  }
}

function setTheme(theme: ThemeType = 'light') {
  if (theme === 'auto') {
    rootEl.setAttribute('data-theme', 'auto');
  } else if (theme === 'dark') {
    rootEl.setAttribute('data-theme', 'dark');
  } else {
    rootEl.setAttribute('data-theme', 'light');
  }
  syncThemeColorMeta(theme);
}

const defaultClashAPIConfig = {
  baseURL: document.getElementById('app')?.getAttribute('data-base-url') ?? 'http://127.0.0.1:9090',
  secret: '',
  addedAt: 0,
};

const defaultState: StateApp = {
  selectedClashAPIConfigIndex: 0,
  clashAPIConfigs: [defaultClashAPIConfig],

  latencyTestUrl: DEFAULT_LATENCY_TEST_URL,
  latencyTestTimeout: 5000,
  latencyTestExpectedStatus: '',
  preferBackendLatencyTestUrl: true,
  providerHealthcheckTimeout: PROVIDER_HEALTHCHECK_TIMEOUT,
  selectedChartStyleIndex: 0,
  theme: 'auto',

  collapsibleIsOpen: {},
  // how proxies are sorted in a group or provider
  proxySortBy: 'Natural',
  hideUnavailableProxies: false,
  autoCloseOldConns: true,
  logStreamingPaused: false,
  logsSettings: {
    order: 'newest-top',
    viewMode: 'stream',
    maxBufferSize: 1000,
    wrapLines: true,
    animateNewLogs: true,
    showGapDivider: true,
    keepInBackground: true,
  },
  proxiesLayout: 'double',
  proxyGroupByProvider: false,
  tabTitle: {
    enabled: true,
    segments: [
      { id: 'upload', kind: 'upload' },
      { id: 'download', kind: 'download' },
      { id: 'text:default', kind: 'text', text: '·' },
      { id: 'appTitle', kind: 'appTitle' },
    ],
    separator: ' ',
    refreshSeconds: 2,
  },
};

/** 持久化的值来自 localStorage，可能是旧版本写的或被手改过，形状不对就整个回落到默认值 */
function isTabTitleConfig(x: unknown): x is TabTitleConfig {
  if (typeof x !== 'object' || x === null) return false;
  const c = x as Partial<TabTitleConfig>;
  if (typeof c.enabled !== 'boolean' || typeof c.separator !== 'string') return false;
  if (typeof c.refreshSeconds !== 'number' || !(c.refreshSeconds > 0)) return false;
  if (!Array.isArray(c.segments)) return false;
  const ids = new Set<string>();
  for (const seg of c.segments) {
    if (typeof seg?.id !== 'string' || ids.has(seg.id)) return false;
    if (!(TITLE_SEGMENT_KINDS as readonly string[]).includes(seg.kind)) return false;
    if (seg.kind === 'text' ? typeof seg.text !== 'string' : seg.id !== seg.kind) return false;
    ids.add(seg.id);
  }
  return true;
}

const VALID_LOG_BUFFER_SIZES = new Set([300, 1000, 2000, 5000]);

function normalizeLogsSettings(raw: unknown): LogsSettings {
  const def = defaultState.logsSettings;
  if (typeof raw !== 'object' || raw === null) return { ...def };
  const r = raw as Partial<LogsSettings>;
  const order = r.order === 'newest-bottom' || r.order === 'newest-top' ? r.order : def.order;
  const viewMode = r.viewMode === 'stream' || r.viewMode === 'grouped' ? r.viewMode : def.viewMode;
  const maxBufferSize =
    typeof r.maxBufferSize === 'number' &&
    Number.isInteger(r.maxBufferSize) &&
    VALID_LOG_BUFFER_SIZES.has(r.maxBufferSize)
      ? r.maxBufferSize
      : def.maxBufferSize;
  return {
    order,
    viewMode,
    maxBufferSize,
    wrapLines: typeof r.wrapLines === 'boolean' ? r.wrapLines : def.wrapLines,
    animateNewLogs: typeof r.animateNewLogs === 'boolean' ? r.animateNewLogs : def.animateNewLogs,
    showGapDivider: typeof r.showGapDivider === 'boolean' ? r.showGapDivider : def.showGapDivider,
    keepInBackground:
      typeof r.keepInBackground === 'boolean' ? r.keepInBackground : def.keepInBackground,
  };
}

function parseConfigQueryString() {
  const { search } = window.location;
  const collector: Record<string, string> = {};
  if (typeof search !== 'string' || search === '') return collector;
  const qs = search.replace(/^\?/, '').split('&');
  for (let i = 0; i < qs.length; i++) {
    const [k, v] = qs[i].split('=');
    collector[k] = decodeURIComponent(v);
  }
  return collector;
}

const backendQueryKeys = ['hostname', 'port', 'secret'];

/**
 * 后端相关的 URL 参数只在本次加载生效一次，用完就从地址栏抹掉。
 * 切换后端是靠整页 reload 实现的（见 selectClashAPIConfig），参数留在地址栏
 * 会让每次 reload 都把刚选中的后端改写回参数指定的地址。
 */
function consumeBackendQueryString() {
  try {
    const url = new URL(window.location.href);
    for (const key of backendQueryKeys) url.searchParams.delete(key);
    window.history.replaceState(null, '', url.href);
  } catch {
    // ignore
  }
}

/**
 * 把 URL 参数指定的后端选中：已存在就选它，不存在就新增一条。
 * 不能就地改写当前选中的那条 —— 那会把用户存下来的后端地址覆盖掉。
 */
function applyBackendQueryString(s: StateApp, query: Record<string, string>, isFirstRun: boolean) {
  const curr = s.clashAPIConfigs[s.selectedClashAPIConfigIndex] ?? defaultClashAPIConfig;

  let url: URL;
  try {
    url = new URL(curr.baseURL);
  } catch {
    url = new URL(defaultClashAPIConfig.baseURL);
  }

  if (query.hostname) {
    if (query.hostname.indexOf('http') === 0) {
      url.href = query.hostname;
    } else {
      url.hostname = query.hostname;
    }
  }
  if (query.port) {
    url.port = query.port;
  }

  // url.href is a stringifier and it appends a trailing slash
  // that is not we want
  const baseURL = trimTrailingSlash(url.href);
  // 没给 secret 时只有地址没变才沿用当前的，别把 A 后端的密钥带到 B 后端上
  const secret = query.secret ?? (baseURL === curr.baseURL ? curr.secret : '');

  // 首次访问时列表里只有一条占位的默认后端，直接顶掉，不要留个连不上的空壳
  if (isFirstRun) {
    s.clashAPIConfigs = [{ baseURL, secret, addedAt: Date.now() }];
    s.selectedClashAPIConfigIndex = 0;
  } else {
    const idx = s.clashAPIConfigs.findIndex((x) => x.baseURL === baseURL && x.secret === secret);
    if (idx >= 0) {
      s.selectedClashAPIConfigIndex = idx;
    } else {
      s.clashAPIConfigs.push({ baseURL, secret, addedAt: Date.now() });
      s.selectedClashAPIConfigIndex = s.clashAPIConfigs.length - 1;
    }
  }

  saveState(s);
  consumeBackendQueryString();
}

function createInitialAppState(): StateApp {
  const persisted = loadState();
  const s: StateApp = {
    ...defaultState,
    ...persisted,
    clashAPIConfigs: [...(persisted?.clashAPIConfigs ?? defaultState.clashAPIConfigs)],
  };
  if (!isTabTitleConfig(s.tabTitle)) s.tabTitle = defaultState.tabTitle;
  s.logsSettings = normalizeLogsSettings(s.logsSettings);
  const query = parseConfigQueryString();

  if (backendQueryKeys.some((key) => query[key])) {
    applyBackendQueryString(s, query, !persisted);
  }

  if (query.theme === 'dark' || query.theme === 'light') {
    s.theme = query.theme;
  }
  if (query.title) {
    document.title = decodeURIComponent(query.title);
  }
  // set initial theme
  setTheme(s.theme as ThemeType);
  return s;
}

const appStateAtom = atom<StateApp>(createInitialAppState());

export const clashAPIConfigsAtom = atom((get) => get(appStateAtom).clashAPIConfigs);
export const selectedClashAPIConfigIndexAtom = atom(
  (get) => get(appStateAtom).selectedClashAPIConfigIndex,
);
export const clashAPIConfigAtom = atom((get) => {
  const app = get(appStateAtom);
  return app.clashAPIConfigs[app.selectedClashAPIConfigIndex];
});
export const themeAtom = atom((get) => get(appStateAtom).theme);
export const selectedChartStyleIndexAtom = atom((get) => get(appStateAtom).selectedChartStyleIndex);
export const collapsibleIsOpenAtom = atom((get) => get(appStateAtom).collapsibleIsOpen);
export const logStreamingPausedAtom = atom((get) => get(appStateAtom).logStreamingPaused);
export const logsSettingsAtom = atom((get) => get(appStateAtom).logsSettings);
export const tabTitleAtom = atom((get) => get(appStateAtom).tabTitle);

function pickProxiesAppConfig(s: StateApp) {
  return {
    proxySortBy: s.proxySortBy,
    hideUnavailableProxies: s.hideUnavailableProxies,
    autoCloseOldConns: s.autoCloseOldConns,
    proxiesLayout: s.proxiesLayout,
    proxyGroupByProvider: s.proxyGroupByProvider,
    latencyTestUrl: s.latencyTestUrl,
    latencyTestTimeout: s.latencyTestTimeout,
    latencyTestExpectedStatus: s.latencyTestExpectedStatus,
    preferBackendLatencyTestUrl: s.preferBackendLatencyTestUrl,
    providerHealthcheckTimeout: s.providerHealthcheckTimeout,
  };
}

function shallowEqualRecord<T extends Record<string, unknown>>(a: T, b: T): boolean {
  for (const key in a) {
    if (!Object.is(a[key], b[key])) return false;
  }
  return true;
}

export const proxiesAppConfigAtom = selectAtom(
  appStateAtom,
  pickProxiesAppConfig,
  shallowEqualRecord,
);

function findClashAPIConfigIndex(s: StateApp, { baseURL, secret }: ClashAPIConfig) {
  const arr = s.clashAPIConfigs;
  for (let i = 0; i < arr.length; i++) {
    const x = arr[i];
    if (x.baseURL === baseURL && x.secret === secret) return i;
  }
}

const SAVE_DEBOUNCE_MS = 600;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function persistAppState(state: StateApp, debounced: boolean) {
  if (saveTimer !== null) {
    clearTimeout(saveTimer);
    saveTimer = null;
  }
  if (debounced) {
    saveTimer = setTimeout(() => {
      saveTimer = null;
      saveState(store.get(appStateAtom));
    }, SAVE_DEBOUNCE_MS);
  } else {
    saveState(state);
  }
}

function commitAppState(updater: (prev: StateApp) => StateApp, debounced = false) {
  const prev = store.get(appStateAtom);
  const next = updater(prev);
  if (next === prev) return next;
  store.set(appStateAtom, next);
  persistAppState(next, debounced);
  return next;
}

function normalizeAlias(alias?: string) {
  const trimmed = alias?.trim();
  return trimmed ? trimmed : undefined;
}

export function addClashAPIConfig({ baseURL, secret, alias }: ClashAPIConfig) {
  const normalizedAlias = normalizeAlias(alias);
  commitAppState((prev) => {
    if (findClashAPIConfigIndex(prev, { baseURL, secret }) !== undefined) return prev;
    return {
      ...prev,
      clashAPIConfigs: [
        ...prev.clashAPIConfigs,
        {
          baseURL,
          secret,
          ...(normalizedAlias ? { alias: normalizedAlias } : {}),
          addedAt: Date.now(),
        },
      ],
    };
  });
}

export function removeClashAPIConfig({ baseURL, secret }: ClashAPIConfig) {
  commitAppState((prev) => {
    const idx = findClashAPIConfigIndex(prev, { baseURL, secret });
    if (idx === undefined) return prev;
    const clashAPIConfigs = prev.clashAPIConfigs.filter((_, i) => i !== idx);
    // 删掉的是选中项前面的条目时，选中项会左移一位，索引得跟着挪
    const selectedClashAPIConfigIndex =
      prev.selectedClashAPIConfigIndex > idx
        ? prev.selectedClashAPIConfigIndex - 1
        : prev.selectedClashAPIConfigIndex;
    return { ...prev, clashAPIConfigs, selectedClashAPIConfigIndex };
  });
}

/**
 * 选中一条后端并整页 reload。nextHash 给出时 reload 落到这个路由，不给就留在当前路由。
 */
export function selectClashAPIConfig({ baseURL, secret }: ClashAPIConfig, nextHash?: string) {
  const prev = store.get(appStateAtom);
  const idx = findClashAPIConfigIndex(prev, { baseURL, secret });
  if (idx === undefined) return;

  if (prev.selectedClashAPIConfigIndex !== idx) {
    commitAppState((s) => ({ ...s, selectedClashAPIConfigIndex: idx }));
  } else {
    persistAppState(prev, false);
  }

  // manual clean up is too complex
  // we just reload the app
  try {
    // replaceState 不触发 popstate，路由不会在 reload 前先渲染一次目标页
    if (nextHash) window.history.replaceState(null, '', nextHash);
    window.location.reload();
  } catch {
    // ignore
  }
}

/**
 * 就地修改一条已保存的后端。改的是当前选中的那条时整页 reload，理由同
 * selectClashAPIConfig：地址或密钥变了，在途的请求和 WebSocket 还连着旧后端，
 * 手动清理这些状态太复杂。
 */
export function updateClashAPIConfig(prevConfig: ClashAPIConfig, nextConfig: ClashAPIConfig) {
  const prev = store.get(appStateAtom);
  const idx = findClashAPIConfigIndex(prev, prevConfig);
  if (idx === undefined) return;

  const prevItem = prev.clashAPIConfigs[idx];
  const nextAlias = normalizeAlias(nextConfig.alias);
  const prevAlias = normalizeAlias(prevItem.alias);
  const wasSelected = prev.selectedClashAPIConfigIndex === idx;
  const duplicateIdx = findClashAPIConfigIndex(prev, nextConfig);
  const connectionChanged = duplicateIdx !== idx;

  if (!connectionChanged && nextAlias === prevAlias) return;

  commitAppState((s) => {
    if (connectionChanged && duplicateIdx !== undefined) {
      // 改成了另一条已存在的配置，去重：删掉正在编辑的这条，选中留下的那条
      const clashAPIConfigs = s.clashAPIConfigs
        .map((item, i) =>
          i === duplicateIdx && nextAlias !== undefined ? { ...item, alias: nextAlias } : item,
        )
        .filter((_, i) => i !== idx);
      const survivor = duplicateIdx > idx ? duplicateIdx - 1 : duplicateIdx;
      const selectedClashAPIConfigIndex = wasSelected
        ? survivor
        : s.selectedClashAPIConfigIndex > idx
          ? s.selectedClashAPIConfigIndex - 1
          : s.selectedClashAPIConfigIndex;
      return { ...s, clashAPIConfigs, selectedClashAPIConfigIndex };
    }

    const clashAPIConfigs = s.clashAPIConfigs.map((item, i) =>
      i === idx
        ? {
            baseURL: nextConfig.baseURL,
            secret: nextConfig.secret,
            ...(nextAlias ? { alias: nextAlias } : {}),
            addedAt: item.addedAt,
          }
        : item,
    );
    return { ...s, clashAPIConfigs };
  });

  // 仅修改别名时不中断在途请求与 WebSocket，地址或密钥变化时才整页 reload
  if (!wasSelected || !connectionChanged) return;
  try {
    window.location.reload();
  } catch {
    // ignore
  }
}

export function switchTheme(nextTheme = 'auto') {
  const currentTheme = store.get(appStateAtom).theme;
  if (currentTheme === nextTheme) return;
  setTheme(nextTheme as ThemeType);
  commitAppState((prev) => ({ ...prev, theme: nextTheme }));
}

export function selectChartStyleIndex(selectedChartStyleIndex: number | string) {
  commitAppState((prev) => ({
    ...prev,
    selectedChartStyleIndex: Number(selectedChartStyleIndex),
  }));
}

export function updateAppConfig<K extends keyof StateApp>(name: K, value: StateApp[K]) {
  commitAppState((prev) => ({ ...prev, [name]: value }));
}

export function updateLogsSettings(patch: Partial<LogsSettings>) {
  commitAppState((prev) => {
    const next = normalizeLogsSettings({ ...prev.logsSettings, ...patch });
    if (shallowEqualRecord(prev.logsSettings, next)) return prev;
    return { ...prev, logsSettings: next };
  });
}

export function updateCollapsibleIsOpen(prefix: string, name: string, v: boolean) {
  commitAppState(
    (prev) => ({
      ...prev,
      collapsibleIsOpen: { ...prev.collapsibleIsOpen, [`${prefix}:${name}`]: v },
    }),
    true,
  );
}

/** 一次性展开/收起同一前缀下的多个分组（代理页的「全部收起 / 全部展开」） */
export function updateCollapsibleIsOpenBulk(prefix: string, names: string[], v: boolean) {
  commitAppState((prev) => {
    let changed = false;
    const collapsibleIsOpen = { ...prev.collapsibleIsOpen };
    for (const name of names) {
      const key = `${prefix}:${name}`;
      if (Boolean(collapsibleIsOpen[key]) !== v) {
        collapsibleIsOpen[key] = v;
        changed = true;
      }
    }
    return changed ? { ...prev, collapsibleIsOpen } : prev;
  }, true);
}
