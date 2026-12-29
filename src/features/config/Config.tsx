import { useAtomValue } from 'jotai';
import {
  CloudDownload,
  Cpu,
  LogOut,
  Monitor,
  RotateCw,
  Settings,
  Trash2,
  Wrench,
} from 'lucide-react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import type { ClashGeneralConfig } from '~/api/types';
import { formatBackendTooltip } from '~/features/backend/utils';
import {
  clashAPIConfigAtom,
  selectChartStyleIndex,
  selectedChartStyleIndexAtom,
  tabTitleAtom,
  updateAppConfig,
} from '~/store/app';
import { TabTitleConfig } from '~/store/types';
import { ClashAPIConfig } from '~/types';
import Button from '~/ui/Button';
import Input from '~/ui/Input';
import Select from '~/ui/Select';
import { Skeleton, SkeletonText } from '~/ui/Skeleton';
import SvgGithub from '~/ui/SvgGithub';
import Switch from '~/ui/Switch';

import { FontSettings } from './FontSettings';
import { useConfigPage, useConfigsQuery } from './hooks';
import { Selection2 } from './Selection';
import { TabTitleSettings } from './TabTitleSettings';
import TrafficChartSample from './TrafficChartSample';
import {
  CONFIG_CHART_STYLE_PROPS,
  CORE_META,
  LANGUAGE_OPTIONS,
  LOG_LEVEL_OPTIONS,
  MODE_OPTIONS,
  PORT_FIELDS,
  TUN_STACK_OPTIONS,
} from './utils';

const YACD_REPO_URL = 'https://github.com/MetaCubeX/Yacd-meta';

const rootClass =
  'mx-auto flex max-w-[1000px] flex-col gap-6 px-5 py-[30px] max-[768px]:px-2.5 max-[768px]:py-[15px]';
const cardClass = 'mb-6 rounded-xl border border-border bg-card p-6 shadow-card';
const sectionTitleClass =
  'mb-[15px] flex items-center gap-2.5 py-2.5 text-[1.1rem] font-bold text-foreground-strong';
const sectionClass =
  'grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] items-start gap-6 max-[768px]:grid-cols-1';
const labelClass = 'pt-2.5 pb-2 text-[0.85rem] tracking-[0.5px] uppercase text-muted-foreground';
const wrapSwitchClass = 'flex h-10 items-center';
const withUpdateDotClass =
  "relative after:content-[''] after:absolute after:-top-[3px] after:-right-[3px] after:size-2 after:rounded-full after:bg-destructive";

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

const SKELETON_FIELD_COUNTS = [6, 4, 6];

