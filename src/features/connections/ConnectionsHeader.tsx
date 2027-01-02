import { ArrowLeftRight, FilterX, Pause, Play, SlidersVertical, X } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '~/lib/utils';
import {
  HeaderActions,
  HeaderButton,
  HeaderIconButton,
  HeaderRowBreak,
  HeaderSearch,
  headerSearchInlineClass,
  HeaderTab,
  HeaderTabs,
  HeaderTitle,
  PageHeader,
} from '~/ui/PageHeader';

export type ConnTabKey = 'active' | 'closed';

type Props = {
  activeTab: ConnTabKey;
  setActiveTab: (tab: ConnTabKey) => void;
  /** 省略则标签不显示计数，用于首条消息到达前 */
  activeCount?: number;
  closedCount?: number;
  filterKeyword: string;
  setFilterKeyword: (value: string) => void;
  isRefreshPaused: boolean;
  toggleIsRefreshPaused: () => void;
  isFiltering: boolean;
  isSwitcherOpen: boolean;
  onToggleSwitcher: () => void;
  onCloseFiltered: () => void;
  onCloseAll: () => void;
  isSettingsOpen: boolean;
  onOpenSettings: () => void;
};

export function ConnectionsHeader({
  activeTab,
  setActiveTab,
  activeCount,
  closedCount,
  filterKeyword,
  setFilterKeyword,
  isRefreshPaused,
  toggleIsRefreshPaused,
  isFiltering,
  isSwitcherOpen,
  onToggleSwitcher,
  onCloseFiltered,
  onCloseAll,
  isSettingsOpen,
  onOpenSettings,
}: Props) {
  const { t } = useTranslation();

  return (
    <PageHeader>
      <HeaderTitle>{t('Connections')}</HeaderTitle>

      <HeaderTabs label={t('Connections')}>
        <HeaderTab
          active={activeTab === 'active'}
          label={t('Active')}
          count={activeCount}
          onClick={() => setActiveTab('active')}
        />
        <HeaderTab
          active={activeTab === 'closed'}
          label={t('Closed')}
          count={closedCount}
          onClick={() => setActiveTab('closed')}
        />
      </HeaderTabs>

      {/* 窄屏把操作钮提到第一行、搜索放到第二行 */}
      <HeaderSearch
        className={cn(headerSearchInlineClass, 'max-[768px]:order-3')}
        value={filterKeyword}
        onChange={setFilterKeyword}
        placeholder={t('search_conns_placeholder')}
      />

      <HeaderActions className="max-[768px]:order-1">
        <HeaderButton
          variant={isRefreshPaused ? 'paused' : 'ghost'}
          icon={isRefreshPaused ? <Play size={14} /> : <Pause size={14} />}
          label={isRefreshPaused ? t('Resume Refresh') : t('Pause Refresh')}
          onClick={toggleIsRefreshPaused}
        />

        {isFiltering ? (
          <HeaderButton
            variant="ghost-danger"
            icon={<FilterX size={15} />}
            label={t('close_filtered')}
            title={t('close_filter_connections')}
            onClick={onCloseFiltered}
          />
        ) : null}

        <HeaderButton
          variant="ghost-danger"
          icon={<X size={15} />}
          label={t('close_all')}
          onClick={onCloseAll}
        />

        <span className="hidden min-[769px]:block w-px h-5 mx-0.5 bg-border shrink-0" aria-hidden />

        <span className="contents" data-proxy-switcher-trigger>
          <HeaderIconButton
            icon={<ArrowLeftRight size={16} />}
            label={t('switch_group_node')}
            active={isSwitcherOpen}
            expanded={isSwitcherOpen}
            onClick={onToggleSwitcher}
          />
        </span>

        <HeaderIconButton
          icon={<SlidersVertical size={17} />}
          label={t('conn_settings')}
          active={isSettingsOpen}
          expanded={isSettingsOpen}
          onClick={onOpenSettings}
        />
      </HeaderActions>

      {/* 窄屏下强制换行，让搜索独占第二行 */}
      <HeaderRowBreak className="max-[768px]:order-2" />
    </PageHeader>
  );
}
