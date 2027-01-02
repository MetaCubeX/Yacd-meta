import { ChevronDown, ChevronUp, SlidersVertical, Zap } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { proxyFilterText } from '~/store/proxies';
import {
  HeaderActions,
  HeaderButton,
  HeaderIconButton,
  HeaderSearch,
  HeaderTab,
  HeaderTabs,
  HeaderTitle,
  PageHeader,
} from '~/ui/PageHeader';
import { RotateIcon } from '~/ui/RotateIcon';
import { TextFilter } from '~/ui/TextFilter';

// Desktop DOM order is title -> tabs -> search -> actions; on narrow screens
// actions move to row 1 and search occupies row 2 via its 100% flex-basis.
export const proxiesHeaderActionsClass = 'max-[1024px]:order-1';
export const proxiesHeaderSearchClass = 'max-[1024px]:order-2';

type TabKey = 'proxies' | 'providers';

type Props = {
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  /** 搜索后可见的代理组数 */
  groupCount: number;
  /** 提供商总数，决定标签是否出现（搜索时标签不该消失） */
  providerCount: number;
  /** 搜索后可见的提供商数，只影响标签上的计数 */
  visibleProviderCount: number;
  isSettingsOpen: boolean;
  onOpenSettings: () => void;
  onToggleCollapseAll: () => void;
  allCollapsed: boolean;
  onTestAll: () => void;
  isTestingLatency: boolean;
  onUpdateAllProviders: () => void;
  isUpdatingProviders: boolean;
};

export function ProxiesHeader({
  activeTab,
  setActiveTab,
  groupCount,
  providerCount,
  visibleProviderCount,
  isSettingsOpen,
  onOpenSettings,
  onToggleCollapseAll,
  allCollapsed,
  onTestAll,
  isTestingLatency,
  onUpdateAllProviders,
  isUpdatingProviders,
}: Props) {
  const { t } = useTranslation();

  return (
    <PageHeader>
      <HeaderTitle>{t('Proxies')}</HeaderTitle>

      <HeaderTabs label={t('Proxies')}>
        <HeaderTab
          active={activeTab === 'proxies'}
          label={t('proxy_groups')}
          count={groupCount}
          onClick={() => setActiveTab('proxies')}
        />
        {providerCount > 0 ? (
          <HeaderTab
            active={activeTab === 'providers'}
            label={t('providers')}
            count={visibleProviderCount}
            onClick={() => setActiveTab('providers')}
          />
        ) : null}
      </HeaderTabs>

      <HeaderSearch className={proxiesHeaderSearchClass}>
        <TextFilter textAtom={proxyFilterText} placeholder={t('search_proxies_placeholder')} />
      </HeaderSearch>

      <HeaderActions className={proxiesHeaderActionsClass}>
        {activeTab === 'providers' && providerCount > 0 ? (
          <HeaderButton
            icon={<RotateIcon isRotating={isUpdatingProviders} />}
            label={t('update_all_proxy_provider')}
            onClick={onUpdateAllProviders}
          />
        ) : null}

        <HeaderButton
          icon={allCollapsed ? <ChevronDown size={17} /> : <ChevronUp size={17} />}
          label={allCollapsed ? t('expand_all') : t('collapse_all')}
          onClick={onToggleCollapseAll}
        />

        <HeaderButton
          variant="primary"
          icon={<Zap size={16} />}
          label={isTestingLatency ? t('testing') : t('test_all')}
          busy={isTestingLatency}
          disabled={isTestingLatency}
          onClick={onTestAll}
        />

        <HeaderIconButton
          icon={<SlidersVertical size={17} />}
          label={t('proxy_settings')}
          active={isSettingsOpen}
          expanded={isSettingsOpen}
          onClick={onOpenSettings}
        />
      </HeaderActions>
    </PageHeader>
  );
}
