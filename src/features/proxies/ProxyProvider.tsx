import { formatDistance } from 'date-fns';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import type { ProxiesMapping, SubscriptionInfo } from '~/api/types';
import { getDateFnsLocale } from '~/lib/date-locale';
import { updateCollapsibleIsOpen } from '~/store/app';
import { DelayMapping } from '~/store/types';
import { ClashAPIConfig } from '~/types';
import Collapsible from '~/ui/Collapsible';
import { RotateIcon } from '~/ui/RotateIcon';

import {
  useFilterAwareCollapse,
  useFilteredAndSorted,
  useFilterSegments,
  useHealthcheckProvider,
  useTestProxyLatency,
  useUpdateProviderItem,
} from './hooks';
import { ProxyCard, ProxyCardAction, ProxyCardHeader, ProxyCardStatusRow } from './ProxyCard';
import { ProxyList, ProxyListSummaryView } from './ProxyList';
import { matchesFilter, ProxiesAppConfig } from './utils';

const { memo, useCallback } = React;

type Props = {
  name: string;
  proxies: Array<string>;
  delay: DelayMapping;
  type: 'Proxy' | 'Rule';
  vehicleType: 'HTTP' | 'File' | 'Compatible';
  updatedAt?: string;
  subscriptionInfo?: SubscriptionInfo;
  proxyMapping: ProxiesMapping;
  httpsLatencyTest: boolean;
  isOpen: boolean;
  skipTransitionKey: number;
  apiConfig: ClashAPIConfig;
  appConfig: ProxiesAppConfig;
};

export const ProxyProvider = memo(function ProxyProvider({
  name,
  proxies: all,
  delay,
  vehicleType,
  updatedAt,
  subscriptionInfo,
  proxyMapping,
  httpsLatencyTest,
  isOpen,
  skipTransitionKey,
  apiConfig,
  appConfig,
}: Props) {
  const { t, i18n } = useTranslation();
  // 提供商名本身命中搜索时，旗下节点原样展示，不再逐个过滤
  const filterSegments = useFilterSegments();
  const nameMatched = matchesFilter(name, filterSegments);
  const proxies = useFilteredAndSorted(
    all,
    delay,
    appConfig.hideUnavailableProxies,
    appConfig.proxySortBy,
    undefined,
    nameMatched,
  );

  const [updateProviderItem, isUpdating] = useUpdateProviderItem(apiConfig);
  const updateProvider = useCallback(() => updateProviderItem(name), [updateProviderItem, name]);

  const [healthcheck, isHealthcheckLoading] = useHealthcheckProvider(apiConfig, appConfig);
  const healthcheckProvider = useCallback(() => healthcheck(name), [healthcheck, name]);

  const onToggle = useCallback(
    (next: boolean) => updateCollapsibleIsOpen('proxyProvider', name, next),
    [name],
  );
  const [effectiveIsOpen, toggle] = useFilterAwareCollapse({ isOpen, nameMatched, onToggle });

  const onTestLatency = useTestProxyLatency(apiConfig, appConfig);

  const listProps = {
    all: proxies,
    proxies: proxyMapping,
    delay,
    httpsLatencyTest,
    onTestLatency,
  };

  const timeAgo = updatedAt
    ? formatDistance(new Date(updatedAt), new Date(), { locale: getDateFnsLocale(i18n.language) })
    : null;
  const used = subscriptionInfo
    ? formatBytes(subscriptionInfo.Download + subscriptionInfo.Upload)
    : null;
  const total = subscriptionInfo ? formatBytes(subscriptionInfo.Total) : null;
  const percentage = subscriptionInfo
    ? (
        ((subscriptionInfo.Download + subscriptionInfo.Upload) / subscriptionInfo.Total) *
        100
      ).toFixed(1)
    : null;

  const expireStr = () => {
    if (!subscriptionInfo || subscriptionInfo.Expire === 0) return null;
    const expire = new Date(subscriptionInfo.Expire * 1000);
    const month = String(expire.getMonth() + 1).padStart(2, '0');
    const date = String(expire.getDate()).padStart(2, '0');
    return `${expire.getFullYear()}-${month}-${date}`;
  };
  const expire = expireStr();

  return (
    <ProxyCard>
      <ProxyCardHeader
        name={name}
        type={vehicleType}
        isOpen={effectiveIsOpen}
        toggle={toggle}
        onTest={healthcheckProvider}
        isTesting={isHealthcheckLoading}
        badges={
          <span className="shrink-0 font-mono text-[0.68rem] font-medium leading-none px-[7px] py-1 rounded-md bg-badge text-badge-foreground">
            {t('node_qty', { n: proxies.length })}
          </span>
        }
        extraActions={
          <ProxyCardAction
            onClick={updateProvider}
            title={t('update_proxy_provider')}
            isBusy={isUpdating}
          >
            <RotateIcon isRotating={isUpdating} />
          </ProxyCardAction>
        }
      />

      <div className="flex flex-wrap gap-x-3 gap-y-1 mt-1.5 text-[0.72rem] text-muted-foreground">
        {subscriptionInfo ? (
          <span>
            {used} / {total} ({percentage}%)
          </span>
        ) : null}
        {expire ? <span>{t('expire_at', { date: expire })}</span> : null}
        {timeAgo ? <span>{t('updated_ago', { time: timeAgo })}</span> : null}
      </div>

      <ProxyCardStatusRow
        itemCount={proxies.length}
        allItems={all}
        delay={delay}
        renderDots={() => <ProxyListSummaryView {...listProps} />}
      />

      <Collapsible isOpen={effectiveIsOpen} skipTransitionKey={skipTransitionKey}>
        <ProxyList {...listProps} />
      </Collapsible>
    </ProxyCard>
  );
});

function formatBytes(bytes: number, decimals = 2) {
  if (!+bytes) return '0 B';
  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
}
