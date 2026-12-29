import { useAtomValue } from 'jotai';
import { Box } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';

import { BackendSwitcher } from '~/features/backend/BackendSwitcher';
import { useSlidingIndicator } from '~/lib/hooks';
import { cn } from '~/lib/utils';
import {
  clashAPIConfigAtom,
  clashAPIConfigsAtom,
  selectClashAPIConfig,
  selectedClashAPIConfigIndexAtom,
  switchTheme,
  themeAtom,
} from '~/store/app';
import { useVersionNoSuspense } from '~/store/version';
import type { ClashAPIConfig } from '~/types';
import { ThemeSwitcher } from '~/ui/ThemeSwitcher';

import {
  ConfigIcon,
  ConnectionsIcon,
  LogsIcon,
  OverviewIcon,
  ProxiesIcon,
  RulesIcon,
} from './SideBarIcons';

const META_LOGO_BG = "url('./logo.png')";
const SINGBOX_LOGO_BG =
  "url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAyNyIgaGVpZ2h0PSIxMTA5IiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHhtbG5zOnhsaW5rPSJodHRwOi8vd3d3LnczLm9yZy8xOTk5L3hsaW5rIiB4bWw6c3BhY2U9InByZXNlcnZlIiBvdmVyZmxvdz0iaGlkZGVuIj4KICA8ZGVmcz4KICAgIDxmaWx0ZXIgaWQ9ImZ4MCIgeD0iLTEwJSIgeT0iLTEwJSIgd2lkdGg9IjEyMCUiIGhlaWdodD0iMTIwJSIgZmlsdGVyVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBwcmltaXRpdmVVbml0cz0idXNlclNwYWNlT25Vc2UiPgogICAgICA8ZmVDb21wb25lbnRUcmFuc2ZlciBjb2xvci1pbnRlcnBvbGF0aW9uLWZpbHRlcnM9InNSR0IiPgogICAgICAgIDxmZUZ1bmNSIHR5cGU9ImRpc2NyZXRlIiB0YWJsZVZhbHVlcz0iMCAwIiAvPgogICAgICAgICAgPGZlRnVuY0cgdHlwZT0iZGlzY3JldGUiIHRhYmxlVmFsdWVzPSIwIDAiIC8+CiAgICAgICAgICA8ZmVGdW5jQiB0eXBlPSJkaXNjcmV0ZSIgdGFibGVWYWx1ZXM9IjAgMCIgLz4KICAgICAgICAgIDxmZUZ1bmNBIHR5cGU9ImxpbmVhciIgc2xvcGU9IjAuNCIgaW50ZXJjZXB0PSIwIiAvPgogICAgICA8L2ZlQ29tcG9uZW50VHJhbnNmZXI+CiAgICAgICAgPGZlR2F1c3NpYW5CbHVyIHN0ZERldmlhdGlvbj0iNC41ODMzMyA0LjU4MzMzIiAvPgogICAgPC9maWx0ZXI+CiAgICAgIDxjbGlwUGF0aCBpZD0iY2xpcDEiPgogICAgICA8cmVjdCB4PSI2OTIiIHk9Ijg1NSIgd2lkdGg9IjEwMjciIGhlaWdodD0iMTEwOSIgLz4KICAgIDwvY2xpcFBhdGg+CiAgICAgIDxjbGlwUGF0aCBpZD0iY2xpcDIiPgogICAgICA8cmVjdCB4PSItMiIgeT0iLTIiIHdpZHRoPSI1NDEiIGhlaWdodD0iNzg2IiAvPgogICAgPC9jbGlwUGF0aD4KICAgICAgPGNsaXBQYXRoIGlkPSJjbGlwMyI+CiAgICAgIDxyZWN0IHg9IjAiIHk9IjAiIHdpZHRoPSI1MzUiIGhlaWdodD0iNzgyIiAvPgogICAgPC9jbGlwUGF0aD4KICA8L2RlZnM+CiAgICA8ZyBjbGlwLXBhdGg9InVybCgjY2xpcDEpIiB0cmFuc2Zvcm09InRyYW5zbGF0ZSgtNjkyIC04NTUpIj4KICAgIDxwYXRoIGQ9Ik02OTIgMTE5MSA2OTIgMTU3NS42OUM2OTIgMTY0MC40MSA3MzEuNDk5IDE2NTEuMTkgNzMxLjQ5OSAxNjUxLjE5TDExNDguMDMgMTkzMS42MkMxMjEyLjY2IDE5NzQuNzcgMTE5NC43MSAxODgxLjI5IDExOTQuNzEgMTg4MS4yOUwxMTk0LjcxIDE1MjguOTYgNjkyIDExOTFaIiBmaWxsPSIjMzc0NzRGIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiIC8+CiAgICAgICAgPGcgY2xpcC1wYXRoPSJ1cmwoI2NsaXAyKSIgZmlsdGVyPSJ1cmwoI2Z4MCkiIHRyYW5zZm9ybT0idHJhbnNsYXRlKDExODQgMTE4MikiPgogICAgICA8ZyBjbGlwLXBhdGg9InVybCgjY2xpcDMpIj4KICAgICAgICA8cGF0aCBkPSJNNTIwLjQ4MiAxNS40ODE5IDUyMC40ODIgNDAwLjE3NkM1MjAuNDgyIDQ2NC44OSA0ODAuOTgzIDQ3NS42NzYgNDgwLjk4MyA0NzUuNjc2IDQ4MC45ODMgNDc1LjY3NiAxMjkuMDg2IDcxMi45NjMgNjQuNDUyMyA3NTYuMTA2LTAuMTgxODE0IDc5OS4yNSAxNy43NzIxIDcwNS43NzMgMTcuNzcyMSA3MDUuNzczTDE3Ljc3MjEgMzUzLjQzNyA1MjAuNDgyIDE1LjQ4MTlaIiBmaWxsPSIjNDU1QTY0IiBmaWxsLXJ1bGU9ImV2ZW5vZGQiIC8+CiAgICAgIDwvZz4KICAgIDwvZz4KICAgICAgICA8cGF0aCBkPSJNMTY5OCAxMTkxIDE2OTggMTU3NS42OUMxNjk4IDE2NDAuNDEgMTY1OC41IDE2NTEuMTkgMTY1OC41IDE2NTEuMTkgMTY1OC41IDE2NTEuMTkgMTMwNi42IDE4ODguNDggMTI0MS45NyAxOTMxLjYyIDExNzcuMzQgMTk3NC43NyAxMTk1LjI5IDE4ODEuMjkgMTE5NS4yOSAxODgxLjI5TDExOTUuMjkgMTUyOC45NiAxNjk4IDExOTFaIiBmaWxsPSIjNDU1QTY0IiBmaWxsLXJ1bGU9ImV2ZW5vZGQiIC8+CiAgICAgICAgPHBhdGggZD0iTTEyNDEuNzEgODY4LjQ3M0MxMjEyLjk2IDg1MC41MDkgMTE2OS44NSA4NTAuNTA5IDExNDQuNyA4NjguNDczTDcxMy41NTcgMTE2My4wN0M2ODQuODE0IDExODEuMDQgNjg0LjgxNCAxMjEzLjM3IDcxMy41NTcgMTIzMS4zM0wxMTQ0LjcgMTUyOS41M0MxMTczLjQ0IDE1NDcuNDkgMTIxNi41NiAxNTQ3LjQ5IDEyNDEuNzEgMTUyOS41M0wxNjc2LjQ0IDEyMjcuNzRDMTcwNS4xOSAxMjA5Ljc4IDE3MDUuMTkgMTE3Ny40NCAxNjc2LjQ0IDExNTkuNDhMMTI0MS43MSA4NjguNDczWiIgZmlsbD0iIzU0NkU3QSIgZmlsbC1ydWxlPSJldmVub2RkIiAvPgogICAgICAgIDxwYXRoIGQ9Ik0xMTk1IDE5NDlDMTE3My40IDE5NDkgMTE1OSAxOTM1LjE5IDExNTkgMTkxNy45MkwxMTU5IDE1MzEuMDhDMTE1OSAxNTEzLjgyIDExNzMuNCAxNTAwIDExOTUgMTUwMCAxMjE2LjYgMTUwMCAxMjMxIDE1MTMuODIgMTIzMSAxNTMxLjA4TDEyMzEgMTkxNC40NkMxMjMxIDE5MzUuMTkgMTIxNi42IDE5NDkgMTE5NSAxOTQ5WiIgZmlsbD0iIzU0NkU3QSIgZmlsbC1ydWxlPSJldmVub2RkIiAvPgogICAgICAgIDxwYXRoIGQ9Ik0xNTUzLjkyIDE0MzUuOTJDMTU1My45MiAxNDcxLjg5IDE1NTcuNSAxNDg2LjI3IDE1MTguMDMgMTUxMS40NUwxNDI4LjMyIDE1NjguOTlDMTM4OC44NSAxNTk0LjE3IDEzNzQuNSAxNTcyLjU5IDEzNzQuNSAxNTQwLjIyTDEzNzQuNSAxNDQ2LjcxQzEzNzQuNSAxNDM5LjUyIDEzNzQuNSAxNDM1LjkyIDEzNjMuNzMgMTQyOC43MyAxMjcwLjQzIDEzNjMuOTkgOTExLjU5MSAxMTE1Ljg0IDg0NyAxMDY5LjA5TDEwMTIuMDcgOTU0QzEwNTguNzIgOTgyLjc3MiAxMzk5LjYxIDEyMDkuMzUgMTUzOS41NiAxMzA2LjQ1IDE1NDYuNzQgMTMxMC4wNSAxNTUwLjMzIDEzMTcuMjQgMTU1MC4zMyAxMzIwLjg0TDE1NTAuMzMgMTQzNS45MloiIGZpbGw9IiM5OUFBQjUiIGZpbGwtcnVsZT0iZXZlbm9kZCIgLz4KICAgICAgICA8cGF0aCBkPSJNMTU0My40MSAxMzEwLjIxQzEzOTkuODIgMTIxMy4xNyAxMDU4Ljc5IDk4Ni43NTIgMTAxNS43MiA5NThMOTUxLjEwMyA5OTcuNTM0IDg0NyAxMDY5LjQxQzkxMS42MTUgMTExNi4xNCAxMjcwLjU5IDEzNjAuNTMgMTM2My45MiAxNDI1LjIyIDEzNzEuMSAxNDI4LjgxIDEzNzEuMSAxNDMyLjQxIDEzNzEuMSAxNDM2TDE1NDcgMTMxMy44QzE1NDcgMTMxMy44IDE1NDcgMTMxMC4yMSAxNTQzLjQxIDEzMTAuMjFaIiBmaWxsPSIjQ0NENkREIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiIC8+CiAgICAgICAgPHBhdGggZD0iTTE1NTQuOSAxNDM1LjQ4IDE1NTQuOSAxMzI0LjE5QzE1NTQuOSAxMzE3LjAxIDE1NTEuMyAxMzEzLjQyIDE1NDQuMTEgMTMwOS44MyAxNDAwLjI4IDEyMTIuODkgMTA1OC42NyA5ODYuNzIxIDEwMTUuNTEgOTU4TDk0MCAxMDA4LjI2QzEwNjIuMjYgMTA5MC44MyAxMzg5LjQ5IDEzMDYuMjQgMTQ3NS43OSAxMzY3LjI3IDE0ODYuNTggMTM3NC40NSAxNDg2LjU4IDEzODEuNjMgMTQ4Ni41OCAxMzg1LjIyTDE0ODYuNTggMTUzNiAxNTIyLjU0IDE1MTAuODdDMTU1OC41IDE0ODUuNzQgMTU1NC45IDE0NjcuNzkgMTU1NC45IDE0MzUuNDhaIiBmaWxsPSIjQ0NENkREIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiIC8+CiAgICAgICAgPHBhdGggZD0iTTE1NDMuMjMgMTMwOS45NUMxMzk5LjYgMTIxMi45OCAxMDU4LjQ5IDk4Ni43MzEgMTAxNS40IDk1OEw5NDAgMTAwOC4yOEMxMDYyLjA4IDEwOTAuODggMTM4OC44MyAxMzA2LjM2IDE0NzUuMDEgMTM2Ny40MSAxNDc1LjAxIDEzNjcuNDEgMTQ3OC42IDEzNzEgMTQ3OC42IDEzNzFMMTU1NCAxMzE3LjEzQzE1NDYuODIgMTMxMy41NCAxNTQ2LjgyIDEzMDkuOTUgMTU0My4yMyAxMzA5Ljk1WiIgZmlsbD0iI0UxRThFRCIgZmlsbC1ydWxlPSJldmVub2RkIiAvPgogIDwvZz4KPC9zdmc+')";

