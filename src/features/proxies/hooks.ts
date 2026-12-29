import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from '@tanstack/react-query';
import { useAtom, useAtomValue } from 'jotai';
import * as React from 'react';

import * as connAPI from '~/api/connections';
import * as proxiesAPI from '~/api/proxies';
import { readErrorMessage } from '~/api/request-helper';
import type { FormattedProxyProvider, ProxiesMapping, ProxyItem } from '~/api/types';
import i18n from '~/i18n';
import { updateCollapsibleIsOpenBulk } from '~/store/app';
import {
  delayPatchesAtom,
  proxyFilterText,
  proxyGroupKindFilter,
  setDelayPatch,
} from '~/store/proxies';
import { toast } from '~/store/toast';
import { DelayMapping } from '~/store/types';
import { ClashAPIConfig } from '~/types';

import {
  filterAvailableProxiesAndSort,
  findReselectedGroups,
  formatProxyProviders,
  GroupKind,
  groupKindOf,
  GroupNows,
  matchesFilter,
  mergeDelayMapping,
  parseFilterSegments,
  ProxiesAppConfig,
  resolveChain,
  resolveGroupTestUrl,
  retrieveGroupNamesFrom,
  snapshotGroupNows,
  splitItemsByLayout,
  withTimeout,
} from './utils';

const { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } = React;

const PROXIES_QUERY_KEY = '/proxies';

type SwitchTo = { groupName: string; itemName: string };

export type ProxiesData = {
  proxies: ProxiesMapping;
  groupNames: string[];
  proxyProviders: FormattedProxyProvider[];
  /** 不属于任何提供商的节点，只有这批能单独调 /proxies/{name}/delay */
  dangleProxyNames: string[];
};

async function fetchProxiesData(apiConfig: ClashAPIConfig): Promise<ProxiesData> {
  const [proxiesData, providersData] = await Promise.all([
    proxiesAPI.fetchProxies(apiConfig),
    proxiesAPI.fetchProviderProxies(apiConfig),
  ]);

  const { providers: proxyProviders, proxies: providerProxies } = formatProxyProviders(
    providersData.providers,
  );
  const proxies = { ...providerProxies, ...proxiesData.proxies };
  // /proxies 的同名条目会盖掉 provider 那份，把 providerName 补回去
  for (const name of Object.keys(providerProxies)) {
    if (proxies[name]) {
      proxies[name] = { ...proxies[name], providerName: providerProxies[name].providerName };
    }
  }

  const [groupNames, proxyNames] = retrieveGroupNamesFrom(proxies);
  const dangleProxyNames = proxyNames.filter((name) => !providerProxies[name]);

  return { proxies, groupNames, proxyProviders, dangleProxyNames };
}

export const proxiesQueryOptions = (apiConfig: ClashAPIConfig) =>
  queryOptions({
    queryKey: [PROXIES_QUERY_KEY, apiConfig],
    queryFn: () => fetchProxiesData(apiConfig),
    // 窗口重新聚焦时是否重拉由 staleTime 决定，30s 是旧实现手写的那个窗口
    staleTime: 30_000,
  });

export function useProxiesQuery(apiConfig: ClashAPIConfig) {
  return useSuspenseQuery(proxiesQueryOptions(apiConfig));
}

/**
 * Non-suspense variant sharing the /proxies query cache. Used by pages such as
 * Connections that should not suspend their main view while proxies are loading.
 */
export function useProxiesQueryNoSuspense(apiConfig: ClashAPIConfig) {
  return useQuery(proxiesQueryOptions(apiConfig));
}

/**
 * 缓存的读写入口。这里刻意不订阅查询——ProxyGroup / ProxyProvider 只在触发动作时
 * 需要读数据，订阅了会让它们跟着每次刷新重渲染，memo 就白做了。
 */
function useProxiesCache(apiConfig: ClashAPIConfig) {
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => [PROXIES_QUERY_KEY, apiConfig], [apiConfig]);

  const getData = useCallback(
    () => queryClient.getQueryData<ProxiesData>(queryKey),
    [queryClient, queryKey],
  );
  const invalidate = useCallback(
    () => queryClient.invalidateQueries({ queryKey }),
    [queryClient, queryKey],
  );

  return { queryClient, queryKey, getData, invalidate };
}

