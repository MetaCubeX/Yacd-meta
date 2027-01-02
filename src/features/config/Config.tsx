import { useAtomValue } from 'jotai';
import {
  Network,
  Palette,
  PanelTop,
  SearchX,
  Server,
  SlidersHorizontal,
  Wrench,
  X,
} from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import type { ClashGeneralConfig } from '~/api/types';
import { formatBackendTooltip } from '~/features/backend/utils';
import { useMediaQuery, useSlidingIndicator } from '~/lib/hooks';
import { cn } from '~/lib/utils';
import {
  clashAPIConfigAtom,
  selectedChartStyleIndexAtom,
  tabTitleAtom,
  updateAppConfig,
} from '~/store/app';
import { TabTitleConfig } from '~/store/types';
import { ClashAPIConfig } from '~/types';
import Button from '~/ui/Button';
import { HeaderSearch, HeaderTitle, PageHeader } from '~/ui/PageHeader';
import { Skeleton, SkeletonText } from '~/ui/Skeleton';

import { AppearanceSection } from './AppearanceSection';
import { BackendSection } from './BackendSection';
import { CoreSection } from './CoreSection';
import { useConfigPage, useConfigsQuery } from './hooks';
import { MaintenanceSection } from './MaintenanceSection';
import { getConfigSearchMatches, type SectionId } from './search';
import { TabTitleSettings } from './TabTitleSettings';
import { TunSection } from './TunSection';
import { CORE_META, PORT_FIELDS } from './utils';

type NavItem = {
  id: SectionId;
  label: string;
  icon: React.ReactNode;
  dot?: 'success' | 'danger';
};

type NavGroup = {
  id: string;
  label: string;
  items: NavItem[];
};

const pageClass = 'flex h-full min-h-0 flex-col';
const bodyClass =
  'flex min-h-0 flex-1 flex-col mx-8 mt-3 mb-6 max-[1024px]:mx-4 max-[1024px]:mb-4 max-[768px]:m-0';
const shellClass =
  'mx-auto flex min-h-0 w-full max-w-[1120px] flex-1 overflow-hidden rounded-2xl border border-border bg-card shadow-card max-[768px]:max-w-none max-[768px]:rounded-none max-[768px]:border-0 max-[768px]:bg-transparent max-[768px]:shadow-none';
const contentScrollClass =
  'min-h-0 min-w-0 flex-1 overflow-y-auto px-8 pt-6 pb-16 max-[1024px]:px-6 max-[768px]:px-3.5 max-[768px]:pt-4 max-[768px]:pb-12';
const contentInnerClass = 'flex w-full max-w-[700px] flex-col gap-9';
const sectionBlockClass =
  'flex flex-col gap-5 border-t border-separator/80 pt-8 first:border-t-0 first:pt-0';

const dotClass: Record<NonNullable<NavItem['dot']>, string> = {
  success: 'bg-success',
  danger: 'bg-destructive',
};

const SCROLL_SPY_OFFSET = 72;
const PROGRAMMATIC_SCROLL_LOCK_MS = 650;

type ContentProps = {
  configs: ClashGeneralConfig;
  selectedChartStyleIndex: number;
  apiConfig: ClashAPIConfig;
  tabTitle: TabTitleConfig;
};

/** 首次拉取到 /configs 前显示骨架屏，避免空状态闪烁 */
export default function Config() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const selectedChartStyleIndex = useAtomValue(selectedChartStyleIndexAtom);
  const tabTitle = useAtomValue(tabTitleAtom);
  const { data: configs } = useConfigsQuery(apiConfig);

  if (!configs) return <ConfigSkeleton />;
  return (
    <React.Suspense fallback={<ConfigSkeleton />}>
      <ConfigContent
        configs={configs}
        selectedChartStyleIndex={selectedChartStyleIndex}
        apiConfig={apiConfig}
        tabTitle={tabTitle}
      />
    </React.Suspense>
  );
}