const icons = {
  activity: OverviewIcon,
  globe: ProxiesIcon,
  command: RulesIcon,
  link: ConnectionsIcon,
  file: LogsIcon,
  settings: ConfigIcon,
};

const SideBarRow = React.memo(function SideBarRow({
  isActive,
  to,
  iconId,
  labelText,
}: SideBarRowProps) {
  const Comp = icons[iconId];
  return (
    <Link
      to={to}
      className={cn(
        'group relative z-1 mx-2 my-1 flex items-center rounded-lg px-2.5 py-1.5 no-underline shadow-[inset_0_0_0_1px_transparent] transition-[background-color,color,transform] duration-[180ms] ease-in-out min-[30em]:px-5 min-[30em]:py-2 motion-reduce:transition-none max-[768px]:m-0 max-[768px]:flex-1 max-[768px]:flex-row max-[768px]:justify-center max-[768px]:rounded-[14px] max-[768px]:px-3.5 max-[768px]:py-2 max-[768px]:hover:transform-none max-[768px]:hover:shadow-none',
        isActive
          ? 'text-white hover:bg-transparent hover:text-white max-[768px]:text-primary max-[768px]:hover:text-primary'
          : 'text-foreground hover:bg-[rgba(176,206,255,0.221)] hover:text-primary',
      )}
      aria-current={isActive ? 'page' : undefined}
    >
      <Comp
        isActive={isActive}
        className={cn(
          'size-[22px] shrink-0 transition-transform duration-[180ms] ease-in-out group-active:scale-[0.92] min-[30em]:size-6 motion-reduce:transition-none',
          isActive ? 'max-[768px]:scale-115' : '[@media(hover:hover)]:group-hover:scale-110',
        )}
      />
      <div
        className={cn(
          'pl-3.5 text-[0.75em] min-[30em]:text-[1em] max-[768px]:hidden',
          isActive && 'font-semibold',
        )}
      >
        {labelText}
      </div>
    </Link>
  );
});

