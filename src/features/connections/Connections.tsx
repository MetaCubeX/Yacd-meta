import { useAtomValue } from 'jotai';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import type { ProxiesMapping } from '~/api/types';
import { useProxiesQueryNoSuspense } from '~/features/proxies/hooks';
import { isSwitchableGroup } from '~/features/proxies/utils';
import { clashAPIConfigAtom, proxiesAppConfigAtom } from '~/store/app';
import { FormattedConn } from '~/store/connections';

import ConnectionSettingsModal from './ConnectionSettingsModal';
import { ConnectionsHeader, ConnTabKey } from './ConnectionsHeader';
import { ConnectionStats } from './ConnectionStats';
import ConnectionTable from './ConnectionTable';
import {
  useCloseConnections,
  useConnectionColumns,
  useConnectionFilters,
  useConnectionSettings,
  useConnectionsStream,
  useConnectionStats,
  useSourceMapState,
} from './hooks';
import ModalCloseAllConnections from './ModalCloseAllConnections';
import ProxySwitcherOverlay, { ChainContext } from './ProxySwitcherOverlay';
import { getDefaultSortDir, getInitialSort, saveSort, sortConns, SortState } from './utils';

const { useCallback, useMemo, useState } = React;

const EMPTY_PROXIES: ProxiesMapping = {};
const EMPTY_GROUP_NAMES: string[] = [];