/**
 * 展示用的延迟表。合并规则见 utils 的 mergeDelayMapping；这里把上一轮结果留在 ref 里，
 * 逐项复用引用，否则批量测速时每次刷新都会让所有 Proxy 的 memo 失效。
 */
export function useDelayMapping(proxies: ProxiesMapping, dataUpdatedAt: number): DelayMapping {
  const patches = useAtomValue(delayPatchesAtom);
  const cache = useRef<{
    proxies: ProxiesMapping;
    patches: DelayMapping;
    dataUpdatedAt: number;
    result: DelayMapping;
  } | null>(null);

  const prev = cache.current;
  if (
    !prev ||
    prev.proxies !== proxies ||
    prev.patches !== patches ||
    prev.dataUpdatedAt !== dataUpdatedAt
  ) {
    const result = mergeDelayMapping(prev ? prev.result : {}, proxies, patches, dataUpdatedAt);
    const next = { proxies, patches, dataUpdatedAt, result };
    cache.current = next;
    return next.result;
  }
  return prev.result;
}

const noop = (): null => null;

// mihomo 的 URLTest 组把选中结果缓存 10s（adapter/outboundgroup/urltest.go 的 fastSingle），
// 测速刚结束时读到的 now 可能还是旧节点
const RECHECK_AFTER_TEST_MS = 11_000;

async function closeConnsOffLeaf(apiConfig: ClashAPIConfig, targets: [string, string][]) {
  if (targets.length === 0) return;
  const res = await connAPI.fetchConns(apiConfig);
  if (!res.ok) {
    console.log('unable to fetch all connections', res.statusText);
    return;
  }
  const { connections }: connAPI.ConnectionsData = await res.json();
  // 没有连接时 mihomo 返回 "connections": null
  const ids = (connections ?? [])
    // chains 逐层带上组名，嵌套了 group 的连接同样命中
    .filter(({ chains }) =>
      targets.some(([group, leaf]) => chains.includes(group) && !chains.includes(leaf)),
    )
    .map(({ id }) => id);
  await Promise.all(ids.map((id) => connAPI.closeConnById(apiConfig, id).catch(noop)));
}

function closePrevConns(apiConfig: ClashAPIConfig, proxies: ProxiesMapping, switchTo: SwitchTo) {
  const leaf = resolveChain(proxies, switchTo.groupName, switchTo.itemName)[0];
  closeConnsOffLeaf(apiConfig, [[switchTo.groupName, leaf]]).catch(noop);
}

function useRefreshAfterLatencyTest(apiConfig: ClashAPIConfig, autoCloseOldConns: boolean) {
  const { queryClient, queryKey, getData } = useProxiesCache(apiConfig);

  const snapshot = useCallback(() => snapshotGroupNows(getData()?.proxies ?? {}), [getData]);

  const refresh = useCallback(
    (before: GroupNows | undefined) => {
      const round = async () => {
        const data = await queryClient.fetchQuery({
          queryKey,
          queryFn: () => fetchProxiesData(apiConfig),
          staleTime: 0,
        });
        if (autoCloseOldConns && before) {
          await closeConnsOffLeaf(apiConfig, findReselectedGroups(before, data.proxies));
        }
      };
      // 不随组件卸载取消：测完立刻切走页面时，旧连接也要断
      setTimeout(() => round().catch(noop), RECHECK_AFTER_TEST_MS);
      return round().catch(noop);
    },
    [queryClient, queryKey, apiConfig, autoCloseOldConns],
  );

  return { snapshot, refresh };
}

