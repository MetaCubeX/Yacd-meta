import { LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { VersionData } from '~/api/version';
import { formatBackendTooltip } from '~/features/backend/utils';
import type { ClashAPIConfig } from '~/types';
import Button from '~/ui/Button';

import {
  ConfigGroup,
  ConfigPaneHeader,
  ConfigRow,
  VersionLine,
  YACD_REPO_URL,
} from './ConfigPrimitives';
import type { ConfigSearchMatches } from './search';
import { CORE_META } from './utils';

type Props = {
  apiConfig: ClashAPIConfig;
  version: VersionData;
  matches: ConfigSearchMatches['about'];
  openAPIConfigModal: () => void;
};

export function BackendSection({ apiConfig, version, matches, openAPIConfigModal }: Props) {
  const { t } = useTranslation();
  const coreMeta = CORE_META[version.core];
  const endpoint = apiConfig ? formatBackendTooltip(apiConfig) : '';
  const showBackendGroup = matches.backend || (Boolean(version.version) && matches.coreVersion);

  return (
    <>
      <ConfigPaneHeader title={t('config_nav_about')} description={t('config_nav_about_desc')} />

      {showBackendGroup ? (
        <ConfigGroup title={t('current_backend')}>
          {matches.backend ? (
            <ConfigRow
              label={
                <span className="inline-flex flex-wrap items-center gap-2">
                  <span>{coreMeta.name}</span>
                  {apiConfig?.alias?.trim() ? (
                    <span className="rounded-md bg-accent-soft px-2 py-0.5 text-[0.74rem] font-medium text-accent-soft-foreground">
                      {apiConfig.alias.trim()}
                    </span>
                  ) : null}
                </span>
              }
              description={<span className="font-mono text-[0.78rem] break-all">{endpoint}</span>}
            >
              <Button
                start={<LogOut size={15} />}
                label={t('switch_backend')}
                onClick={openAPIConfigModal}
              />
            </ConfigRow>
          ) : null}

          {version.version && matches.coreVersion ? (
            <ConfigRow label={t('config_core_version')} stackOnNarrow={false}>
              <VersionLine version={version.version} link={coreMeta.link} />
            </ConfigRow>
          ) : null}
        </ConfigGroup>
      ) : null}

      {matches.uiVersion ? (
        <ConfigGroup title={t('config_sub_about_ui')}>
          <ConfigRow label={t('config_ui_version')} stackOnNarrow={false}>
            <VersionLine version={__VERSION__} link={YACD_REPO_URL} />
          </ConfigRow>
        </ConfigGroup>
      ) : null}
    </>
  );
}