export default function Connections() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const appConfig = useAtomValue(proxiesAppConfigAtom);
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<ConnTabKey>('active');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const { sourceMap, setSourceMap } = useSourceMapState();
  const { settings, updateSettings } = useConnectionSettings();
  const { visibleColumns, addColumn, removeColumn, setColumns, resetColumns } =
    useConnectionColumns();

  const {
    conns,
    closedConns,
    total,
    isLoading,
    isRefreshPaused,
    toggleIsRefreshPaused,
    closeAllConnections,
  } = useConnectionsStream(apiConfig);

  const isClosedTab = activeTab === 'closed';

  const {
    filterKeyword,
    setFilterKeyword,
    columnFilters,
    setColumnFilter,
    filterableColumns,
    getFilterOptions,
    filteredConns,
    filteredClosedConns,
    isFiltering,
  } = useConnectionFilters({
    conns,
    closedConns,
    isClosedTab,
    columns: visibleColumns,
    sourceMap,
    settings,
    t,
  });

  const stats = useConnectionStats(conns, total);

  const [sort, setSortState] = useState<SortState>(() => getInitialSort());
  // 点同一列切换升降序，点别的列换列并回到该列的默认方向
  const setSort = useCallback((key: string) => {
    setSortState((prev) => {
      const next: SortState =
        prev.key === key
          ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
          : { key, dir: getDefaultSortDir(key) };
      saveSort(next);
      return next;
    });
  }, []);

  const rows = isClosedTab ? filteredClosedConns : filteredConns;
  const poolSize = isClosedTab ? closedConns.length : conns.length;

  const sortedRows = React.useMemo(() => sortConns(rows, sort), [rows, sort]);

  const { closeConn, closeConns } = useCloseConnections(apiConfig);

  const {
    data: proxiesData,
    dataUpdatedAt: proxiesUpdatedAt,
    isLoading: isProxiesLoading,
  } = useProxiesQueryNoSuspense(apiConfig);
  const proxies = proxiesData?.proxies ?? EMPTY_PROXIES;
  const groupNames = proxiesData?.groupNames ?? EMPTY_GROUP_NAMES;

  const switchableGroups = useMemo(() => {
    const set = new Set<string>();
    for (const name of groupNames) {
      if (isSwitchableGroup(proxies[name])) set.add(name);
    }
    return set;
  }, [groupNames, proxies]);

  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [selectedGroup, setSelectedGroup] = useState('');
  const [chainContext, setChainContext] = useState<ChainContext | null>(null);

  const pickDefaultGroup = useCallback(() => {
    const activeSet = new Set<string>();
    for (const conn of conns) {
      for (const hop of conn.chains) {
        if (switchableGroups.has(hop)) activeSet.add(hop);
      }
    }
    for (const name of groupNames) {
      if (activeSet.has(name)) return name;
    }
    for (const name of groupNames) {
      if (switchableGroups.has(name)) return name;
    }
    return '';
  }, [conns, groupNames, switchableGroups]);

  const effectiveSwitcherGroup = useMemo(() => {
    if (!isSwitcherOpen) return '';
    if (selectedGroup && switchableGroups.has(selectedGroup)) return selectedGroup;
    return pickDefaultGroup();
  }, [isSwitcherOpen, selectedGroup, switchableGroups, pickDefaultGroup]);

  const handleSelectProxyGroup = useCallback((groupName: string, conn: FormattedConn) => {
    const hops = [...conn.chains].reverse();
    setSelectedGroup(groupName);
    setChainContext({
      host: conn.host,
      outerGroup: hops[0] ?? groupName,
      hops,
    });
    setIsSwitcherOpen(true);
  }, []);

  const handleToggleSwitcher = useCallback(() => {
    if (isSwitcherOpen) {
      setIsSwitcherOpen(false);
      return;
    }
    if (!selectedGroup || !switchableGroups.has(selectedGroup)) {
      setSelectedGroup(pickDefaultGroup());
      setChainContext(null);
    }
    setIsSwitcherOpen(true);
  }, [isSwitcherOpen, pickDefaultGroup, selectedGroup, switchableGroups]);

  const handleCloseSwitcher = useCallback(() => {
    setIsSwitcherOpen(false);
  }, []);

  const handleClearChainContext = useCallback(() => {
    setChainContext(null);
  }, []);

  const canFilterByGroup = useMemo(
    () => visibleColumns.some((c) => c.id === 'chains'),
    [visibleColumns],
  );
  const chainsFilter = columnFilters.chains;
  const isFilteringThisGroup = Boolean(
    effectiveSwitcherGroup &&
    chainsFilter &&
    chainsFilter.length === 1 &&
    chainsFilter[0] === effectiveSwitcherGroup,
  );
  const handleToggleFilterByGroup = useCallback(
    (groupName: string) => {
      if (chainsFilter && chainsFilter.length === 1 && chainsFilter[0] === groupName) {
        setColumnFilter('chains', []);
      } else {
        setColumnFilter('chains', [groupName]);
      }
    },
    [chainsFilter, setColumnFilter],
  );

  const [isCloseAllModalOpen, setIsCloseAllModalOpen] = useState(false);
  const [isCloseFilteredModalOpen, setIsCloseFilteredModalOpen] = useState(false);

  const handleCloseAll = useCallback(() => {
    closeAllConnections();
    setIsCloseAllModalOpen(false);
  }, [closeAllConnections]);

  const handleCloseFiltered = useCallback(async () => {
    await closeConns(filteredConns);
    setIsCloseFilteredModalOpen(false);
  }, [closeConns, filteredConns]);

  return (
    <div className="flex flex-col h-full min-h-0">
      <ConnectionsHeader
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        activeCount={isLoading ? undefined : filteredConns.length}
        closedCount={isLoading ? undefined : filteredClosedConns.length}
        filterKeyword={filterKeyword}
        setFilterKeyword={setFilterKeyword}
        isRefreshPaused={isRefreshPaused}
        toggleIsRefreshPaused={toggleIsRefreshPaused}
        isFiltering={isFiltering}
        isSwitcherOpen={isSwitcherOpen}
        onToggleSwitcher={handleToggleSwitcher}
        onCloseFiltered={() => setIsCloseFilteredModalOpen(true)}
        onCloseAll={() => setIsCloseAllModalOpen(true)}
        isSettingsOpen={isSettingsOpen}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      <ConnectionStats {...stats} isLoading={isLoading} />

      <div className="relative flex flex-col flex-1 min-h-0 mt-3 mx-8 mb-6 max-[1024px]:mt-3 max-[1024px]:mx-4 max-[1024px]:mb-4 max-[768px]:mt-2 max-[768px]:mx-3 max-[768px]:mb-2.5">
        <ConnectionTable
          isLoading={isLoading}
          data={sortedRows}
          totalCount={poolSize}
          columns={visibleColumns}
          sort={sort}
          setSort={setSort}
          isClosed={isClosedTab}
          fullChain={settings.fullChain}
          onCloseConn={closeConn}
          columnFilters={columnFilters}
          setColumnFilter={setColumnFilter}
          filterableColumns={filterableColumns}
          getFilterOptions={getFilterOptions}
          switchableGroups={switchableGroups}
          activeSwitcherGroup={isSwitcherOpen ? effectiveSwitcherGroup : null}
          onSelectProxyGroup={handleSelectProxyGroup}
        />

        {isSwitcherOpen ? (
          <ProxySwitcherOverlay
            apiConfig={apiConfig}
            appConfig={appConfig}
            proxies={proxies}
            groupNames={groupNames}
            dataUpdatedAt={proxiesUpdatedAt}
            isLoading={isProxiesLoading}
            switchableGroups={switchableGroups}
            selectedGroup={effectiveSwitcherGroup}
            onSelectGroup={setSelectedGroup}
            chainContext={chainContext}
            onClearChainContext={handleClearChainContext}
            conns={conns}
            canFilterByGroup={canFilterByGroup}
            isFilteringThisGroup={isFilteringThisGroup}
            onToggleFilterByGroup={handleToggleFilterByGroup}
            onCloseConns={closeConns}
            onClose={handleCloseSwitcher}
          />
        ) : null}
      </div>

      <ModalCloseAllConnections
        isOpen={isCloseAllModalOpen}
        primaryButtonOnTap={handleCloseAll}
        onRequestClose={() => setIsCloseAllModalOpen(false)}
      />
      <ModalCloseAllConnections
        confirm={'close_filter_connections'}
        isOpen={isCloseFilteredModalOpen}
        primaryButtonOnTap={handleCloseFiltered}
        onRequestClose={() => setIsCloseFilteredModalOpen(false)}
      />
      <ConnectionSettingsModal
        isOpen={isSettingsOpen}
        onRequestClose={() => setIsSettingsOpen(false)}
        settings={settings}
        updateSettings={updateSettings}
        visibleColumns={visibleColumns}
        addColumn={addColumn}
        removeColumn={removeColumn}
        setColumns={setColumns}
        resetColumns={resetColumns}
        sourceMap={sourceMap}
        setSourceMap={setSourceMap}
      />
    </div>
  );
}
