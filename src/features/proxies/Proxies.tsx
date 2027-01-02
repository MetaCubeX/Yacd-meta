import { useAtomValue } from 'jotai';
import * as React from 'react';

import type { ProxyItem } from '~/api/types';
import { cn } from '~/lib/utils';
import { clashAPIConfigAtom, collapsibleIsOpenAtom, proxiesAppConfigAtom } from '~/store/app';
import { ClashAPIConfig } from '~/types';

import { GroupKindFilter } from './GroupKindFilter';
import {
  useCollapseAll,
  useDelayMapping,
  useGroupKindFilter,
  useProxiesPage,
  useProxiesQuery,
  useTestAllLatency,
  useUpdateProviderItems,
  useVisibleGroupNames,
  useVisibleProviders,
} from './hooks';
import {
  proxiesColumnClass,
  proxiesDoubleColumnClass,
  proxiesDoubleColumnItemClass,
  proxiesGroupsContainerClass,
  proxiesPageClass,
} from './layout';
import { ProxiesHeader } from './ProxiesHeader';
import { ProxiesSkeleton } from './ProxiesSkeleton';
import { ProxyGroup } from './ProxyGroup';
import { ProxyProvider } from './ProxyProvider';
import Settings from './Settings';
import { ProxiesAppConfig } from './utils';

// Skip layout/paint for off-screen groups; `auto` retains last rendered height so scrolling does not jump.
const groupWrapperClass = '[content-visibility:auto] [contain-intrinsic-size:auto_200px]';

type ContentProps = {
  collapsibleIsOpen: Record<string, boolean>;
  apiConfig: ClashAPIConfig;
  appConfig: ProxiesAppConfig;
};

export default function Proxies() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const collapsibleIsOpen = useAtomValue(collapsibleIsOpenAtom);
  const appConfig = useAtomValue(proxiesAppConfigAtom);

  return (
    <React.Suspense fallback={<ProxiesSkeleton proxiesLayout={appConfig.proxiesLayout} />}>
      <ProxiesContent
        apiConfig={apiConfig}
        collapsibleIsOpen={collapsibleIsOpen}
        appConfig={appConfig}
      />
    </React.Suspense>
  );
}

