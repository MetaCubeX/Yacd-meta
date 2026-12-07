import cx from 'clsx';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { LuPin, LuPinOff } from 'react-icons/lu';

import { ChevronRight, Filter, Search, X, Zap } from '~/components/shared/FeatherIcons';
import { useMediaQuery } from '~/hooks/useMediaQuery';
import { useVersionNoSuspense } from '~/hooks/useVersion';
import {
  useDelayMapping,
  useResumeAutomaticSelection,
  useSwitchProxy,
  useTestGroupLatency,
  useTestProxyLatency,
} from '~/modules/proxies/hooks';
import {
  filterAvailableProxiesAndSort,
  getLatencyColor,
  getProxyLatency,
  NonProxyTypes,
  parseFilterSegments,
  ProxiesAppConfig,
  resolveChain,
} from '~/modules/proxies/utils';
import { FormattedConn } from '~/store/connections';
import { DelayMapping, ProxiesMapping, ProxyItem } from '~/store/types';
import { ClashAPIConfig } from '~/types';

import s from './ProxySwitcherOverlay.module.scss';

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
    return <div className={s.empty}>{t('switcher_no_nodes')}</div>;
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
        className={cx(s.nodeRow, {
          [s.nodeRowActive]: isNow,
          [s.nodeRowDisabled]: isResuming,
        })}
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
        <div className={s.nodeMain}>
          <div className={s.nodeTop}>
            <span
              className={s.nodeDot}
              style={{ background: isNow ? 'var(--color-focus-blue)' : color }}
              aria-hidden
            />
            <span className={s.nodeName} title={name}>
              {name}
            </span>
            {isNow && group.fixed === name ? (
              <LuPin className={s.nodeFixedIcon} title={t('group_fixed')} aria-hidden />
            ) : null}
          </div>
          {proxy ? (
            <div className={s.nodeSub}>
              <span className={s.nodeType}>{formatProxyType(proxy.type)}</span>
              {udpLabel ? <span className={s.udpBadge}>{udpLabel}</span> : null}
              {isGroupMember && proxy.now ? (
                <span className={s.nodeTarget} title={proxy.now}>
                  › {proxy.now}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className={s.nodeRight}>
          {canDrill ? (
            <button
              type="button"
              className={s.drillBtn}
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
            className={cx(s.latencyBtn, { [s.latencyMuted]: !hasDelay && !isTesting })}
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
    <div className={s.nodeList}>
      {sections.map(({ label, names }) => (
        <React.Fragment key={label}>
          {label ? (
            <div className={s.providerHeader}>
              <span className={s.providerName} title={label}>
                {label}
              </span>
              <span className={s.providerQty}>{t('node_qty', { n: names.length })}</span>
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
      <div ref={backdropRef} className={s.backdrop} onClick={onClose} aria-hidden />
      <aside
        ref={panelRef}
        className={s.panel}
        role={isMobile ? 'dialog' : 'complementary'}
        aria-modal={isMobile ? 'true' : undefined}
        aria-label={t('switch_group_node')}
      >
        <div className={s.header}>
          <span className={s.title}>{t('switch_group_node')}</span>
          {group?.type ? <span className={s.typeBadge}>{group.type}</span> : null}
          <button
            type="button"
            className={s.closeBtn}
            onClick={onClose}
            aria-label={t('close')}
            title={t('close')}
          >
            <X size={15} />
          </button>
        </div>

        {isLoading && switchableGroupList.length === 0 ? (
          <div className={s.empty}>{t('switcher_loading')}</div>
        ) : switchableGroupList.length === 0 || !group ? (
          <div className={s.empty}>{t('switcher_no_groups')}</div>
        ) : (
          <>
            <div className={s.controls}>
              {chainContext && breadcrumbHops ? (
                <div className={s.chainBox}>
                  <div className={s.chainMeta}>
                    <span className={s.chainHost} title={chainContext.host}>
                      {chainContext.host}
                    </span>
                    <button
                      type="button"
                      className={s.clearContextBtn}
                      onClick={onClearChainContext}
                    >
                      {t('Clear')}
                    </button>
                  </div>
                  <div className={s.breadcrumb}>
                    {breadcrumbHops.map((hop, idx) => {
                      const canClick = switchableGroups.has(hop);
                      const isCurrent = hop === selectedGroup;
                      return (
                        <React.Fragment key={`${hop}-${idx}`}>
                          {idx > 0 ? (
                            <span className={s.crumbSep} aria-hidden>
                              ›
                            </span>
                          ) : null}
                          {canClick ? (
                            <button
                              type="button"
                              className={cx(s.crumbBtn, { [s.crumbBtnActive]: isCurrent })}
                              title={hop}
                              onClick={() => onSelectGroup(hop)}
                            >
                              {hop}
                            </button>
                          ) : (
                            <span className={s.crumbText} title={hop}>
                              {hop}
                            </span>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              <div className={s.groupRow}>
                <select
                  className={s.groupSelect}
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
                    className={cx(s.iconAction, s.fixedPin)}
                    title={t('group_fixed_resume_tip', { name: group.fixed })}
                    aria-label={t('group_fixed_resume_tip', { name: group.fixed })}
                    aria-disabled={isResumeBlocked}
                    aria-busy={isResuming}
                    onClick={() => {
                      if (!isResumeBlocked) resumeAutomaticSelection(selectedGroup);
                    }}
                  >
                    <LuPin className={s.pinIcon} aria-hidden />
                    <LuPinOff className={s.pinOffIcon} aria-hidden />
                  </button>
                ) : group.fixed ? (
                  <span className={s.fixedBadge} title={t('group_fixed_tip')}>
                    {t('group_fixed')}
                  </span>
                ) : null}

                <button
                  type="button"
                  className={cx(s.iconAction, { [s.iconActionBusy]: isTestingLatency })}
                  title={t('Test Latency')}
                  aria-label={t('Test Latency')}
                  disabled={isTestingLatency}
                  onClick={() => testGroup(selectedGroup)}
                >
                  <Zap size={14} />
                </button>
              </div>

              <div className={s.metaRow}>
                <span className={s.nowRoute} title={resolvedRoute ?? undefined}>
                  <span className={s.nowDot} style={{ background: nowLatencyColor }} aria-hidden />
                  <span className={s.nowText}>
                    {resolvedRoute ?? '-'}
                    {typeof nowLatency?.number === 'number' && nowLatency.number > 0
                      ? ` · ${nowLatency.number} ms`
                      : ''}
                  </span>
                </span>

                <div className={s.metaActions}>
                  {canFilterByGroup ? (
                    <button
                      type="button"
                      className={cx(s.actionPill, { [s.actionPillActive]: isFilteringThisGroup })}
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
                      className={cx(s.actionPill, s.actionPillDanger)}
                      onClick={() => onCloseConns(staleConns)}
                    >
                      {t('switcher_close_stale', { count: staleConns.length })}
                    </button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className={s.searchBar}>
              <Search size={13} className={s.searchIcon} aria-hidden />
              <input
                type="text"
                className={s.searchInput}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t('switcher_search_nodes')}
                aria-label={t('switcher_search_nodes')}
              />
              {searchText ? (
                <button
                  type="button"
                  className={s.searchClear}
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
