import * as React from 'react';
import { useTranslation } from 'react-i18next';

import type { ClashGeneralConfig } from '~/api/types';
import Input from '~/ui/Input';
import { SegmentedControl } from '~/ui/SegmentedControl';
import Select from '~/ui/Select';
import Switch from '~/ui/Switch';

import { ConfigGroup, ConfigPaneHeader, ConfigRow } from './ConfigPrimitives';
import type { ConfigSearchMatches } from './search';
import { LOG_LEVEL_OPTIONS, MODE_OPTIONS, PORT_FIELDS } from './utils';

type Props = {
  configState: ClashGeneralConfig;
  isMihomo: boolean;
  matches: ConfigSearchMatches['proxy'];
  onChange: (payload: { name: string; value: unknown }) => void;
  onBlur: (
    e:
      | React.FocusEvent<HTMLSelectElement | HTMLInputElement>
      | React.ChangeEvent<HTMLSelectElement | HTMLInputElement>,
  ) => void;
};

const selectControlClass = 'w-[180px] max-[560px]:w-full';

export function CoreSection({ configState, isMihomo, matches, onChange, onBlur }: Props) {
  const { t } = useTranslation();

  const modeOptions = React.useMemo(
    () =>
      configState['mode-list']
        ? configState['mode-list'].map((value) => [value, value] as [string, string])
        : MODE_OPTIONS,
    [configState],
  );
  const selectedMode = configState['mode-list'] ? configState.mode : configState.mode.toLowerCase();
  const useSegmentedMode = modeOptions.length <= 4;

  const visiblePortFields = React.useMemo(
    () =>
      isMihomo
        ? PORT_FIELDS.filter((f) => configState[f.key] !== undefined && matches.portKeys.has(f.key))
        : [],
    [configState, isMihomo, matches.portKeys],
  );

  const showRuntimeGroup = matches.mode || matches.logLevel || matches.allowLan || matches.sniffing;

  return (
    <>
      <ConfigPaneHeader title={t('config_nav_proxy')} description={t('config_nav_proxy_desc')} />

      {showRuntimeGroup ? (
        <ConfigGroup title={t('config_sub_runtime')}>
          {matches.mode ? (
            <ConfigRow label={t('config_mode')}>
              {useSegmentedMode ? (
                <SegmentedControl
                  className="w-[288px] max-[560px]:w-full"
                  label={t('config_mode')}
                  value={selectedMode}
                  options={modeOptions.map(([value, label]) => ({ value, label }))}
                  onChange={(value) => onChange({ name: 'mode', value })}
                />
              ) : (
                <Select
                  className={selectControlClass}
                  aria-label={t('config_mode')}
                  options={modeOptions}
                  selected={selectedMode}
                  onChange={(e) => onChange({ name: 'mode', value: e.target.value })}
                />
              )}
            </ConfigRow>
          ) : null}

          {matches.logLevel ? (
            <ConfigRow label={t('config_log_level')}>
              <Select
                className={selectControlClass}
                aria-label={t('config_log_level')}
                options={LOG_LEVEL_OPTIONS}
                selected={configState['log-level'].toLowerCase()}
                onChange={(e) => onChange({ name: 'log-level', value: e.target.value })}
              />
            </ConfigRow>
          ) : null}

          {isMihomo && matches.allowLan ? (
            <ConfigRow label={t('allow_lan')} stackOnNarrow={false}>
              <Switch
                name="allow-lan"
                checked={configState['allow-lan']}
                onChange={(value: boolean) => onChange({ name: 'allow-lan', value })}
              />
            </ConfigRow>
          ) : null}

          {isMihomo && matches.sniffing ? (
            <ConfigRow label={t('tls_sniffing')} stackOnNarrow={false}>
              <Switch
                name="sniffing"
                checked={configState['sniffing']}
                onChange={(value: boolean) => onChange({ name: 'sniffing', value })}
              />
            </ConfigRow>
          ) : null}
        </ConfigGroup>
      ) : null}

      {visiblePortFields.length > 0 ? (
        <ConfigGroup
          title={t('config_sub_ports')}
          description={t('config_sub_ports_desc')}
          className="divide-y-0"
        >
          <div className="grid grid-cols-2 gap-3.5 p-4 min-[960px]:grid-cols-3 max-[340px]:grid-cols-1 max-[768px]:p-3.5">
            {visiblePortFields.map((field) => (
              <label key={field.key} className="flex flex-col gap-1.5">
                <span className="text-[0.78rem] font-medium text-muted-foreground">
                  {field.label}
                </span>
                <Input
                  name={field.key}
                  inputMode="numeric"
                  className="font-mono tabular-nums"
                  value={configState[field.key]}
                  onChange={({ target: { name, value } }) => onChange({ name, value })}
                  onBlur={onBlur}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                />
              </label>
            ))}
          </div>
        </ConfigGroup>
      ) : null}
    </>
  );
}