/** 切换节点：先乐观改缓存，失败回滚并弹出后端给的原因 */
export function useSwitchProxy(apiConfig: ClashAPIConfig, autoCloseOldConns: boolean) {
  const { queryClient, queryKey, getData, invalidate } = useProxiesCache(apiConfig);

  const { mutate } = useMutation({
    mutationFn: async ({ groupName, itemName }: SwitchTo) => {
      const res = await proxiesAPI.requestToSwitchProxy(apiConfig, groupName, itemName);
      if (!res.ok) throw new Error(await readErrorMessage(res, 'Error switch proxy'));
    },
    onMutate: async ({ groupName, itemName }: SwitchTo) => {
      await queryClient.cancelQueries({ queryKey });
      const snapshot = getData();
      queryClient.setQueryData<ProxiesData>(queryKey, (old) => {
        const group = old?.proxies[groupName];
        if (!old || !group?.now) return old;
        return {
          ...old,
          proxies: { ...old.proxies, [groupName]: { ...group, now: itemName } },
        };
      });
      return { snapshot };
    },
    onError: (err, { groupName }, ctx) => {
      console.error('Error switch proxy', err);
      if (ctx?.snapshot) queryClient.setQueryData(queryKey, ctx.snapshot);
      toast('error', i18n.t('switch_proxy_failed', { group: groupName, message: err.message }));
    },
    onSuccess: (_data, switchTo) => {
      if (!autoCloseOldConns) return;
      const data = getData();
      if (data) closePrevConns(apiConfig, data.proxies, switchTo);
    },
    onSettled: () => invalidate(),
  });

  return useCallback(
    (groupName: string, itemName: string) => mutate({ groupName, itemName }),
    [mutate],
  );
}

/** Release a manual override without running a latency test for the whole group. */
export function useResumeAutomaticSelection(
  apiConfig: ClashAPIConfig,
  autoCloseOldConns: boolean,
): [(groupName: string) => void, boolean] {
  const { queryClient, queryKey } = useProxiesCache(apiConfig);
  const { mutate, isPending } = useMutation({
    mutationFn: async (groupName: string) => {
      const res = await proxiesAPI.requestToUnfixProxy(apiConfig, groupName);
      if (!res.ok) {
        throw new Error(await readErrorMessage(res, 'Error resume automatic selection'));
      }
    },
    onError: (err, groupName) => {
      console.error('Error resume automatic selection', err);
      toast(
        'error',
        i18n.t('resume_automatic_selection_failed', { group: groupName, message: err.message }),
      );
    },
    onSuccess: async (_data, groupName) => {
      // The backend has already released the pin, so drop `fixed` right away; the refetch
      // below only exists to learn the new `now`.
      queryClient.setQueryData<ProxiesData>(queryKey, (old) => {
        const group = old?.proxies[groupName];
        if (!old || !group) return old;
        return {
          ...old,
          proxies: { ...old.proxies, [groupName]: { ...group, fixed: undefined } },
        };
      });
      // Anything thrown from onSuccess turns the mutation into an error and fires onError,
      // which would report a successful DELETE as a failed resume.
      let data: ProxiesData;
      try {
        data = await queryClient.fetchQuery({
          queryKey,
          queryFn: () => fetchProxiesData(apiConfig),
          staleTime: 0,
        });
      } catch {
        return;
      }
      const now = data.proxies[groupName]?.now;
      if (autoCloseOldConns && now) {
        closePrevConns(apiConfig, data.proxies, { groupName, itemName: now });
      }
    },
  });

  return [mutate, isPending];
}

/**
 * 单个节点测速。结果只落在 delay patch 里，不动查询缓存——后端的 history 会在
 * 下一次刷新时带上同样的数字。失败原因走 toast，patch 里只留 failed 标志。
 * silent 供批量测速用：几百个节点各弹一条通知没法看。
 */
export function useTestProxyLatency(apiConfig: ClashAPIConfig, appConfig: ProxiesAppConfig) {
  const { latencyTestUrl, latencyTestTimeout, latencyTestExpectedStatus } = appConfig;

  return useCallback(
    async (name: string, providerName?: string, options?: { silent?: boolean }) => {
      setDelayPatch(name, { testing: true, failed: false });

      let delayNumber: number | undefined;
      let message = '';
      try {
        const res = providerName
          ? await proxiesAPI.healthcheckProviderProxy(
              apiConfig,
              providerName,
              name,
              latencyTestUrl,
              latencyTestTimeout,
              latencyTestExpectedStatus,
            )
          : await proxiesAPI.requestDelayForProxy(
              apiConfig,
              name,
              latencyTestUrl,
              latencyTestTimeout,
              latencyTestExpectedStatus,
            );
        if (res.ok) {
          const body = await res.json().catch((): undefined => undefined);
          delayNumber = body?.delay;
        } else {
          message = await readErrorMessage(res, `Error test latency: ${name}`);
        }
      } catch (err) {
        console.error(`Error test latency: ${name}`, err);
        message = (err as Error).message || 'Request failed';
      }

      const number = typeof delayNumber === 'number' && delayNumber > 0 ? delayNumber : undefined;
      const failed = Boolean(message) || number === undefined;
      setDelayPatch(name, { number, failed, testing: false });
      if (failed && !options?.silent) {
        toast('error', i18n.t('test_latency_failed', { name, message: message || 'Timeout' }));
      }
    },
    [apiConfig, latencyTestUrl, latencyTestTimeout, latencyTestExpectedStatus],
  );
}

