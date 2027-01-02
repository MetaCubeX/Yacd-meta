import { CloudDownload, RotateCw, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type { UpgradeChannel } from '~/api/configs';
import type { VersionData } from '~/api/version';
import Button from '~/ui/Button';

import {
  ConfigGroup,
  ConfigPaneHeader,
  ConfigRow,
  VersionLine,
  YACD_REPO_URL,
} from './ConfigPrimitives';
import type { ConfigAction } from './hooks';
import type { ConfigSearchMatches } from './search';
import type { CoreUpdate } from './useCoreUpdate';
import { CORE_META } from './utils';

type Props = {
  isMihomo: boolean;
  version: VersionData;
  coreUpdate: CoreUpdate | null;
  pendingAction: ConfigAction | null;
  upgradingChannel: UpgradeChannel | null;
  matches: ConfigSearchMatches['maintenance'];
  runAction: (action: ConfigAction, channel?: UpgradeChannel) => void;
};

const withUpdateDotClass =
  "relative after:content-[''] after:absolute after:-top-[3px] after:-right-[3px] after:size-2 after:rounded-full after:bg-destructive";

export function MaintenanceSection({
  isMihomo,
  version,
  coreUpdate,
  pendingAction,
  upgradingChannel,
  matches,
  runAction,
}: Props) {
  const { t } = useTranslation();
  const coreMeta = CORE_META[version.core];
  const showActionsGroup =
    matches.reload || matches.fakeIp || (isMihomo && (matches.upgradeGeo || matches.restart));
  const showUpdatesGroup = isMihomo && (matches.upgradeCore || matches.upgradeUi);

  return (
    <>
      <ConfigPaneHeader
        title={t('config_nav_maintenance')}
        description={t('config_nav_maintenance_desc')}
      />

      {showActionsGroup ? (
        <ConfigGroup title={t('config_sub_actions')}>
          {matches.reload ? (
            <ConfigRow label={t('reload_config_file')} description={t('config_reload_desc')}>
              <Button
                start={<RotateCw size={15} />}
                label={t('label_reload')}
                isLoading={pendingAction === 'reload_config'}
                disabled={pendingAction !== null}
                onClick={() => runAction('reload_config')}
              />
            </ConfigRow>
          ) : null}

          {matches.fakeIp ? (
            <ConfigRow label={t('flush_fake_ip_pool')} description={t('config_fake_ip_desc')}>
              <Button
                start={<Trash2 size={15} />}
                label={t('Clear')}
                isLoading={pendingAction === 'flush_fake_ip_pool'}
                disabled={pendingAction !== null}
                onClick={() => runAction('flush_fake_ip_pool')}
              />
            </ConfigRow>
          ) : null}

          {isMihomo && matches.upgradeGeo ? (
            <ConfigRow label={t('upgrade_geo')} description={t('config_geo_desc')}>
              <Button
                start={<CloudDownload size={15} />}
                label={t('upgrade_geo')}
                isLoading={pendingAction === 'upgrade_geo'}
                disabled={pendingAction !== null}
                onClick={() => runAction('upgrade_geo')}
              />
            </ConfigRow>
          ) : null}

          {isMihomo && matches.restart ? (
            <ConfigRow label={t('restart_core')} description={t('config_restart_desc')}>
              <Button
                className="hover:not-disabled:border-destructive hover:not-disabled:text-destructive"
                start={<RotateCw size={15} />}
                label={t('label_restart')}
                isLoading={pendingAction === 'restart_core'}
                disabled={pendingAction !== null}
                onClick={() => runAction('restart_core')}
              />
            </ConfigRow>
          ) : null}
        </ConfigGroup>
      ) : null}

      {showUpdatesGroup ? (
        <ConfigGroup title={t('config_sub_updates')}>
          {matches.upgradeCore ? (
            <ConfigRow
              label={coreMeta.name}
              align="start"
              description={
                <div className="mt-1 flex flex-col gap-1.5">
                  {version.version ? (
                    <VersionLine version={version.version} link={coreMeta.link} />
                  ) : null}
                  {coreUpdate ? (
                    <a
                      className="inline-flex w-fit items-center gap-1.5 rounded-full bg-destructive-soft px-2.5 py-0.5 text-[0.76rem] font-medium text-destructive no-underline hover:underline"
                      href={coreUpdate.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <span className="block size-1.5 shrink-0 rounded-full bg-destructive" />
                      {t('new_version_available', { version: coreUpdate.version })}
                    </a>
                  ) : null}
                </div>
              }
            >
              <div className="flex flex-wrap gap-2">
                <Button
                  className={coreUpdate?.channel === 'release' ? withUpdateDotClass : undefined}
                  start={<CloudDownload size={15} />}
                  label={t('upgrade_core_release')}
                  isLoading={upgradingChannel === 'release'}
                  disabled={pendingAction !== null}
                  onClick={() => runAction('upgrade_core', 'release')}
                />
                <Button
                  className={coreUpdate?.channel === 'alpha' ? withUpdateDotClass : undefined}
                  start={<CloudDownload size={15} />}
                  label={t('upgrade_core_alpha')}
                  isLoading={upgradingChannel === 'alpha'}
                  disabled={pendingAction !== null}
                  onClick={() => runAction('upgrade_core', 'alpha')}
                />
              </div>
            </ConfigRow>
          ) : null}

          {matches.upgradeUi ? (
            <ConfigRow
              label="Yacd"
              description={
                <div className="mt-1">
                  <VersionLine version={__VERSION__} link={YACD_REPO_URL} />
                </div>
              }
            >
              <Button
                start={<CloudDownload size={15} />}
                label={t('upgrade_ui')}
                isLoading={pendingAction === 'upgrade_ui'}
                disabled={pendingAction !== null}
                onClick={() => runAction('upgrade_ui')}
              />
            </ConfigRow>
          ) : null}
        </ConfigGroup>
      ) : null}
    </>
  );
}
