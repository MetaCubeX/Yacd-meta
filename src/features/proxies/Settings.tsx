import { X } from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { updateAppConfig } from '~/store/app';
import { SegmentedControl } from '~/ui/SegmentedControl';
import { SideSheet } from '~/ui/SideSheet';
import Switch from '~/ui/Switch';

import {
  getProxySortDirection,
  getProxySortKey,
  HEALTHCHECK_TIMEOUT_PRESETS,
  LATENCY_TIMEOUT_PRESETS,
  nextProxySortBy,
  ProxiesAppConfig,
  ProxySortKey,
  withCurrentTimeout,
} from './utils';

const { useCallback, useMemo } = React;

type Props = {
  isOpen: boolean;
  onRequestClose: () => void;
  appConfig: ProxiesAppConfig;
};

const sectionClass =
  'flex flex-col gap-2.5 pt-3.5 border-t border-separator first:pt-0 first:border-t-0';
const sectionTitleClass =
  'm-0 text-[0.72rem] font-semibold tracking-[0.06em] uppercase text-muted-foreground';
const rowLabelClass = 'text-[0.84rem] text-foreground leading-[1.35]';

function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-4 cursor-pointer">
      <span className={rowLabelClass}>{label}</span>
      <span className="flex items-center shrink-0">{children}</span>
    </label>
  );
}

/** 单独一行、控件占满宽度（输入框、分段控件用） */
function StackedRow({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1 min-w-0">
      <span className={rowLabelClass}>{label}</span>
      {children}
    </div>
  );
}

function ClearableInput({
  value,
  placeholder,
  onChange,
  onClear,
  ariaLabel,
  clearLabel,
}: {
  value: string;
  placeholder?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
  ariaLabel: string;
  clearLabel: string;
}) {
  return (
    <div className="relative flex items-center">
      <input
        className="w-full min-w-0 h-[34px] pl-[11px] pr-7 rounded-[9px] border border-input bg-input-bg text-foreground font-[inherit] text-[0.8rem] outline-none placeholder:text-muted-foreground placeholder:opacity-70 focus:border-ring"
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={onChange}
        spellCheck={false}
        aria-label={ariaLabel}
      />
      {value ? (
        <button
          type="button"
          className="absolute right-1.5 inline-flex items-center justify-center size-5 p-0 border-0 rounded-full bg-transparent text-muted-foreground cursor-pointer hover:bg-accent hover:text-foreground-strong"
          onClick={onClear}
          tabIndex={-1}
          aria-label={clearLabel}
        >
          <X size={13} />
        </button>
      ) : null}
    </div>
  );
}