async function healthcheckProvider(apiConfig: ClashAPIConfig, name: string, timeout: number) {
  await withTimeout(timeout, async (signal) => {
    try {
      await proxiesAPI.healthcheckProviderByName(apiConfig, name, signal);
    } catch (err) {
      // 客户端超时触发的 AbortError 也走这里，忽略即可
    }
  });
}

/** 整组测速：/group/{name}/delay 一次请求测完整组，mihomo 和 sing-box 都支持 */
export function useTestGroupLatency(
  apiConfig: ClashAPIConfig,
  appConfig: ProxiesAppConfig,
): [(groupName: string) => void, boolean] {
  const { getData } = useProxiesCache(apiConfig);
  const { snapshot, refresh } = useRefreshAfterLatencyTest(apiConfig, appConfig.autoCloseOldConns);
  const { latencyTestTimeout, latencyTestExpectedStatus } = appConfig;

  const { mutate, isPending } = useMutation({
    mutationFn: async (groupName: string) => {
      const group = getData()?.proxies[groupName];
      await proxiesAPI.requestDelayForProxyGroup(
        apiConfig,
        groupName,
        resolveGroupTestUrl(group, appConfig),
        latencyTestTimeout,
        latencyTestExpectedStatus,
      );
    },
    onMutate: snapshot,
    onSettled: (_data, _err, _vars, before) => refresh(before),
  });

  return [mutate, isPending];
}

/** 「全部测速」：先并发测所有独立节点，再逐个跑提供商的健康检查 */
export function useTestAllLatency(
  apiConfig: ClashAPIConfig,
  appConfig: ProxiesAppConfig,
): [() => void, boolean] {
  const { getData } = useProxiesCache(apiConfig);
  const { snapshot, refresh } = useRefreshAfterLatencyTest(apiConfig, appConfig.autoCloseOldConns);
  const testProxy = useTestProxyLatency(apiConfig, appConfig);
  const { providerHealthcheckTimeout } = appConfig;

  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      const data = getData();
      if (!data) return;
      await Promise.all(
        data.dangleProxyNames.map((name) => testProxy(name, undefined, { silent: true })),
      );
      // 一个一个来，每个都设上限，免得某个慢提供商拖住整轮
      for (const provider of data.proxyProviders) {
        await healthcheckProvider(apiConfig, provider.name, providerHealthcheckTimeout);
      }
    },
    onMutate: snapshot,
    onSettled: (_data, _err, _vars, before) => refresh(before),
  });

  return [mutate, isPending];
}

export function useHealthcheckProvider(
  apiConfig: ClashAPIConfig,
  appConfig: ProxiesAppConfig,
): [(name: string) => void, boolean] {
  const { snapshot, refresh } = useRefreshAfterLatencyTest(apiConfig, appConfig.autoCloseOldConns);
  const { mutate, isPending } = useMutation({
    mutationFn: (name: string) =>
      healthcheckProvider(apiConfig, name, appConfig.providerHealthcheckTimeout),
    onMutate: snapshot,
    onSettled: (_data, _err, _name, before) => refresh(before),
  });
  return [mutate, isPending];
}

export function useUpdateProviderItem(
  apiConfig: ClashAPIConfig,
): [(name: string) => void, boolean] {
  const { invalidate } = useProxiesCache(apiConfig);
  const { mutate, isPending } = useMutation({
    mutationFn: (name: string) => proxiesAPI.updateProviderByName(apiConfig, name),
    onSettled: () => invalidate(),
  });
  return [mutate, isPending];
}

export function useUpdateProviderItems(
  apiConfig: ClashAPIConfig,
  names: string[],
): [() => void, boolean] {
  const { invalidate } = useProxiesCache(apiConfig);
  const { mutate, isPending } = useMutation({
    mutationFn: async () => {
      for (const name of names) {
        await proxiesAPI.updateProviderByName(apiConfig, name).catch(noop);
      }
    },
    onSettled: () => invalidate(),
  });
  return [mutate, isPending];
}

