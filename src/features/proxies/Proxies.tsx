import { useAtomValue } from 'jotai';
import * as React from 'react';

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
    toggleSettings,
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

  // 折叠是视图操作，只作用于搜索后可见的卡片
  const [toggleCollapseAll, allCollapsed] = useCollapseAll({
    prefix: activeTab === 'proxies' ? 'proxyGroup' : 'proxyProvider',
    names: activeTab === 'proxies' ? visibleGroupNames : visibleProviderNames,
    collapsibleIsOpen,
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
        <div className={containerClassName}>
          {proxyGroups.map((column, i) => (
            <div key={i} className={columnClassName}>
              {column.map(({ name, i: originalIndex }) => (
                <div className={groupWrapperClass} key={name} style={{ order: originalIndex }}>
                  <ProxyGroup
                    name={name}
                    delay={delay}
                    apiConfig={apiConfig}
                    appConfig={appConfig}
                    proxies={proxies}
                    isOpen={Boolean(collapsibleIsOpen[`proxyGroup:${name}`])}
                    httpsLatencyTest={httpsLatencyTest}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </>
    ) : (
      <div className={containerClassName}>
        {providers.map((column, i) => (
          <div key={i} className={columnClassName}>
            {column.map(({ item, i: originalIndex }) => (
              <div className={groupWrapperClass} key={item.name} style={{ order: originalIndex }}>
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
                  isOpen={Boolean(collapsibleIsOpen[`proxyProvider:${item.name}`])}
                  apiConfig={apiConfig}
                  appConfig={appConfig}
                />
              </div>
            ))}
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
        appConfig={appConfig}
        isSettingsOpen={isSettingsOpen}
        toggleSettings={toggleSettings}
        closeSettings={closeSettings}
        onToggleCollapseAll={toggleCollapseAll}
        allCollapsed={allCollapsed}
        onTestAll={testAll}
        isTestingLatency={isTestingLatency}
        onUpdateAllProviders={updateAllProviders}
        isUpdatingProviders={isUpdatingProviders}
      />
      {content}
    </div>
  );
}
