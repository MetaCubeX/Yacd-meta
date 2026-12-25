import * as React from 'react';

import { GroupKindFilter } from '~/components/proxies/GroupKindFilter';
import { ProxiesHeader } from '~/components/proxies/ProxiesHeader';
import { ProxiesSkeleton } from '~/components/proxies/ProxiesSkeleton';
import { ProxyGroup } from '~/components/proxies/ProxyGroup';
import { ProxyProvider } from '~/components/proxies/ProxyProvider';
import { cn } from '~/lib/utils';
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
} from '~/modules/proxies/hooks';
import { ProxiesAppConfig } from '~/modules/proxies/utils';
import { ClashAPIConfig } from '~/types';

export const proxiesPageClass = 'pb-8';
export const proxiesGroupsContainerClass =
  'px-8 py-4 flex flex-col gap-3 max-[1024px]:px-4 max-[1024px]:pt-3 max-[1024px]:pb-4 max-[768px]:gap-2 max-[768px]:px-3 max-[768px]:pt-2 max-[768px]:pb-3';
export const proxiesDoubleColumnClass = 'min-[1200px]:flex-row min-[1200px]:items-start';
// Single-column relies on column wrapper for gap and order; double-column uses display:contents below 1200px
// so the container takes over flex ordering across both columns.
export const proxiesColumnClass = 'flex flex-col gap-3 max-[768px]:gap-2';
export const proxiesDoubleColumnItemClass = 'flex-1 min-w-0 max-[1199px]:contents';
// Skip layout/paint for off-screen groups; `auto` retains last rendered height so scrolling does not jump.
const groupWrapperClass = '[content-visibility:auto] [contain-intrinsic-size:auto_200px]';

type Props = {
  collapsibleIsOpen: Record<string, boolean>;
  apiConfig: ClashAPIConfig;
  appConfig: ProxiesAppConfig;
};

export default function Proxies(props: Props) {
  return (
    <React.Suspense fallback={<ProxiesSkeleton proxiesLayout={props.appConfig.proxiesLayout} />}>
      <ProxiesContent {...props} />
    </React.Suspense>
  );
}

function ProxiesContent({ collapsibleIsOpen, apiConfig, appConfig }: Props) {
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