const EMPTY_SEGMENTS: string[] = [];

/** 搜索框当前的分词，空数组表示没有搜索 */
export function useFilterSegments(): string[] {
  const filterText = useAtomValue(proxyFilterText);
  return useMemo(() => parseFilterSegments(filterText), [filterText]);
}

export function useFilteredAndSorted(
  all: string[],
  delay: DelayMapping,
  hideUnavailableProxies: boolean,
  proxySortBy: string,
  proxies?: ProxiesMapping,
  /** 组名本身命中搜索时，组内节点就不再过滤，整组原样展示 */
  skipTextFilter = false,
) {
  const segments = useFilterSegments();
  const effectiveSegments = skipTextFilter ? EMPTY_SEGMENTS : segments;
  return useMemo(
    () =>
      filterAvailableProxiesAndSort(
        all,
        delay,
        hideUnavailableProxies,
        effectiveSegments,
        proxySortBy,
        proxies,
      ),
    [all, delay, hideUnavailableProxies, effectiveSegments, proxySortBy, proxies],
  );
}

/** 代理组：组名命中，或组内有节点命中，才留在列表里 */
export function useVisibleGroupNames(groupNames: string[], proxies: ProxiesMapping): string[] {
  const segments = useFilterSegments();
  return useMemo(() => {
    if (segments.length === 0) return groupNames;
    return groupNames.filter((name) => {
      if (matchesFilter(name, segments)) return true;
      const group = proxies[name] as (ProxyItem & { all?: string[] }) | undefined;
      return (group?.all ?? []).some((n) => matchesFilter(n, segments));
    });
  }, [groupNames, proxies, segments]);
}

export type GroupKindFilter = 'all' | GroupKind;

/**
 * 按组类型（策略组 / 节点组）再筛一遍搜索后的组。
 *
 * 配置里只有一类组时筛选没有意义，`available` 为 false，返回的 filter 也恒为 all，
 * 免得之前选的类型在换了后端配置后把所有组都藏起来。`available` 看的是全部组，
 * 搜索不会让筛选栏消失；`counts` 看的是搜索后的组。
 */
export function useGroupKindFilter(
  groupNames: string[],
  visibleGroupNames: string[],
  proxies: ProxiesMapping,
) {
  const [storedFilter, setFilter] = useAtom(proxyGroupKindFilter);

  const kinds = useMemo(() => {
    const map = new Map<string, GroupKind>();
    for (const name of groupNames) {
      const group = proxies[name];
      if (group) map.set(name, groupKindOf(group, proxies));
    }
    return map;
  }, [groupNames, proxies]);

  const available = useMemo(() => {
    const values = [...kinds.values()];
    return values.includes('policy') && values.includes('node');
  }, [kinds]);

  const counts = useMemo(() => {
    const c: Record<GroupKindFilter, number> = {
      all: visibleGroupNames.length,
      policy: 0,
      node: 0,
    };
    for (const name of visibleGroupNames) {
      const kind = kinds.get(name);
      if (kind) c[kind] += 1;
    }
    return c;
  }, [visibleGroupNames, kinds]);

  const filter: GroupKindFilter = available ? storedFilter : 'all';

  const filteredGroupNames = useMemo(
    () =>
      filter === 'all'
        ? visibleGroupNames
        : visibleGroupNames.filter((name) => kinds.get(name) === filter),
    [filter, visibleGroupNames, kinds],
  );

  return { available, filter, setFilter, counts, groupNames: filteredGroupNames };
}

/** 提供商：同上，名称命中或旗下有节点命中 */
export function useVisibleProviders(providers: FormattedProxyProvider[]): FormattedProxyProvider[] {
  const segments = useFilterSegments();
  return useMemo(() => {
    if (segments.length === 0) return providers;
    return providers.filter(
      (p) => matchesFilter(p.name, segments) || p.proxies.some((n) => matchesFilter(n, segments)),
    );
  }, [providers, segments]);
}

/**
 * 搜索时，仅因为「组内节点命中」才留下来的卡片会自动展开——否则只能看到一排
 * 圆点，还得手动点开才能看见搜到的节点。用户手动收起时用本地 override 记下来，
 * 不写进持久化的折叠状态；搜索词一变就重置。
 */