function ProxiesContent({ collapsibleIsOpen, apiConfig, appConfig }: ContentProps) {
  // the panel's configured test URL only feeds the latency-color threshold here;
  // the actual URL used per request is resolved in the mutation hooks
  const httpsLatencyTest = appConfig.latencyTestUrl.startsWith('https://');

  const { data, dataUpdatedAt } = useProxiesQuery(apiConfig);
  const { proxies, groupNames, proxyProviders } = data;
  const delay = useDelayMapping(proxies, dataUpdatedAt);

  // 搜索同时作用于代理组/提供商本身和它们旗下的节点
  const searchedGroupNames = useVisibleGroupNames(groupNames, proxies);
  const visibleProviders = useVisibleProviders(proxyProviders);
  const kindFilter = useGroupKindFilter(groupNames, searchedGroupNames, proxies);
  const visibleGroupNames = kindFilter.groupNames;

  const {
    isSettingsOpen,
    openSettings,
    closeSettings,
    activeTab,
    setActiveTab,
    proxyGroups,
    providers,
  } = useProxiesPage({
    groupNames: visibleGroupNames,
    proxyProviders: visibleProviders,
    proxiesLayout: appConfig.proxiesLayout,
  });

  const providerNames = React.useMemo(
    () => proxyProviders.map((item) => item.name),
    [proxyProviders],
  );
  const visibleProviderNames = React.useMemo(
    () => visibleProviders.map((item) => item.name),
    [visibleProviders],
  );

  const groupsContainerRef = React.useRef<HTMLDivElement>(null);
  const getCollapseItemCount = React.useCallback(
    (name: string) => {
      if (activeTab === 'proxies') {
        const group = proxies[name] as (ProxyItem & { all?: string[] }) | undefined;
        return group?.all?.length ?? 0;
      }
      return proxyProviders.find((item) => item.name === name)?.proxies.length ?? 0;
    },
    [activeTab, proxies, proxyProviders],
  );

  // 折叠是视图操作，只作用于搜索后可见的卡片
  const {
    toggleAll: toggleCollapseAll,
    allCollapsed,
    deferredKeys: deferredCollapseKeys,
    skipVersions: collapseSkipVersions,
  } = useCollapseAll({
    prefix: activeTab === 'proxies' ? 'proxyGroup' : 'proxyProvider',
    names: activeTab === 'proxies' ? visibleGroupNames : visibleProviderNames,
    collapsibleIsOpen,
    containerRef: groupsContainerRef,
    getItemCount: getCollapseItemCount,
  });

  const [testAll, isTestingLatency] = useTestAllLatency(apiConfig, appConfig);
  const [updateAllProviders, isUpdatingProviders] = useUpdateProviderItems(
    apiConfig,
    providerNames,
  );

  const isDouble = appConfig.proxiesLayout === 'double';
  const containerClassName = cn(proxiesGroupsContainerClass, isDouble && proxiesDoubleColumnClass);
  const columnClassName = cn(proxiesColumnClass, isDouble && proxiesDoubleColumnItemClass);

  const content =
    activeTab === 'proxies' ? (
      <>
        {kindFilter.available ? (
          <GroupKindFilter
            value={kindFilter.filter}
            onChange={kindFilter.setFilter}
            counts={kindFilter.counts}
          />
        ) : null}
        <div ref={groupsContainerRef} className={containerClassName}>
          {proxyGroups.map((column, i) => (
            <div key={i} className={columnClassName}>
              {column.map(({ name, i: originalIndex }) => {
                const collapseKey = `proxyGroup:${name}`;
                return (
                  <div
                    className={groupWrapperClass}
                    key={name}
                    style={{ order: originalIndex }}
                    data-collapse-key={collapseKey}
                  >
                    <ProxyGroup
                      name={name}
                      delay={delay}
                      apiConfig={apiConfig}
                      appConfig={appConfig}
                      proxies={proxies}
                      isOpen={
                        Boolean(collapsibleIsOpen[collapseKey]) &&
                        !deferredCollapseKeys.has(collapseKey)
                      }
                      skipTransitionKey={collapseSkipVersions[collapseKey] ?? 0}
                      httpsLatencyTest={httpsLatencyTest}
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </>
    ) : (
      <div ref={groupsContainerRef} className={containerClassName}>
        {providers.map((column, i) => (
          <div key={i} className={columnClassName}>
            {column.map(({ item, i: originalIndex }) => {
              const collapseKey = `proxyProvider:${item.name}`;
              return (
                <div
                  className={groupWrapperClass}
                  key={item.name}
                  style={{ order: originalIndex }}
                  data-collapse-key={collapseKey}
                >
                  <ProxyProvider
                    name={item.name}
                    proxies={item.proxies}
                    type={item.type}
                    vehicleType={item.vehicleType}
                    updatedAt={item.updatedAt}
                    subscriptionInfo={item.subscriptionInfo}
                    proxyMapping={proxies}
                    httpsLatencyTest={httpsLatencyTest}
                    delay={delay}
                    isOpen={
                      Boolean(collapsibleIsOpen[collapseKey]) &&
                      !deferredCollapseKeys.has(collapseKey)
                    }
                    skipTransitionKey={collapseSkipVersions[collapseKey] ?? 0}
                    apiConfig={apiConfig}
                    appConfig={appConfig}
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    );

  return (
    <div className={proxiesPageClass}>
      <ProxiesHeader
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        groupCount={searchedGroupNames.length}
        providerCount={proxyProviders.length}
        visibleProviderCount={visibleProviders.length}
        isSettingsOpen={isSettingsOpen}
        onOpenSettings={openSettings}
        onToggleCollapseAll={toggleCollapseAll}
        allCollapsed={allCollapsed}
        onTestAll={testAll}
        isTestingLatency={isTestingLatency}
        onUpdateAllProviders={updateAllProviders}
        isUpdatingProviders={isUpdatingProviders}
      />
      {content}
      <Settings isOpen={isSettingsOpen} onRequestClose={closeSettings} appConfig={appConfig} />
    </div>
  );
}