interface SideBarRowProps {
  isActive: boolean;
  to: string;
  iconId: keyof typeof icons;
  labelText: string;
}

const pages: Array<Omit<SideBarRowProps, 'isActive'>> = [
  {
    to: '/home',
    iconId: 'activity',
    labelText: 'Overview',
  },
  {
    to: '/proxies',
    iconId: 'globe',
    labelText: 'Proxies',
  },
  {
    to: '/rules',
    iconId: 'command',
    labelText: 'Rules',
  },
  {
    to: '/connections',
    iconId: 'link',
    labelText: 'Conns',
  },
  {
    to: '/logs',
    iconId: 'file',
    labelText: 'Logs',
  },
  {
    to: '/configs',
    iconId: 'settings',
    labelText: 'Config',
  },
];

export default function SideBar() {
  const apiConfig = useAtomValue(clashAPIConfigAtom);
  const apiConfigs = useAtomValue(clashAPIConfigsAtom);
  const selectedClashAPIConfigIndex = useAtomValue(selectedClashAPIConfigIndexAtom);
  const theme = useAtomValue(themeAtom);
  const { t } = useTranslation();
  const location = useLocation();
  const { containerRef, indicatorRef } = useSlidingIndicator('[aria-current="page"]');

  // 不能 suspend：后端连不上时侧边栏是唯一能切到别的后端的地方
  const version = useVersionNoSuspense(apiConfig);
  // fetchVersion 失败时返回空对象而不是抛错，所以拿 version 字段判断连通
  const backendStatus = !version ? 'checking' : version.version ? 'connected' : 'unreachable';
  const onSelectBackend = React.useCallback(
    (config: ClashAPIConfig) => selectClashAPIConfig(config),
    [],
  );
  return (
    <div className="relative w-[180px] min-w-[180px] shrink-0 border-r border-chrome-border bg-chrome backdrop-blur-[24px] backdrop-saturate-[180%] max-[768px]:fixed max-[768px]:inset-x-0 max-[768px]:top-0 max-[768px]:z-[100] max-[768px]:w-full max-[768px]:min-w-0 max-[768px]:border-r-0 max-[768px]:bg-background max-[768px]:px-4 max-[768px]:pt-[max(8px,env(safe-area-inset-top))] max-[768px]:pb-2 max-[768px]:backdrop-blur-none max-[768px]:backdrop-saturate-100">
      <div
        className="mt-3 h-[120px] bg-[length:80px] bg-center bg-no-repeat max-[768px]:hidden"
        style={{
          backgroundImage: version?.core === 'sing-box' ? SINGBOX_LOGO_BG : META_LOGO_BG,
        }}
      />
      <div
        className="relative max-[768px]:flex max-[768px]:items-center max-[768px]:justify-around max-[768px]:overflow-visible max-[768px]:rounded-[20px] max-[768px]:border max-[768px]:border-separator max-[768px]:bg-[var(--color-bg-sidebar)] max-[768px]:px-2 max-[768px]:py-1.5 max-[768px]:shadow-[0_4px_24px_rgba(0,0,0,0.12),0_1px_4px_rgba(0,0,0,0.08)]"
        ref={containerRef}
      >
        <div
          className="pointer-events-none absolute top-0 left-0 z-0 box-border rounded-lg bg-[linear-gradient(135deg,#60a5fa_0%,var(--color-focus-blue)_100%)] opacity-0 shadow-[0_4px_12px_rgba(59,130,246,0.28)] will-change-transform data-[animate=true]:transition-[transform,width,height] data-[animate=true]:duration-[320ms] data-[animate=true]:ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:data-[animate=true]:transition-none max-[768px]:rounded-[14px] max-[768px]:bg-[rgba(99,160,255,0.18)] max-[768px]:bg-none max-[768px]:shadow-none"
          ref={indicatorRef}
          aria-hidden="true"
        />
        {pages.map(({ to, iconId, labelText }) => (
          <SideBarRow
            key={to}
            to={to}
            isActive={location.pathname === to}
            iconId={iconId}
            labelText={t(labelText)}
          />
        ))}
      </div>
      <div className="absolute right-3 bottom-3 left-3 flex flex-col gap-2 max-[768px]:hidden">
        <BackendSwitcher
          apiConfigs={apiConfigs}
          selectedIndex={selectedClashAPIConfigIndex}
          status={backendStatus}
          onSelect={onSelectBackend}
        />
        <div className="flex min-w-0 items-center gap-2">
          <ThemeSwitcher theme={theme} onChange={switchTheme} />
          {version?.version ? (
            <span
              className="flex min-w-0 items-center gap-1.5 text-[0.8125rem] tabular-nums text-muted-foreground"
              title={version.version}
            >
              <Box className="size-[15px] shrink-0" />
              <span className="truncate">{version.version}</span>
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