const SKELETON_NAV_ITEMS = [88, 64, 80, 84, 76, 88];
const SKELETON_ROWS = [4, 3];

function ConfigSkeleton() {
  const { t } = useTranslation();

  return (
    <div className={pageClass} aria-busy>
      <PageHeader>
        <HeaderTitle>{t('Config')}</HeaderTitle>
        <HeaderSearch className="max-[1024px]:order-2">
          <Skeleton className="h-[38px] w-full rounded-[10px] max-[768px]:h-[34px]" />
        </HeaderSearch>
      </PageHeader>
      <div className={bodyClass}>
        <div className={shellClass}>
          <div className="grid min-h-0 flex-1 grid-cols-[232px_minmax(0,1fr)] max-[768px]:grid-cols-1 max-[768px]:grid-rows-[auto_minmax(0,1fr)]">
            <div className="flex flex-col gap-2 border-r border-separator bg-secondary px-3 py-4 max-[768px]:flex-row max-[768px]:overflow-hidden max-[768px]:border-r-0 max-[768px]:border-b max-[768px]:bg-background max-[768px]:py-2.5">
              {SKELETON_NAV_ITEMS.map((w, i) => (
                <div key={i} className="flex h-9 shrink-0 items-center gap-2.5 px-3">
                  <Skeleton width={16} height={16} radius={4} />
                  <SkeletonText width={w} />
                </div>
              ))}
            </div>
            <div className={contentScrollClass}>
              <div className={contentInnerClass}>
                <div>
                  <Skeleton width={140} height={24} radius={6} />
                  <Skeleton className="mt-2" width={260} height={14} radius={4} />
                </div>
                {SKELETON_ROWS.map((rowCount, groupIdx) => (
                  <div key={groupIdx} className="flex flex-col gap-2">
                    <Skeleton className="ml-1" width={72} height={12} radius={4} />
                    <div className="divide-y divide-separator rounded-xl border border-border bg-card">
                      {Array.from({ length: rowCount }, (_, j) => (
                        <div
                          key={j}
                          className="flex items-center justify-between gap-4 px-4 py-3.5"
                        >
                          <SkeletonText width={j % 2 ? 120 : 96} />
                          <Skeleton width={j % 2 ? 160 : 44} height={32} radius={8} />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ConfigContent({ configs, selectedChartStyleIndex, apiConfig, tabTitle }: ContentProps) {
  const { t } = useTranslation();
  const isNarrow = useMediaQuery('(max-width: 768px)');
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = React.useState('');
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  const {
    configState,
    openAPIConfigModal,
    handleInputOnChange,
    handleInputOnBlur,
    runAction,
    pendingAction,
    upgradingChannel,
    versionQuery: { data: version },
    coreUpdate,
  } = useConfigPage({
    apiConfig,
    configs,
  });

  // sing-box 的 clash API 只是子集：没有端口、TUN、内核/面板/GEO 升级和重启。
  const isMihomo = version.core === 'mihomo';
  const coreMeta = CORE_META[version.core];
  const backendEndpoint = apiConfig ? formatBackendTooltip(apiConfig) : '';

  const availablePortKeys = React.useMemo(
    () =>
      isMihomo ? PORT_FIELDS.filter((f) => configState[f.key] !== undefined).map((f) => f.key) : [],
    [configState, isMihomo],
  );

  const matches = React.useMemo(
    () =>
      getConfigSearchMatches(searchQuery, {
        t,
        isMihomo,
        availablePortKeys,
        coreName: coreMeta.name,
        hasCoreVersion: Boolean(version.version),
        backendEndpoint,
        backendAlias: apiConfig?.alias,
      }),
    [
      apiConfig?.alias,
      availablePortKeys,
      backendEndpoint,
      coreMeta.name,
      isMihomo,
      searchQuery,
      t,
      version.version,
    ],
  );

  const visibleNavGroups = React.useMemo<NavGroup[]>(() => {
    const coreItems: NavItem[] = [
      ...(matches.proxy.visible
        ? [
            {
              id: 'proxy' as const,
              label: t('config_nav_proxy'),
              icon: <SlidersHorizontal size={16} />,
            },
          ]
        : []),
      ...(isMihomo && matches.tun.visible
        ? [
            {
              id: 'tun' as const,
              label: t('config_nav_tun'),
              icon: <Network size={16} />,
              dot: configState.tun?.enable ? ('success' as const) : undefined,
            },
          ]
        : []),
      ...(matches.maintenance.visible
        ? [
            {
              id: 'maintenance' as const,
              label: t('config_nav_maintenance'),
              icon: <Wrench size={16} />,
              dot: coreUpdate ? ('danger' as const) : undefined,
            },
          ]
        : []),
    ];

    const dashboardItems: NavItem[] = [
      ...(matches.appearance.visible
        ? [
            {
              id: 'appearance' as const,
              label: t('config_nav_appearance'),
              icon: <Palette size={16} />,
            },
          ]
        : []),
      ...(matches.tabTitle.visible
        ? [
            {
              id: 'tab-title' as const,
              label: t('config_nav_tab_title'),
              icon: <PanelTop size={16} />,
            },
          ]
        : []),
      ...(matches.about.visible
        ? [
            {
              id: 'about' as const,
              label: t('config_nav_about'),
              icon: <Server size={16} />,
            },
          ]
        : []),
    ];

    return [
      { id: 'core', label: t('config_group_core'), items: coreItems },
      { id: 'dashboard', label: t('config_group_dashboard'), items: dashboardItems },
    ].filter((group) => group.items.length > 0);
  }, [configState.tun?.enable, coreUpdate, isMihomo, matches, t]);

  const visibleSectionIds = React.useMemo(
    () => visibleNavGroups.flatMap((group) => group.items.map((item) => item.id)),
    [visibleNavGroups],
  );

  const initialSectionParam = searchParams.get('section') as SectionId | null;
  const [activeSection, setActiveSection] = React.useState<SectionId>(() =>
    initialSectionParam && visibleSectionIds.includes(initialSectionParam)
      ? initialSectionParam
      : (visibleSectionIds[0] ?? 'proxy'),
  );

  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const sectionRefs = React.useRef<Partial<Record<SectionId, HTMLElement | null>>>({});
  const navButtonRefs = React.useRef<Partial<Record<SectionId, HTMLButtonElement | null>>>({});
  const programmaticScrollRef = React.useRef(false);
  const scrollLockTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const initialScrolledRef = React.useRef(false);

  const { containerRef: navInnerRef, indicatorRef } = useSlidingIndicator('[aria-current="true"]');

  const setSectionRef = React.useCallback(
    (id: SectionId) => (node: HTMLElement | null) => {
      sectionRefs.current[id] = node;
    },
    [],
  );

  const setNavButtonRef = React.useCallback(
    (id: SectionId) => (node: HTMLButtonElement | null) => {
      navButtonRefs.current[id] = node;
    },
    [],
  );

  const clearScrollLock = React.useCallback(() => {
    programmaticScrollRef.current = false;
    if (scrollLockTimerRef.current !== null) {
      clearTimeout(scrollLockTimerRef.current);
      scrollLockTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => clearScrollLock, [clearScrollLock]);

  const scrollToSection = React.useCallback(
    (id: SectionId, smooth: boolean) => {
      const container = scrollContainerRef.current;
      const target = sectionRefs.current[id];
      if (!container || !target) return;

      const containerRect = container.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const topPadding = isNarrow ? 16 : 24;
      const nextTop = Math.max(
        0,
        container.scrollTop + (targetRect.top - containerRect.top) - topPadding,
      );

      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const useSmooth = smooth && !reduceMotion;

      clearScrollLock();
      if (useSmooth) {
        programmaticScrollRef.current = true;
        scrollLockTimerRef.current = setTimeout(clearScrollLock, PROGRAMMATIC_SCROLL_LOCK_MS);
      }

      container.scrollTo({ top: nextTop, behavior: useSmooth ? 'smooth' : 'auto' });
    },
    [clearScrollLock, isNarrow],
  );

  // 首次挂载时如果 URL 带有 ?section=xxx，直接定位到对应区块
  React.useEffect(() => {
    if (initialScrolledRef.current) return;
    initialScrolledRef.current = true;
    if (
      initialSectionParam &&
      initialSectionParam !== visibleSectionIds[0] &&
      visibleSectionIds.includes(initialSectionParam)
    ) {
      scrollToSection(initialSectionParam, false);
    }
  }, [initialSectionParam, scrollToSection, visibleSectionIds]);

  // 搜索结果变更时：若当前激活项已不在列表中，切回第一项并回到顶部
  React.useEffect(() => {
    if (visibleSectionIds.length === 0) return;
    if (!visibleSectionIds.includes(activeSection)) {
      setActiveSection(visibleSectionIds[0]);
    }
    if (searchQuery.trim() !== '' && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [activeSection, searchQuery, visibleSectionIds]);

  // 滚动联动（ScrollSpy）
  React.useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container || visibleSectionIds.length === 0) return;

    let rafId: number | null = null;

    const updateActiveFromScroll = () => {
      rafId = null;
      if (programmaticScrollRef.current) return;

      const { scrollTop, clientHeight, scrollHeight } = container;
      if (scrollTop <= 8) {
        setActiveSection(visibleSectionIds[0]);
        return;
      }
      if (scrollTop + clientHeight >= scrollHeight - 24) {
        setActiveSection(visibleSectionIds[visibleSectionIds.length - 1]);
        return;
      }

      const containerTop = container.getBoundingClientRect().top;
      let current = visibleSectionIds[0];
      for (const id of visibleSectionIds) {
        const el = sectionRefs.current[id];
        if (!el) continue;
        const relativeTop = el.getBoundingClientRect().top - containerTop;
        if (relativeTop <= SCROLL_SPY_OFFSET) {
          current = id;
        } else {
          break;
        }
      }
      setActiveSection(current);
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(updateActiveFromScroll);
    };

    const onScrollEnd = () => {
      clearScrollLock();
    };

    container.addEventListener('scroll', onScroll, { passive: true });
    container.addEventListener('scrollend', onScrollEnd);
    return () => {
      container.removeEventListener('scroll', onScroll);
      container.removeEventListener('scrollend', onScrollEnd);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [clearScrollLock, visibleSectionIds]);

  // 窄屏横向目录栏跟随当前激活项滚动，避免高亮项留在视口外
  React.useEffect(() => {
    if (!isNarrow) return;
    const btn = navButtonRefs.current[activeSection];
    btn?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [activeSection, isNarrow]);

  const handleNavClick = React.useCallback(
    (id: SectionId) => {
      setActiveSection(id);
      scrollToSection(id, true);
      setSearchParams(
        (prev) => {
          const updated = new URLSearchParams(prev);
          if (id === 'proxy') {
            updated.delete('section');
          } else {
            updated.set('section', id);
          }
          return updated;
        },
        { replace: true },
      );
    },
    [scrollToSection, setSearchParams],
  );

  const handleClearSearch = React.useCallback(() => {
    setSearchQuery('');
    searchInputRef.current?.focus();
  }, []);

  const effectiveActive = visibleSectionIds.includes(activeSection)
    ? activeSection
    : visibleSectionIds[0];

  return (
    <div className={pageClass}>
      <PageHeader>
        <HeaderTitle>{t('Config')}</HeaderTitle>

        <HeaderSearch
          className={cn('max-[1024px]:order-2', searchQuery ? '[&_input]:pr-9' : undefined)}
        >
          <input
            ref={searchInputRef}
            type="text"
            name="config-filter"
            autoComplete="off"
            value={searchQuery}
            placeholder={t('search_config_placeholder')}
            aria-label={t('search_config_placeholder')}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && searchQuery) {
                setSearchQuery('');
              }
            }}
          />
          {searchQuery ? (
            <button
              type="button"
              className="absolute right-1.5 inline-flex size-6 cursor-pointer items-center justify-center rounded-md border-0 bg-transparent text-muted-foreground transition-colors duration-150 hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              onClick={handleClearSearch}
              aria-label={t('Clear')}
              title={t('Clear')}
            >
              <X size={13} />
            </button>
          ) : null}
        </HeaderSearch>

        {version.version ? (
          <div className="flex min-w-0 shrink-0 items-center gap-2 rounded-full border border-border bg-secondary px-3 py-1 text-[0.78rem] text-muted-foreground max-[1024px]:order-1 max-[1024px]:ml-auto">
            <span className="font-medium text-foreground">{coreMeta.name}</span>
            <span className="truncate font-mono tabular-nums">{version.version}</span>
          </div>
        ) : null}
      </PageHeader>

      <div className={bodyClass}>
        <div className={shellClass}>
          <div className="grid min-h-0 flex-1 grid-cols-[232px_minmax(0,1fr)] max-[768px]:grid-cols-1 max-[768px]:grid-rows-[auto_minmax(0,1fr)]">
            {visibleNavGroups.length > 0 ? (
              <nav
                aria-label={t('Config')}
                className="overflow-y-auto border-r border-separator bg-secondary px-3 py-4 max-[768px]:overflow-x-auto max-[768px]:overflow-y-hidden max-[768px]:border-r-0 max-[768px]:border-b max-[768px]:bg-background max-[768px]:px-3 max-[768px]:py-2 max-[768px]:[scrollbar-width:none] max-[768px]:[&::-webkit-scrollbar]:hidden"
              >
                <div
                  ref={navInnerRef}
                  className="relative flex flex-col items-stretch gap-0.5 max-[768px]:inline-flex max-[768px]:min-w-full max-[768px]:flex-row max-[768px]:items-center max-[768px]:gap-1"
                >
                  <div
                    ref={indicatorRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-0 z-0 box-border rounded-[10px] bg-card opacity-0 shadow-segment will-change-transform data-[animate=true]:transition-[transform,width,height] data-[animate=true]:duration-[280ms] data-[animate=true]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:data-[animate=true]:transition-none max-[768px]:border max-[768px]:border-border"
                  />
                  {visibleNavGroups.map((group, groupIdx) => (
                    <React.Fragment key={group.id}>
                      <div
                        role="presentation"
                        className={cn(
                          'px-3 pb-1.5 text-[0.7rem] font-semibold tracking-[0.06em] uppercase text-muted-foreground select-none max-[768px]:hidden',
                          groupIdx > 0 && 'mt-4 border-t border-separator/80 pt-3',
                        )}
                      >
                        {group.label}
                      </div>
                      {group.items.map((item) => {
                        const isActive = effectiveActive === item.id;
                        return (
                          <button
                            key={item.id}
                            ref={setNavButtonRef(item.id)}
                            type="button"
                            aria-current={isActive ? 'true' : undefined}
                            onClick={() => handleNavClick(item.id)}
                            className={cn(
                              'relative z-1 flex h-9 shrink-0 cursor-pointer items-center justify-start gap-2.5 appearance-none rounded-[10px] border-0 bg-transparent px-3 py-0 text-left font-sans text-[0.86rem] whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-2 max-[768px]:h-8 max-[768px]:px-2.5 max-[768px]:text-[0.8rem]',
                              isActive
                                ? 'font-semibold text-foreground-strong'
                                : 'font-normal text-muted-foreground hover:bg-accent hover:text-foreground',
                            )}
                          >
                            <span
                              className={cn(
                                'flex shrink-0',
                                isActive ? 'text-primary' : 'text-muted-foreground',
                              )}
                            >
                              {item.icon}
                            </span>
                            <span className="min-w-0 truncate">{item.label}</span>
                            {item.dot ? (
                              <span
                                className={cn(
                                  'ml-auto size-2 shrink-0 rounded-full',
                                  dotClass[item.dot],
                                )}
                                aria-hidden
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </nav>
            ) : (
              <div className="border-r border-separator bg-secondary max-[768px]:hidden" />
            )}

            <div ref={scrollContainerRef} className={contentScrollClass}>
              {matches.hasAnyMatch ? (
                <div className={contentInnerClass}>
                  {matches.proxy.visible ? (
                    <section
                      ref={setSectionRef('proxy')}
                      id="config-section-proxy"
                      data-section-id="proxy"
                      className={sectionBlockClass}
                    >
                      <CoreSection
                        configState={configState}
                        isMihomo={isMihomo}
                        matches={matches.proxy}
                        onChange={handleInputOnChange}
                        onBlur={handleInputOnBlur}
                      />
                    </section>
                  ) : null}

                  {isMihomo && matches.tun.visible ? (
                    <section
                      ref={setSectionRef('tun')}
                      id="config-section-tun"
                      data-section-id="tun"
                      className={sectionBlockClass}
                    >
                      <TunSection
                        configState={configState}
                        matches={matches.tun}
                        onChange={handleInputOnChange}
                      />
                    </section>
                  ) : null}

                  {matches.maintenance.visible ? (
                    <section
                      ref={setSectionRef('maintenance')}
                      id="config-section-maintenance"
                      data-section-id="maintenance"
                      className={sectionBlockClass}
                    >
                      <MaintenanceSection
                        isMihomo={isMihomo}
                        version={version}
                        coreUpdate={coreUpdate}
                        pendingAction={pendingAction}
                        upgradingChannel={upgradingChannel}
                        matches={matches.maintenance}
                        runAction={runAction}
                      />
                    </section>
                  ) : null}

                  {matches.appearance.visible ? (
                    <section
                      ref={setSectionRef('appearance')}
                      id="config-section-appearance"
                      data-section-id="appearance"
                      className={sectionBlockClass}
                    >
                      <AppearanceSection
                        selectedChartStyleIndex={selectedChartStyleIndex}
                        matches={matches.appearance}
                      />
                    </section>
                  ) : null}

                  {matches.tabTitle.visible ? (
                    <section
                      ref={setSectionRef('tab-title')}
                      id="config-section-tab-title"
                      data-section-id="tab-title"
                      className={sectionBlockClass}
                    >
                      <TabTitleSettings
                        config={tabTitle}
                        onChange={(next) => updateAppConfig('tabTitle', next)}
                      />
                    </section>
                  ) : null}

                  {matches.about.visible ? (
                    <section
                      ref={setSectionRef('about')}
                      id="config-section-about"
                      data-section-id="about"
                      className={sectionBlockClass}
                    >
                      <BackendSection
                        apiConfig={apiConfig}
                        version={version}
                        matches={matches.about}
                        openAPIConfigModal={openAPIConfigModal}
                      />
                    </section>
                  ) : null}
                </div>
              ) : (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center gap-3 text-center">
                  <div className="flex size-11 items-center justify-center rounded-xl border border-border bg-secondary text-muted-foreground">
                    <SearchX size={20} />
                  </div>
                  <div className="flex flex-col gap-1">
                    <p className="m-0 text-[0.95rem] font-semibold text-foreground-strong">
                      {t('config_search_empty_title')}
                    </p>
                    <p className="m-0 text-[0.8rem] text-muted-foreground">
                      {t('config_search_empty_hint')}
                    </p>
                  </div>
                  <Button label={t('config_search_clear')} onClick={handleClearSearch} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
