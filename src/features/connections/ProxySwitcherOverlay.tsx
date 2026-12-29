import { ChevronRight, Filter, Pin, PinOff, Search, X, Zap } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import type { ProxiesMapping, ProxyItem } from '~/api/types';
import {
  useDelayMapping,
  useResumeAutomaticSelection,
  useSwitchProxy,
  useTestGroupLatency,
  useTestProxyLatency,
} from '~/features/proxies/hooks';
import {
  filterAvailableProxiesAndSort,
  getLatencyColor,
  getProxyLatency,
  NonProxyTypes,
  parseFilterSegments,
  ProxiesAppConfig,
  resolveChain,
} from '~/features/proxies/utils';
import { useMediaQuery } from '~/lib/hooks';
import { cn } from '~/lib/utils';
import { FormattedConn } from '~/store/connections';
import { DelayMapping } from '~/store/types';
import { useVersionNoSuspense } from '~/store/version';
import { ClashAPIConfig } from '~/types';

const { memo, useCallback, useEffect, useMemo, useRef, useState } = React;

export type ChainContext = {
  host: string;
  outerGroup: string;
  /** Outer-to-leaf hops captured from the triggering connection */
  hops: string[];
};

type Props = {
  apiConfig: ClashAPIConfig;
  appConfig: ProxiesAppConfig;
  proxies: ProxiesMapping;
  groupNames: string[];
  dataUpdatedAt: number;
  isLoading: boolean;
  switchableGroups: ReadonlySet<string>;
  selectedGroup: string;
  onSelectGroup: (groupName: string) => void;
  chainContext: ChainContext | null;
  onClearChainContext: () => void;
  conns: FormattedConn[];
  canFilterByGroup: boolean;
  isFilteringThisGroup: boolean;
  onToggleFilterByGroup: (groupName: string) => void;
  onCloseConns: (conns: FormattedConn[]) => void;
  onClose: () => void;
};

function formatProxyType(type: string) {
  return type === 'Shadowsocks' ? 'SS' : type;
}

function formatUdpLabel(udp: boolean, xudp?: boolean) {
  if (!udp) return '';
  return xudp ? 'XUDP' : 'UDP';
}

const emptyClass =
  'flex items-center justify-center py-7 px-4 text-[0.8rem] text-muted-foreground text-center';

const iconActionBaseClass =
  'inline-flex items-center justify-center shrink-0 size-8 p-0 rounded-lg border border-border bg-secondary text-muted-foreground cursor-pointer transition-[border-color,color,background-color] duration-150 ease-in-out hover:not-disabled:not-aria-disabled:border-primary hover:not-disabled:not-aria-disabled:text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1 disabled:opacity-55 disabled:cursor-default aria-disabled:opacity-55 aria-disabled:cursor-default';

const actionPillBaseClass =
  'inline-flex items-center gap-1 h-6 px-2 rounded-[7px] border border-border bg-secondary text-muted-foreground font-[inherit] text-[0.72rem] font-medium whitespace-nowrap cursor-pointer transition-[border-color,background-color,color] duration-150 ease-in-out hover:border-primary hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1';

type NodeListProps = {
  group: ProxyItem;
  members: string[];
  groupByProvider: boolean;
  proxies: ProxiesMapping;
  delay: DelayMapping;
  httpsLatencyTest: boolean;
  switchableGroups: ReadonlySet<string>;
  isResuming: boolean;
  onSelectNode: (nodeName: string) => void;
  onDrillGroup: (groupName: string) => void;
  onTestLatency: (name: string, providerName?: string) => void;
};