export function useFilterAwareCollapse({
  isOpen,
  nameMatched,
  onToggle,
}: {
  isOpen: boolean;
  nameMatched: boolean;
  onToggle: (next: boolean) => void;
}): [boolean, () => void] {
  const segments = useFilterSegments();
  const [collapseOverride, setCollapseOverride] = useState(false);

  useEffect(() => {
    setCollapseOverride(false);
  }, [segments]);

  const forceOpen = segments.length > 0 && !nameMatched && !collapseOverride;
  const effectiveIsOpen = isOpen || forceOpen;

  const toggle = useCallback(() => {
    if (forceOpen) {
      setCollapseOverride(true);
      return;
    }
    onToggle(!effectiveIsOpen);
  }, [forceOpen, effectiveIsOpen, onToggle]);

  return [effectiveIsOpen, toggle];
}

export function useProxiesPage({
  groupNames,
  proxyProviders,
  proxiesLayout,
}: {
  groupNames: string[];
  proxyProviders: FormattedProxyProvider[];
  proxiesLayout: string;
}) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const closeSettings = useCallback(() => {
    setIsSettingsOpen(false);
  }, []);
  const toggleSettings = useCallback(() => {
    setIsSettingsOpen((v) => !v);
  }, []);

  const [activeTab, setActiveTab] = useState<'proxies' | 'providers'>('proxies');

  const proxyGroups = useMemo(() => {
    const formatted = groupNames.map((name, i) => ({ name, i }));
    return splitItemsByLayout(formatted, proxiesLayout);
  }, [groupNames, proxiesLayout]);

  const providers = useMemo(() => {
    const formatted = proxyProviders.map((item, i) => ({ item, i }));
    return splitItemsByLayout(formatted, proxiesLayout);
  }, [proxyProviders, proxiesLayout]);

  return {
    isSettingsOpen,
    toggleSettings,
    closeSettings,
    activeTab,
    setActiveTab,
    proxyGroups,
    providers,
  };
}

const SLIDE_DURATION = 220;
const ENTER_DURATION = 260;
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)';
const MAX_SLIDE = 140;
const ENTER_OFFSET = 16;
const PANEL_ENTER_OFFSET = 12;
const STAGGER_MS = 18;
const MAX_STAGGER_MS = 150;
const PANEL_ENTER_DELAY_MS = 40;
const BULK_EXPAND_DEFER_MS = 320;
const EMPTY_STRING_SET: ReadonlySet<string> = new Set();
const EMPTY_SKIP_VERSIONS: Record<string, number> = {};

const reduceMotion =
  typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');

type CardSnapshot = {
  top: number;
  visible: boolean;
  opacity: number;
};

type PendingBulkMotion = {
  before: Map<string, CardSnapshot>;
  newlyExpandedKeys: ReadonlySet<string>;
};

function estimateExpandedAddedHeight(itemCount: number, cardWidth: number): number {
  if (itemCount <= 0) return 0;
  const minTileWidth = window.innerWidth <= 480 ? 140 : 180;
  const innerWidth = Math.max(minTileWidth, cardWidth - 28);
  const cols = Math.max(1, Math.floor((innerWidth + 8) / (minTileWidth + 8)));
  const rows = Math.ceil(itemCount / cols);
  // Slightly conservative row height (~56px tile + 8px gap) so cards remaining visible
  // after expansion mount immediately instead of popping in after the defer window.
  return rows * 58 + 12;
}

