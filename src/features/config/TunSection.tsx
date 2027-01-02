import { useTranslation } from 'react-i18next';

import type { ClashGeneralConfig } from '~/api/types';
import { SegmentedControl } from '~/ui/SegmentedControl';
import Switch from '~/ui/Switch';

import { ConfigGroup, ConfigPaneHeader, ConfigRow } from './ConfigPrimitives';
import type { ConfigSearchMatches } from './search';
import { TUN_STACK_OPTIONS } from './utils';

type Props = {
  configState: ClashGeneralConfig;
  matches: ConfigSearchMatches['tun'];
  onChange: (payload: { name: string; value: unknown }) => void;
};

function ReadonlyValue({ value, fallback }: { value?: string; fallback: string }) {
  if (!value) {
    return <span className="text-[0.82rem] text-muted-foreground">{fallback}</span>;
  }
  return (
    <span className="inline-flex items-center rounded-lg border border-border bg-secondary px-2.5 py-1 font-mono text-[0.8rem] text-foreground-strong">
      {value}
    </span>
  );
}

export function TunSection({ configState, matches, onChange }: Props) {
  const { t } = useTranslation();
  const stackValue = configState.tun?.stack?.toLowerCase() ?? '';
  const showTunMain = matches.enable || matches.stack;
  const showTunDevice = matches.device || matches.interfaceName;

  return (
    <>
      <ConfigPaneHeader title={t('config_nav_tun')} description={t('config_nav_tun_desc')} />

      {showTunMain ? (
        <ConfigGroup title="TUN">
          {matches.enable ? (
            <ConfigRow label={t('enable_tun_device')} stackOnNarrow={false}>
              <Switch
                checked={configState.tun?.enable}
                onChange={(value: boolean) => onChange({ name: 'enable', value })}
              />
            </ConfigRow>
          ) : null}

          {matches.stack ? (
            <ConfigRow label={t('config_tun_stack')}>
              <SegmentedControl
                className="w-[296px] max-[560px]:w-full"
                label={t('config_tun_stack')}
                value={stackValue}
                options={TUN_STACK_OPTIONS.map(([value, label]) => ({ value, label }))}
                onChange={(value) => onChange({ name: 'stack', value })}
              />
            </ConfigRow>
          ) : null}
        </ConfigGroup>
      ) : null}

      {showTunDevice ? (
        <ConfigGroup title={t('config_sub_tun_device')}>
          {matches.device ? (
            <ConfigRow label={t('config_tun_device')} stackOnNarrow={false}>
              <ReadonlyValue value={configState.tun?.device} fallback={t('config_not_set')} />
            </ConfigRow>
          ) : null}

          {matches.interfaceName ? (
            <ConfigRow label={t('config_interface_name')} stackOnNarrow={false}>
              <ReadonlyValue value={configState['interface-name']} fallback={t('config_not_set')} />
            </ConfigRow>
          ) : null}
        </ConfigGroup>
      ) : null}
    </>
  );
}