// Memoized so the 1s connection stream ticks in the parent do not re-render every node row.
const SwitcherNodeList = memo(function SwitcherNodeList({
  group,
  members,
  groupByProvider,
  proxies,
  delay,
  httpsLatencyTest,
  switchableGroups,
  isResuming,
  onSelectNode,
  onDrillGroup,
  onTestLatency,
}: NodeListProps) {
  const { t } = useTranslation();

  const sections = useMemo(() => {
    if (!groupByProvider) return [{ label: '', names: members }];
    const map = new Map<string, string[]>();
    for (const name of members) {
      const providerName = proxies[name]?.providerName ?? '';
      let list = map.get(providerName);
      if (!list) {
        list = [];
        map.set(providerName, list);
      }
      list.push(name);
    }
    return Array.from(map.entries(), ([label, names]) => ({ label, names }));
  }, [groupByProvider, members, proxies]);

  if (members.length === 0) {
    return <div className={emptyClass}>{t('switcher_no_nodes')}</div>;
  }

  const renderRow = (name: string) => {
    const proxy = proxies[name];
    const isNow = group.now === name;
    const isGroupMember = Boolean(proxy?.all);
    const canDrill = switchableGroups.has(name);
    const canTest = Boolean(proxy && !proxy.all && NonProxyTypes.indexOf(proxy.type) < 0);
    const latency = getProxyLatency(proxies, delay, name);
    const hasDelay = typeof latency?.number === 'number' && latency.number > 0;
    const isTesting = Boolean(latency?.testing);
    const color = getLatencyColor(hasDelay ? latency.number : undefined, httpsLatencyTest);
    const udpLabel = proxy ? formatUdpLabel(proxy.udp, proxy.xudp) : '';

    return (
      <div
        key={name}
        role="button"
        tabIndex={0}
        className={cn(
          'flex items-center justify-between gap-2 py-2 px-2.5 rounded-[10px] border border-border bg-secondary cursor-pointer select-none transition-[border-color,background-color] duration-[140ms] ease-in-out hover:border-[var(--card-hover-border-lightness)] focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-1',
          isNow && 'border-primary bg-node-active hover:border-primary',
          isResuming && 'opacity-65 cursor-default',
        )}
        onClick={() => {
          if (!isResuming) onSelectNode(name);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (!isResuming) onSelectNode(name);
          }
        }}
      >
        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="shrink-0 size-[7px] rounded-full"
              style={{ background: isNow ? 'var(--color-focus-blue)' : color }}
              aria-hidden
            />
            <span
              className={cn(
                'text-[0.8rem] font-medium truncate',
                isNow ? 'text-primary' : 'text-foreground-strong',
              )}
              title={name}
            >
              {name}
            </span>
            {isNow && group.fixed === name ? (
              <span
                className="inline-flex shrink-0 text-accent-soft-foreground"
                title={t('group_fixed')}
                aria-hidden
              >
                <Pin size={11} />
              </span>
            ) : null}
          </div>
          {proxy ? (
            <div className="flex items-center gap-1.5 pl-[13px] min-w-0 text-[0.7rem] text-muted-foreground">
              <span className="shrink-0">{formatProxyType(proxy.type)}</span>
              {udpLabel ? (
                <span className="shrink-0 py-px px-1 rounded bg-badge text-badge-foreground text-[0.64rem] font-semibold leading-[1.2]">
                  {udpLabel}
                </span>
              ) : null}
              {isGroupMember && proxy.now ? (
                <span className="truncate" title={proxy.now}>
                  › {proxy.now}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {canDrill ? (
            <button
              type="button"
              className="inline-flex items-center justify-center size-6 p-0 border-0 rounded-md bg-transparent text-muted-foreground cursor-pointer hover:bg-accent hover:text-primary focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1"
              title={t('switcher_enter_group', { group: name })}
              aria-label={t('switcher_enter_group', { group: name })}
              onClick={(e) => {
                e.stopPropagation();
                onDrillGroup(name);
              }}
              onKeyDown={(e) => e.stopPropagation()}
            >
              <ChevronRight size={14} />
            </button>
          ) : null}

          <button
            type="button"
            className={cn(
              'py-[3px] px-1.5 border-0 rounded-md bg-transparent font-mono text-[0.72rem] font-medium tabular-nums whitespace-nowrap cursor-pointer hover:not-disabled:bg-accent disabled:cursor-default focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1',
              !hasDelay && !isTesting && 'text-muted-foreground opacity-65',
            )}
            style={hasDelay ? { color } : undefined}
            disabled={!canTest || isTesting}
            title={canTest ? t('Test Latency') : undefined}
            onClick={(e) => {
              e.stopPropagation();
              if (canTest && !isTesting) onTestLatency(name, proxy?.providerName);
            }}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {isTesting ? t('testing') : hasDelay ? `${latency.number} ms` : '--'}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pt-2.5 px-3 pb-3 flex flex-col gap-1.5 [scrollbar-width:thin] [scrollbar-color:var(--color-card-border)_transparent]">
      {sections.map(({ label, names }) => (
        <React.Fragment key={label}>
          {label ? (
            <div className="flex items-center justify-between gap-2 pt-1.5 pb-0.5 px-0.5 first:pt-0 text-[0.7rem] font-semibold text-muted-foreground">
              <span className="min-w-0 truncate" title={label}>
                {label}
              </span>
              <span className="shrink-0 font-medium opacity-75">
                {t('node_qty', { n: names.length })}
              </span>
            </div>
          ) : null}
          {names.map(renderRow)}
        </React.Fragment>
      ))}
    </div>
  );
});

export default function ProxySwitcherOverlay({
  apiConfig,
  appConfig,
  proxies,
  groupNames,
  dataUpdatedAt,
  isLoading,
  switchableGroups,
  selectedGroup,
  onSelectGroup,
  chainContext,
  onClearChainContext,
  conns,
  canFilterByGroup,
  isFilteringThisGroup,
  onToggleFilterByGroup,
  onCloseConns,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const isMobile = useMediaQuery('(max-width: 768px)');
  const panelRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const [searchText, setSearchText] = useState('');

  // Clear local node search when switching target group.
  useEffect(() => {
    setSearchText('');
  }, [selectedGroup]);

  // Close on outside click (desktop non-modal dismissal). Ignore triggers that manage open/switch
  // on click, and ignore the mobile backdrop whose own onClick handles dismissal without tap-through.
  useEffect(() => {
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (panelRef.current?.contains(target) || backdropRef.current?.contains(target)) return;
      const el = target instanceof Element ? target : target.parentElement;
      if (el?.closest('[data-proxy-switcher-trigger]')) return;
      onClose();
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
    };
  }, [onClose]);

  // Esc closes this overlay only when no higher-priority dialog/popover is open.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      const otherDialogs = Array.from(document.querySelectorAll('[role="dialog"]')).some(
        (el) => el !== panelRef.current,
      );
      if (otherDialogs) return;
      onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const delay = useDelayMapping(proxies, dataUpdatedAt);
  const version = useVersionNoSuspense(apiConfig);
  const httpsLatencyTest = appConfig.latencyTestUrl.startsWith('https://');

  const switchProxy = useSwitchProxy(apiConfig, appConfig.autoCloseOldConns);
  const [resumeAutomaticSelection, isResuming] = useResumeAutomaticSelection(
    apiConfig,
    appConfig.autoCloseOldConns,
  );
  const [testGroup, isTestingLatency] = useTestGroupLatency(apiConfig, appConfig);
  const onTestLatency = useTestProxyLatency(apiConfig, appConfig);

  const switchableGroupList = useMemo(
    () => groupNames.filter((name) => switchableGroups.has(name)),
    [groupNames, switchableGroups],
  );

  // Active groups in connections, kept in stable GLOBAL order so options do not jump every second.
  const activeGroupNames = useMemo(() => {
    const present = new Set<string>();
    for (const conn of conns) {
      for (const hop of conn.chains) {
        if (switchableGroups.has(hop)) present.add(hop);
      }
    }
    return switchableGroupList.filter((name) => present.has(name));
  }, [conns, switchableGroupList, switchableGroups]);

  const otherGroupNames = useMemo(() => {
    const activeSet = new Set(activeGroupNames);
    return switchableGroupList.filter((name) => !activeSet.has(name));
  }, [activeGroupNames, switchableGroupList]);

  const group = proxies[selectedGroup];

  // Live breadcrumb hops: update dynamically after switching an outer group so users can drill down.
  const breadcrumbHops = useMemo(() => {
    if (!chainContext) return null;
    const outer = proxies[chainContext.outerGroup];
    if (outer?.now) {
      const liveHops = [...resolveChain(proxies, chainContext.outerGroup, outer.now)].reverse();
      if (liveHops.includes(selectedGroup)) return liveHops;
    }
    return chainContext.hops;
  }, [chainContext, proxies, selectedGroup]);

  const resolvedRoute = useMemo(() => {
    if (!group?.now) return null;
    return [...resolveChain(proxies, selectedGroup, group.now)].reverse().slice(1).join(' › ');
  }, [group, proxies, selectedGroup]);

  const nowLatency = useMemo(
    () => (group?.now ? getProxyLatency(proxies, delay, group.now) : undefined),
    [group, proxies, delay],
  );
  const nowLatencyColor = getLatencyColor(nowLatency?.number, httpsLatencyTest);

  const staleConns = useMemo(() => {
    if (!group?.now) return [];
    const expectedLeaf = resolveChain(proxies, selectedGroup, group.now)[0];
    return conns.filter(
      (conn) => conn.chains.includes(selectedGroup) && !conn.chains.includes(expectedLeaf),
    );
  }, [conns, group, proxies, selectedGroup]);

  const searchSegments = useMemo(() => parseFilterSegments(searchText), [searchText]);

  const visibleMembers = useMemo(
    () =>
      group?.all
        ? filterAvailableProxiesAndSort(
            group.all,
            delay,
            appConfig.hideUnavailableProxies,
            searchSegments,
            appConfig.proxySortBy,
            proxies,
          )
        : [],
    [
      group,
      delay,
      appConfig.hideUnavailableProxies,
      searchSegments,
      appConfig.proxySortBy,
      proxies,
    ],
  );

  const canResumeAutomaticSelection = Boolean(
    group &&
    version?.core === 'mihomo' &&
    group.fixed &&
    ['URLTest', 'Fallback'].includes(group.type),
  );
  const isResumeBlocked = isResuming || isTestingLatency;

  const handleSelectNode = useCallback(
    (nodeName: string) => {
      if (!group) return;
      // Allow clicking the currently-active member of an unpinned URLTest/Fallback group to pin it.
      if (
        nodeName === group.now &&
        (!['URLTest', 'Fallback'].includes(group.type) || group.fixed === nodeName)
      ) {
        return;
      }
      switchProxy(selectedGroup, nodeName);
    },
    [group, selectedGroup, switchProxy],
  );

  const handleDrillGroup = useCallback(
    (childGroup: string) => {
      if (breadcrumbHops && !breadcrumbHops.includes(childGroup)) {
        onClearChainContext();
      }
      onSelectGroup(childGroup);
    },
    [breadcrumbHops, onClearChainContext, onSelectGroup],
  );

  const handleGroupSelectChange = useCallback(
    (e: React.ChangeEvent<HTMLSelectElement>) => {
      const next = e.target.value;
      if (breadcrumbHops && !breadcrumbHops.includes(next)) {
        onClearChainContext();
      }
      onSelectGroup(next);
    },
    [breadcrumbHops, onClearChainContext, onSelectGroup],
  );

  return (
    <>
      <div
        ref={backdropRef}
        className="hidden max-[768px]:block max-[768px]:fixed max-[768px]:inset-0 max-[768px]:z-[149] max-[768px]:bg-[rgba(15,23,42,0.4)] max-[768px]:backdrop-blur-[2px] max-[768px]:transition-opacity max-[768px]:duration-160 max-[768px]:ease-in-out max-[768px]:starting:opacity-0 motion-reduce:transition-none"
        onClick={onClose}
        aria-hidden
      />
      <aside
        ref={panelRef}
        className="absolute top-2.5 right-2.5 bottom-2.5 z-[18] flex flex-col w-[332px] max-w-[calc(100%-20px)] rounded-[14px] bg-card border border-border shadow-popover overflow-hidden transition-[opacity,translate] duration-160 ease-out starting:opacity-0 starting:translate-x-3 motion-reduce:transition-none max-[768px]:fixed max-[768px]:top-auto max-[768px]:left-2.5 max-[768px]:right-2.5 max-[768px]:bottom-[max(10px,env(safe-area-inset-bottom))] max-[768px]:z-[150] max-[768px]:w-auto max-[768px]:max-w-none max-[768px]:h-[min(76vh,560px)] max-[768px]:rounded-2xl max-[768px]:duration-[180ms] max-[768px]:starting:translate-x-0 max-[768px]:starting:translate-y-4"
        role={isMobile ? 'dialog' : 'complementary'}
        aria-modal={isMobile ? 'true' : undefined}
        aria-label={t('switch_group_node')}
      >
        <div className="flex items-center gap-2 shrink-0 py-3 px-3.5 bg-secondary border-b border-border">
          <span className="text-[0.88rem] font-semibold text-foreground-strong truncate">
            {t('switch_group_node')}
          </span>
          {group?.type ? (
            <span className="shrink-0 py-[3px] px-1.5 rounded-md bg-badge text-badge-foreground text-[0.68rem] font-medium leading-none">
              {group.type}
            </span>
          ) : null}
          <button
            type="button"
            className="inline-flex items-center justify-center ml-auto shrink-0 size-[26px] p-0 border-0 rounded-full bg-badge text-muted-foreground cursor-pointer hover:bg-accent hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1"
            onClick={onClose}
            aria-label={t('close')}
            title={t('close')}
          >
            <X size={15} />
          </button>
        </div>

        {isLoading && switchableGroupList.length === 0 ? (
          <div className={emptyClass}>{t('switcher_loading')}</div>
        ) : switchableGroupList.length === 0 || !group ? (
          <div className={emptyClass}>{t('switcher_no_groups')}</div>
        ) : (
          <>
            <div className="flex flex-col gap-2.5 shrink-0 py-3 px-3.5 border-b border-separator">
              {chainContext && breadcrumbHops ? (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2 text-[0.72rem] text-muted-foreground">
                    <span className="min-w-0 truncate" title={chainContext.host}>
                      {chainContext.host}
                    </span>
                    <button
                      type="button"
                      className="shrink-0 p-0 border-0 bg-transparent font-[inherit] text-muted-foreground cursor-pointer hover:text-foreground-strong"
                      onClick={onClearChainContext}
                    >
                      {t('Clear')}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    {breadcrumbHops.map((hop, idx) => {
                      const canClick = switchableGroups.has(hop);
                      const isCurrent = hop === selectedGroup;
                      return (
                        <React.Fragment key={`${hop}-${idx}`}>
                          {idx > 0 ? (
                            <span
                              className="text-[0.72rem] text-muted-foreground opacity-60"
                              aria-hidden
                            >
                              ›
                            </span>
                          ) : null}
                          {canClick ? (
                            <button
                              type="button"
                              className={cn(
                                'max-w-[150px] py-[3px] px-2 rounded-[7px] border border-border bg-secondary text-muted-foreground font-[inherit] text-[0.74rem] font-medium truncate cursor-pointer transition-[border-color,background-color,color] duration-150 ease-in-out hover:border-primary hover:text-foreground-strong focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-1',
                                isCurrent &&
                                  'border-primary bg-accent-soft text-accent-soft-foreground hover:text-accent-soft-foreground',
                              )}
                              title={hop}
                              onClick={() => onSelectGroup(hop)}
                            >
                              {hop}
                            </button>
                          ) : (
                            <span
                              className="max-w-[140px] py-[3px] px-1 text-[0.74rem] text-muted-foreground truncate"
                              title={hop}
                            >
                              {hop}
                            </span>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className="flex items-center gap-1.5">
                <select
                  className="yacd-select flex-1 min-w-0 h-8 pl-2.5 pr-7 appearance-none rounded-lg border border-border bg-secondary [background-position:right_10px_center] text-foreground-strong font-[inherit] text-[0.8rem] font-medium outline-none cursor-pointer hover:border-primary focus:border-primary [&_optgroup]:text-[0.72rem] [&_optgroup]:text-muted-foreground"
                  value={selectedGroup}
                  onChange={handleGroupSelectChange}
                  aria-label={t('proxy_groups')}
                >
                  {activeGroupNames.length > 0 ? (
                    <>
                      <optgroup label={t('switcher_active_groups')}>
                        {activeGroupNames.map((name) => (
                          <option key={name} value={name}>
                            {name}
                          </option>
                        ))}
                      </optgroup>
                      {otherGroupNames.length > 0 ? (
                        <optgroup label={t('switcher_other_groups')}>
                          {otherGroupNames.map((name) => (
                            <option key={name} value={name}>
                              {name}
                            </option>
                          ))}
                        </optgroup>
                      ) : null}
                    </>
                  ) : (
                    switchableGroupList.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))
                  )}
                </select>

                {canResumeAutomaticSelection ? (
                  <button
                    type="button"
                    data-interactive={!isResumeBlocked || undefined}
                    className={cn(
                      iconActionBaseClass,
                      'group border-transparent bg-accent-soft text-accent-soft-foreground',
                    )}
                    title={t('group_fixed_resume_tip', { name: group.fixed })}
                    aria-label={t('group_fixed_resume_tip', { name: group.fixed })}
                    aria-disabled={isResumeBlocked}
                    aria-busy={isResuming}
                    onClick={() => {
                      if (!isResumeBlocked) resumeAutomaticSelection(selectedGroup);
                    }}
                  >
                    <Pin
                      size={14}
                      className="group-data-[interactive]:group-hover:hidden"
                      aria-hidden
                    />
                    <PinOff
                      size={14}
                      className="hidden group-data-[interactive]:group-hover:block"
                      aria-hidden
                    />
                  </button>
                ) : group.fixed ? (
                  <span
                    className="shrink-0 py-1 px-[7px] rounded-md bg-accent-soft text-accent-soft-foreground text-[0.68rem] font-medium leading-none cursor-help"
                    title={t('group_fixed_tip')}
                  >
                    {t('group_fixed')}
                  </span>
                ) : null}

                <button
                  type="button"
                  className={cn(
                    iconActionBaseClass,
                    isTestingLatency && 'border-primary text-primary animate-pulse',
                  )}
                  title={t('Test Latency')}
                  aria-label={t('Test Latency')}
                  disabled={isTestingLatency}
                  onClick={() => testGroup(selectedGroup)}
                >
                  <Zap size={14} />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 min-h-6">
                <span
                  className="inline-flex items-center gap-1.5 min-w-0 text-[0.75rem] text-muted-foreground"
                  title={resolvedRoute ?? undefined}
                >
                  <span
                    className="shrink-0 size-2 rounded-full"
                    style={{ background: nowLatencyColor }}
                    aria-hidden
                  />
                  <span className="truncate">
                    {resolvedRoute ?? '-'}
                    {typeof nowLatency?.number === 'number' && nowLatency.number > 0
                      ? ` · ${nowLatency.number} ms`
                      : ''}
                  </span>
                </span>

                <div className="flex items-center gap-1.5 shrink-0">
                  {canFilterByGroup ? (
                    <button
                      type="button"
                      className={cn(
                        actionPillBaseClass,
                        isFilteringThisGroup &&
                          'border-primary bg-accent-soft text-accent-soft-foreground hover:text-accent-soft-foreground',
                      )}
                      aria-pressed={isFilteringThisGroup}
                      onClick={() => onToggleFilterByGroup(selectedGroup)}
                    >
                      <Filter size={11} />
                      <span>{t('switcher_filter_group')}</span>
                    </button>
                  ) : null}

                  {staleConns.length > 0 ? (
                    <button
                      type="button"
                      className={cn(
                        actionPillBaseClass,
                        'border-transparent bg-destructive-soft text-destructive hover:border-destructive hover:text-destructive',
                      )}
                      onClick={() => onCloseConns(staleConns)}
                    >
                      {t('switcher_close_stale', { count: staleConns.length })}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="relative flex items-center shrink-0 py-2.5 px-3.5 border-b border-separator">
              <Search
                size={13}
                className="absolute left-6 text-muted-foreground pointer-events-none"
                aria-hidden
              />
              <input
                type="text"
                className="w-full h-8 pl-[30px] pr-7 rounded-lg border border-border bg-secondary text-foreground font-[inherit] text-[0.78rem] outline-none placeholder:text-muted-foreground placeholder:opacity-75 focus:border-ring"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t('switcher_search_nodes')}
                aria-label={t('switcher_search_nodes')}
              />
              {searchText ? (
                <button
                  type="button"
                  className="absolute right-5 inline-flex items-center justify-center size-5 p-0 border-0 rounded-full bg-transparent text-muted-foreground cursor-pointer hover:bg-accent hover:text-foreground-strong"
                  aria-label={t('Clear')}
                  onClick={() => setSearchText('')}
                >
                  <X size={12} />
                </button>
              ) : null}
            </div>

            <SwitcherNodeList
              group={group}
              members={visibleMembers}
              groupByProvider={appConfig.proxyGroupByProvider}
              proxies={proxies}
              delay={delay}
              httpsLatencyTest={httpsLatencyTest}
              switchableGroups={switchableGroups}
              isResuming={isResuming}
              onSelectNode={handleSelectNode}
              onDrillGroup={handleDrillGroup}
              onTestLatency={onTestLatency}
            />
          </>
        )}
      </aside>
    </>
  );
}