function planBulkToggle({
  container,
  prefix,
  names,
  nextOpen,
  collapsibleIsOpen,
  getItemCount,
  runningAnims,
}: {
  container: HTMLElement | null;
  prefix: string;
  names: string[];
  nextOpen: boolean;
  collapsibleIsOpen: Record<string, boolean>;
  getItemCount: (name: string) => number;
  runningAnims: Map<string, Animation>;
}): {
  skipKeys: string[];
  deferredKeys: Set<string>;
  before: Map<string, CardSnapshot>;
} {
  const changingKeys = new Set<string>();
  for (const name of names) {
    const key = `${prefix}:${name}`;
    if (Boolean(collapsibleIsOpen[key]) !== nextOpen) {
      changingKeys.add(key);
    }
  }

  const before = new Map<string, CardSnapshot>();
  const deferredKeys = new Set<string>();

  if (changingKeys.size === 0 || !container) {
    return { skipKeys: [...changingKeys], deferredKeys, before };
  }

  const viewportHeight = window.innerHeight;
  const expandCandidates: { key: string; name: string; rect: DOMRect }[] = [];

  for (const el of container.querySelectorAll<HTMLElement>('[data-collapse-key]')) {
    const key = el.dataset.collapseKey;
    if (!key) continue;
    const rect = el.getBoundingClientRect();
    const visible = rect.bottom > 0 && rect.top < viewportHeight;
    const running = runningAnims.get(key);
    before.set(key, {
      top: rect.top,
      visible,
      opacity: running ? Number(getComputedStyle(el).opacity) : 0,
    });
    if (nextOpen && changingKeys.has(key)) {
      expandCandidates.push({ key, name: key.slice(prefix.length + 1), rect });
    }
  }

  if (nextOpen) {
    expandCandidates.sort((a, b) => a.rect.top - b.rect.top);
    const columnExtraHeight = new Map<number, number>();
    const visibleLimit = viewportHeight + 160;

    for (const { key, name, rect } of expandCandidates) {
      // Expand cards above the viewport immediately so scroll position does not shift later.
      if (rect.bottom <= 0) continue;

      const colKey = Math.round(rect.left / 50);
      const extra = columnExtraHeight.get(colKey) ?? 0;
      if (rect.top + extra < visibleLimit) {
        columnExtraHeight.set(
          colKey,
          extra + estimateExpandedAddedHeight(getItemCount(name), rect.width),
        );
      } else {
        deferredKeys.add(key);
      }
    }
  }

  const skipKeys: string[] = [];
  for (const key of changingKeys) {
    if (!deferredKeys.has(key)) {
      skipKeys.push(key);
    }
  }

  return { skipKeys, deferredKeys, before };
}

/**
 * 「全部收起 / 全部展开」：只要当前标签页下还有展开的分组就收起全部，
 * 全部已收起时再点则展开全部。
 * 批量切换跳过 Base UI 的逐帧 height 布局动画，改为一步落位后对视口内卡片播放纯合成层
 * FLIP 位移与错峰淡入（参考短距平移 / 长距上浮淡入），视口下方待展开卡片在动画后静默挂载。
 */