export default function Settings({ isOpen, onRequestClose, appConfig }: Props) {
  const { t } = useTranslation();

  const handleLatencyUrlChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => updateAppConfig('latencyTestUrl', e.target.value),
    [],
  );
  const handleLatencyUrlClear = useCallback(() => updateAppConfig('latencyTestUrl', ''), []);

  const handleExpectedStatusChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) =>
      updateAppConfig('latencyTestExpectedStatus', e.target.value.trim()),
    [],
  );
  const handleExpectedStatusClear = useCallback(
    () => updateAppConfig('latencyTestExpectedStatus', ''),
    [],
  );

  const secondsOptions = useCallback(
    (presets: number[], current: number) =>
      withCurrentTimeout(presets, current).map((ms) => ({
        value: ms,
        label: t('secs', { n: Math.round(ms / 100) / 10 }),
      })),
    [t],
  );

  const latencyTimeoutOptions = useMemo(
    () => secondsOptions(LATENCY_TIMEOUT_PRESETS, appConfig.latencyTestTimeout),
    [secondsOptions, appConfig.latencyTestTimeout],
  );
  const healthcheckTimeoutOptions = useMemo(
    () => secondsOptions(HEALTHCHECK_TIMEOUT_PRESETS, appConfig.providerHealthcheckTimeout),
    [secondsOptions, appConfig.providerHealthcheckTimeout],
  );

  const sortKey = getProxySortKey(appConfig.proxySortBy);
  const sortDirection = getProxySortDirection(appConfig.proxySortBy);
  const sortOptions = useMemo(() => {
    const arrow = sortDirection === 'Desc' ? ' ↓' : ' ↑';
    const withArrow = (key: ProxySortKey, text: string) =>
      key === sortKey && key !== 'Natural' ? `${text}${arrow}` : text;
    return [
      { value: 'Natural' as const, label: t('sort_natural'), title: t('order_natural') },
      { value: 'Latency' as const, label: withArrow('Latency', t('sort_latency')) },
      { value: 'Name' as const, label: withArrow('Name', t('sort_name')) },
    ];
  }, [sortKey, sortDirection, t]);

  const handleSortChange = useCallback(
    (key: ProxySortKey) =>
      updateAppConfig('proxySortBy', nextProxySortBy(appConfig.proxySortBy, key)),
    [appConfig.proxySortBy],
  );

  return (
    <SideSheet
      isOpen={isOpen}
      onRequestClose={onRequestClose}
      title={t('proxy_settings')}
      size="sm"
    >
      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-4 px-6 flex flex-col gap-3.5 max-[640px]:p-4">
        <section className={sectionClass}>
          <p className={sectionTitleClass}>{t('settings_latency')}</p>

          <StackedRow label={t('latency_test_url')}>
            <ClearableInput
              value={appConfig.latencyTestUrl}
              onChange={handleLatencyUrlChange}
              onClear={handleLatencyUrlClear}
              ariaLabel={t('latency_test_url')}
              clearLabel={t('Clear')}
            />
          </StackedRow>

          <StackedRow label={t('latency_test_timeout')}>
            <SegmentedControl
              options={latencyTimeoutOptions}
              value={appConfig.latencyTestTimeout}
              onChange={(v) => updateAppConfig('latencyTestTimeout', v)}
              label={t('latency_test_timeout')}
            />
          </StackedRow>

          <StackedRow label={t('provider_healthcheck_timeout')}>
            <SegmentedControl
              options={healthcheckTimeoutOptions}
              value={appConfig.providerHealthcheckTimeout}
              onChange={(v) => updateAppConfig('providerHealthcheckTimeout', v)}
              label={t('provider_healthcheck_timeout')}
            />
          </StackedRow>

          <StackedRow label={t('latency_test_expected_status')}>
            <ClearableInput
              value={appConfig.latencyTestExpectedStatus}
              placeholder="200/204"
              onChange={handleExpectedStatusChange}
              onClear={handleExpectedStatusClear}
              ariaLabel={t('latency_test_expected_status')}
              clearLabel={t('Clear')}
            />
          </StackedRow>

          <Row label={t('prefer_backend_test_url')}>
            <Switch
              name="preferBackendLatencyTestUrl"
              checked={appConfig.preferBackendLatencyTestUrl}
              onChange={(v: boolean) => updateAppConfig('preferBackendLatencyTestUrl', v)}
            />
          </Row>
        </section>

        <section className={sectionClass}>
          <p className={sectionTitleClass}>{t('settings_display')}</p>

          <StackedRow label={t('sort_in_grp')}>
            <SegmentedControl
              options={sortOptions}
              value={sortKey}
              onChange={handleSortChange}
              label={t('sort_in_grp')}
            />
          </StackedRow>

          <Row label={t('hide_unavail_proxies')}>
            <Switch
              name="hideUnavailableProxies"
              checked={appConfig.hideUnavailableProxies}
              onChange={(v: boolean) => updateAppConfig('hideUnavailableProxies', v)}
            />
          </Row>

          <Row label={t('double_column_layout')}>
            <Switch
              name="proxiesLayout"
              checked={appConfig.proxiesLayout === 'double'}
              onChange={(v: boolean) => updateAppConfig('proxiesLayout', v ? 'double' : 'single')}
            />
          </Row>

          <Row label={t('group_by_provider')}>
            <Switch
              name="proxyGroupByProvider"
              checked={appConfig.proxyGroupByProvider}
              onChange={(v: boolean) => updateAppConfig('proxyGroupByProvider', v)}
            />
          </Row>
        </section>

        <section className={sectionClass}>
          <p className={sectionTitleClass}>{t('settings_behavior')}</p>

          <Row label={t('auto_close_conns')}>
            <Switch
              name="autoCloseOldConns"
              checked={appConfig.autoCloseOldConns}
              onChange={(v: boolean) => updateAppConfig('autoCloseOldConns', v)}
            />
          </Row>
        </section>
      </div>
    </SideSheet>
  );
}
