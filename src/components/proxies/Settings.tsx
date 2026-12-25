import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { SegmentedControl } from '~/components/shared/SegmentedControl';
import Switch from '~/components/shared/SwitchThemed';
import {
  getProxySortDirection,
  getProxySortKey,
  HEALTHCHECK_TIMEOUT_PRESETS,
  LATENCY_TIMEOUT_PRESETS,
  nextProxySortBy,
  ProxiesAppConfig,
  ProxySortKey,
  withCurrentTimeout,
} from '~/modules/proxies/utils';
import { updateAppConfig } from '~/store/app';

const { useCallback, useMemo } = React;

type Props = {
  appConfig: ProxiesAppConfig;
};

const sectionTitleClass =
  'm-0 text-[0.7rem] font-semibold tracking-[0.06em] uppercase text-muted-foreground';
const rowLabelClass = 'text-[0.8rem] text-foreground leading-[1.35]';
const dividerClass = 'h-px bg-separator border-0 my-0.5';

function Row({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className={rowLabelClass}>{label}</span>
      <div className="flex items-center shrink-0">{children}</div>
    </div>
  );
}

/** 单独一行、控件占满宽度（输入框、分段控件用） */
function StackedRow({ label, children }: { label: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-[5px] min-w-0">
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
}: {
  value: string;
  placeholder?: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClear: () => void;
  ariaLabel: string;
}) {
  return (
    <div className="relative flex items-center">
      <input
        className="w-full py-2 pr-[26px] pl-2.5 border border-border rounded-[10px] bg-secondary text-foreground font-sans text-[0.78rem] outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-muted-foreground placeholder:opacity-70 focus:border-primary focus:shadow-[0_0_0_3px_rgba(59,130,246,0.15)]"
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
          className="absolute right-2 bg-transparent border-0 cursor-pointer text-muted-foreground p-0 leading-none text-[15px] flex items-center hover:text-foreground"
          onClick={onClear}
          tabIndex={-1}
          aria-label="clear"
        >
          ×
        </button>
      ) : null}
    </div>
  );
}

export default function Settings({ appConfig }: Props) {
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
    <div className="w-[340px] max-w-full flex flex-col gap-2.5">
      <p className={sectionTitleClass}>{t('settings_latency')}</p>

      <StackedRow label={t('latency_test_url')}>
        <ClearableInput
          value={appConfig.latencyTestUrl}
          onChange={handleLatencyUrlChange}
          onClear={handleLatencyUrlClear}
          ariaLabel={t('latency_test_url')}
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
        />
      </StackedRow>

      <Row label={t('prefer_backend_test_url')}>
        <Switch
          name="preferBackendLatencyTestUrl"
          checked={appConfig.preferBackendLatencyTestUrl}
          onChange={(v: boolean) => updateAppConfig('preferBackendLatencyTestUrl', v)}
        />
      </Row>

      <hr className={dividerClass} />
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

      <hr className={dividerClass} />
      <p className={sectionTitleClass}>{t('settings_behavior')}</p>

      <Row label={t('auto_close_conns')}>
        <Switch
          name="autoCloseOldConns"
          checked={appConfig.autoCloseOldConns}
          onChange={(v: boolean) => updateAppConfig('autoCloseOldConns', v)}
        />
      </Row>
    </div>
  );
}