export function useCollapseAll({
  prefix,
  names,
  collapsibleIsOpen,
  containerRef,
  getItemCount,
}: {
  prefix: string;
  names: string[];
  collapsibleIsOpen: Record<string, boolean>;
  containerRef: React.RefObject<HTMLDivElement | null>;
  getItemCount: (name: string) => number;
}) {
  const [deferredKeys, setDeferredKeys] = useState<ReadonlySet<string>>(EMPTY_STRING_SET);
  const [skipVersions, setSkipVersions] = useState<Record<string, number>>(EMPTY_SKIP_VERSIONS);
  const [motionTick, setMotionTick] = useState(0);
  const deferTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingMotionRef = useRef<PendingBulkMotion | null>(null);
  const animsRef = useRef<Map<string, Animation>>(new Map());

  const cancelAnims = useCallback(() => {
    for (const anim of animsRef.current.values()) anim.cancel();
    animsRef.current.clear();
  }, []);

  const clearDeferredTimer = useCallback(() => {
    if (deferTimerRef.current !== null) {
      clearTimeout(deferTimerRef.current);
      deferTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    clearDeferredTimer();
    cancelAnims();
    pendingMotionRef.current = null;
    setDeferredKeys(EMPTY_STRING_SET);
  }, [prefix, clearDeferredTimer, cancelAnims]);

  useEffect(
    () => () => {
      clearDeferredTimer();
      cancelAnims();
    },
    [clearDeferredTimer, cancelAnims],
  );

  useLayoutEffect(() => {
    const pending = pendingMotionRef.current;
    if (!pending) return;
    pendingMotionRef.current = null;

    cancelAnims();

    const container = containerRef.current;
    if (!container || reduceMotion?.matches) return;

    const viewportHeight = window.innerHeight;
    const visibleAfter: { key: string; el: HTMLElement; rect: DOMRect }[] = [];
    for (const el of container.querySelectorAll<HTMLElement>('[data-collapse-key]')) {
      const key = el.dataset.collapseKey;
      if (!key) continue;
      const rect = el.getBoundingClientRect();
      if (rect.bottom > 0 && rect.top < viewportHeight) {
        visibleAfter.push({ key, el, rect });
      }
    }

    visibleAfter.sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);

    const track = (id: string, anim: Animation) => {
      animsRef.current.set(id, anim);
      const cleanup = () => {
        if (animsRef.current.get(id) === anim) animsRef.current.delete(id);
      };
      anim.onfinish = cleanup;
      anim.oncancel = cleanup;
    };

    let enterIndex = 0;
    let panelEnterIndex = 0;

    for (const { key, el, rect } of visibleAfter) {
      const prev = pending.before.get(key);
      const deltaY = prev === undefined ? undefined : prev.top - rect.top;
      let cardFadedIn = false;

      if (prev?.visible && deltaY !== undefined && Math.abs(deltaY) <= MAX_SLIDE) {
        if (Math.abs(deltaY) >= 1) {
          track(
            key,
            el.animate([{ transform: `translateY(${deltaY}px)` }, { transform: 'translateY(0)' }], {
              duration: SLIDE_DURATION,
              easing: EASING,
            }),
          );
        }
      } else if (deltaY === undefined || Math.abs(deltaY) >= 1) {
        const fromBelow = deltaY === undefined ? true : deltaY > 0;
        const startY = fromBelow ? ENTER_OFFSET : -ENTER_OFFSET;
        const delay = Math.min(enterIndex++ * STAGGER_MS, MAX_STAGGER_MS);
        track(
          key,
          el.animate(
            [
              { opacity: prev?.opacity ?? 0, transform: `translateY(${startY}px)` },
              { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: ENTER_DURATION, delay, easing: EASING, fill: 'backwards' },
          ),
        );
        cardFadedIn = true;
      }

      if (!cardFadedIn && pending.newlyExpandedKeys.has(key)) {
        const panel = el.querySelector<HTMLElement>('[data-collapse-panel]');
        if (panel) {
          const delay =
            Math.min(panelEnterIndex++ * STAGGER_MS, MAX_STAGGER_MS) + PANEL_ENTER_DELAY_MS;
          track(
            `${key}:panel`,
            panel.animate(
              [
                { opacity: 0, transform: `translateY(${-PANEL_ENTER_OFFSET}px)` },
                { opacity: 1, transform: 'translateY(0)' },
              ],
              { duration: ENTER_DURATION, delay, easing: EASING, fill: 'backwards' },
            ),
          );
        }
      }
    }
  }, [motionTick, containerRef, cancelAnims]);

  const allCollapsed = useMemo(
    () => !names.some((name) => collapsibleIsOpen[`${prefix}:${name}`]),
    [names, collapsibleIsOpen, prefix],
  );

  const toggleAll = useCallback(() => {
    clearDeferredTimer();
    const nextOpen = allCollapsed;
    const {
      skipKeys,
      deferredKeys: nextDeferred,
      before,
    } = planBulkToggle({
      container: containerRef.current,
      prefix,
      names,
      nextOpen,
      collapsibleIsOpen,
      getItemCount,
      runningAnims: animsRef.current,
    });

    if (skipKeys.length > 0) {
      setSkipVersions((prev) => {
        const next = { ...prev };
        for (const key of skipKeys) {
          next[key] = (next[key] ?? 0) + 1;
        }
        return next;
      });
    }

    pendingMotionRef.current = {
      before,
      newlyExpandedKeys: nextOpen ? new Set(skipKeys) : EMPTY_STRING_SET,
    };
    setMotionTick((t) => t + 1);
    setDeferredKeys(nextDeferred.size > 0 ? nextDeferred : EMPTY_STRING_SET);
    updateCollapsibleIsOpenBulk(prefix, names, nextOpen);

    if (nextDeferred.size > 0) {
      deferTimerRef.current = setTimeout(() => {
        deferTimerRef.current = null;
        React.startTransition(() => {
          setSkipVersions((prev) => {
            const next = { ...prev };
            for (const key of nextDeferred) {
              next[key] = (next[key] ?? 0) + 1;
            }
            return next;
          });
          setDeferredKeys(EMPTY_STRING_SET);
        });
      }, BULK_EXPAND_DEFER_MS);
    }
  }, [
    prefix,
    names,
    allCollapsed,
    collapsibleIsOpen,
    containerRef,
    getItemCount,
    clearDeferredTimer,
  ]);

  return { toggleAll, allCollapsed, deferredKeys, skipVersions };
}