function ConfigSkeleton() {
  return (
    <div className={rootClass} aria-busy>
      {SKELETON_FIELD_COUNTS.map((fieldCount, i) => (
        <div key={i} className={cardClass}>
          <div className={sectionTitleClass}>
            <Skeleton width={20} height={20} radius={5} />
            <SkeletonText width={96} />
          </div>
          <div className={sectionClass}>
            {Array.from({ length: fieldCount }, (_, j) => (
              <div key={j}>
                <div className={labelClass}>
                  <SkeletonText width={j % 2 ? 72 : 104} />
                </div>
                <Skeleton height={36} radius={8} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function ConfigContent({ configs, selectedChartStyleIndex, apiConfig, tabTitle }: ContentProps) {
  const { t, i18n } = useTranslation();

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
  const coreMeta = CORE_META[version.core];
  // sing-box 的 clash API 只是子集：没有端口、TUN、内核/面板/GEO 升级和重启。
  // 版本号跟着升级按钮走，sing-box 的版本号放在当前后端里
  const isMihomo = version.core === 'mihomo';

  return (
    <div>
      <div className={rootClass}>
        <div className={cardClass}>
          <div className={sectionTitleClass}>
            <Settings size={20} />
            {t('general')}
          </div>
          <div className={sectionClass}>
            {isMihomo &&
              PORT_FIELDS.map((f) =>
                configState[f.key] !== undefined ? (
                  <div key={f.key}>
                    <div className={labelClass}>{f.label}</div>
                    <Input
                      name={f.key}
                      value={configState[f.key]}
                      onChange={({ target: { name, value } }) =>
                        handleInputOnChange({ name, value })
                      }
                      onBlur={handleInputOnBlur}
                    />
                  </div>
                ) : null,
              )}

            <div>
              <div className={labelClass}>Mode</div>
              <Select
                options={
                  configState['mode-list']
                    ? configState['mode-list'].map((value) => [value, value])
                    : MODE_OPTIONS
                }
                selected={
                  configState['mode-list'] ? configState.mode : configState.mode.toLowerCase()
                }
                onChange={(e) => handleInputOnChange({ name: 'mode', value: e.target.value })}
              />
            </div>

            <div>
              <div className={labelClass}>Log Level</div>
              <Select
                options={LOG_LEVEL_OPTIONS}
                selected={configState['log-level'].toLowerCase()}
                onChange={(e) => handleInputOnChange({ name: 'log-level', value: e.target.value })}
              />
            </div>

            {isMihomo && (
              <div>
                <div className={labelClass}>{t('allow_lan')}</div>
                <div className={wrapSwitchClass}>
                  <Switch
                    name="allow-lan"
                    checked={configState['allow-lan']}
                    onChange={(value: boolean) =>
                      handleInputOnChange({ name: 'allow-lan', value: value })
                    }
                  />
                </div>
              </div>
            )}

            {isMihomo && (
              <div>
                <div className={labelClass}>{t('tls_sniffing')}</div>
                <div className={wrapSwitchClass}>
                  <Switch
                    name="sniffing"
                    checked={configState['sniffing']}
                    onChange={(value: boolean) =>
                      handleInputOnChange({ name: 'sniffing', value: value })
                    }
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {isMihomo && (
          <div className={cardClass}>
            <div className={sectionTitleClass}>
              <Cpu size={20} />
              TUN
            </div>
            <div className={sectionClass}>
              <div>
                <div className={labelClass}>{t('enable_tun_device')}</div>
                <div className={wrapSwitchClass}>
                  <Switch
                    checked={configState['tun']?.enable}
                    onChange={(value: boolean) =>
                      handleInputOnChange({ name: 'enable', value: value })
                    }
                  />
                </div>
              </div>
              <div>
                <div className={labelClass}>TUN IP Stack</div>
                <Select
                  options={TUN_STACK_OPTIONS}
                  selected={configState.tun?.stack?.toLowerCase()}
                  onChange={(e) => handleInputOnChange({ name: 'stack', value: e.target.value })}
                />
              </div>
              <div>
                <div className={labelClass}>Device Name</div>
                <Input
                  name="device name"
                  value={configState.tun?.device}
                  onChange={handleInputOnBlur}
                />
              </div>
              <div>
                <div className={labelClass}>Interface Name</div>
                <Input
                  name="interface name"
                  value={configState['interface-name'] || ''}
                  onChange={handleInputOnBlur}
                />
              </div>
            </div>
          </div>
        )}

        <div className={cardClass}>
          <div className={sectionTitleClass}>
            <Wrench size={20} />
            {t('management')}
          </div>
          <div className={sectionClass}>
            {isMihomo && (
              <div>
                <div className={labelClass}>{coreMeta.name}</div>
                {version.version ? (
                  <VersionLine version={version.version} link={coreMeta.link} />
                ) : null}
                {coreUpdate ? (
                  <a
                    className="mb-2.5 inline-flex items-center gap-2 text-[0.9rem] text-foreground-strong no-underline hover:underline"
                    href={coreUpdate.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <span className="block size-2 shrink-0 rounded-full bg-destructive" />
                    {t('new_version_available', { version: coreUpdate.version })}
                  </a>
                ) : null}
                <div className="flex flex-wrap gap-2.5">
                  <Button
                    className={coreUpdate?.channel === 'release' ? withUpdateDotClass : undefined}
                    start={<CloudDownload size={16} />}
                    label={t('upgrade_core_release')}
                    isLoading={upgradingChannel === 'release'}
                    disabled={pendingAction !== null}
                    onClick={() => runAction('upgrade_core', 'release')}
                  />
                  <Button
                    className={coreUpdate?.channel === 'alpha' ? withUpdateDotClass : undefined}
                    start={<CloudDownload size={16} />}
                    label={t('upgrade_core_alpha')}
                    isLoading={upgradingChannel === 'alpha'}
                    disabled={pendingAction !== null}
                    onClick={() => runAction('upgrade_core', 'alpha')}
                  />
                </div>
              </div>
            )}
            {isMihomo && (
              <div>
                <div className={labelClass}>Yacd</div>
                <VersionLine version={__VERSION__} link={YACD_REPO_URL} />
                <Button
                  start={<CloudDownload size={16} />}
                  label={t('upgrade_ui')}
                  isLoading={pendingAction === 'upgrade_ui'}
                  disabled={pendingAction !== null}
                  onClick={() => runAction('upgrade_ui')}
                />
              </div>
            )}
            <div>
              <div className={labelClass}>{t('label_reload')}</div>
              <Button
                start={<RotateCw size={16} />}
                label={t('reload_config_file')}
                isLoading={pendingAction === 'reload_config'}
                disabled={pendingAction !== null}
                onClick={() => runAction('reload_config')}
              />
            </div>
            {isMihomo && (
              <div>
                <div className={labelClass}>{t('label_geo_databases')}</div>
                <Button
                  start={<CloudDownload size={16} />}
                  label={t('upgrade_geo')}
                  isLoading={pendingAction === 'upgrade_geo'}
                  disabled={pendingAction !== null}
                  onClick={() => runAction('upgrade_geo')}
                />
              </div>
            )}
            <div>
              <div className={labelClass}>{t('label_fake_ip')}</div>
              <Button
                start={<Trash2 size={16} />}
                label={t('flush_fake_ip_pool')}
                isLoading={pendingAction === 'flush_fake_ip_pool'}
                disabled={pendingAction !== null}
                onClick={() => runAction('flush_fake_ip_pool')}
              />
            </div>
            {isMihomo && (
              <div>
                <div className={labelClass}>{t('label_restart')}</div>
                <Button
                  start={<RotateCw size={16} />}
                  label={t('restart_core')}
                  isLoading={pendingAction === 'restart_core'}
                  disabled={pendingAction !== null}
                  onClick={() => runAction('restart_core')}
                />
              </div>
            )}
          </div>
        </div>

        <div className={cardClass}>
          <div className={sectionTitleClass}>
            <Monitor size={20} />
            {t('dashboard')}
          </div>
          <div className={sectionClass}>
            <div>
              <div className={labelClass}>{t('lang')}</div>
              <div>
                <Select
                  options={LANGUAGE_OPTIONS}
                  selected={i18n.language}
                  onChange={(e) => i18n.changeLanguage(e.target.value)}
                />
              </div>
            </div>

            <div>
              <div className={labelClass}>{t('chart_style')}</div>
              <Selection2
                OptionComponent={TrafficChartSample}
                optionPropsList={CONFIG_CHART_STYLE_PROPS}
                selectedIndex={selectedChartStyleIndex}
                onChange={selectChartStyleIndex}
              />
            </div>

            <FontSettings />

            {isMihomo ? null : (
              <div>
                <div className={labelClass}>Yacd</div>
                <VersionLine version={__VERSION__} link={YACD_REPO_URL} />
              </div>
            )}

            <div>
              <div className={labelClass}>
                {t('current_backend')}
                <p>{`${coreMeta.name} ${apiConfig ? formatBackendTooltip(apiConfig) : ''}`}</p>
              </div>
              {!isMihomo && version.version ? (
                <VersionLine version={version.version} link={coreMeta.link} />
              ) : null}
              <Button
                start={<LogOut size={16} />}
                label={t('switch_backend')}
                onClick={openAPIConfigModal}
              />
            </div>

            <div className="col-span-full min-w-0">
              <TabTitleSettings
                config={tabTitle}
                onChange={(next) => updateAppConfig('tabTitle', next)}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function VersionLine({ version, link }: { version: string; link: string }) {
  return (
    <div className="flex min-h-10 items-center gap-2.5">
      <span className="font-mono">{version}</span>
      <a
        className="inline-flex text-muted-foreground hover:text-foreground-strong"
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="GitHub"
      >
        <SvgGithub size={18} />
      </a>
    </div>
  );
}
