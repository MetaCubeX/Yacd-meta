import type { TFunction } from 'i18next';

import { PORT_FIELDS, type PortFieldKey } from './utils';

export type SectionId = 'proxy' | 'tun' | 'maintenance' | 'appearance' | 'tab-title' | 'about';

export type ConfigSearchMatches = {
  proxy: {
    mode: boolean;
    logLevel: boolean;
    allowLan: boolean;
    sniffing: boolean;
    portKeys: Set<PortFieldKey>;
    visible: boolean;
  };
  tun: {
    enable: boolean;
    stack: boolean;
    device: boolean;
    interfaceName: boolean;
    visible: boolean;
  };
  maintenance: {
    reload: boolean;
    fakeIp: boolean;
    upgradeGeo: boolean;
    restart: boolean;
    upgradeCore: boolean;
    upgradeUi: boolean;
    visible: boolean;
  };
  appearance: {
    theme: boolean;
    lang: boolean;
    chartStyle: boolean;
    panelFont: boolean;
    emojiFont: boolean;
    visible: boolean;
  };
  tabTitle: {
    visible: boolean;
  };
  about: {
    backend: boolean;
    coreVersion: boolean;
    uiVersion: boolean;
    visible: boolean;
  };
  hasAnyMatch: boolean;
};

type SearchContext = {
  t: TFunction;
  isMihomo: boolean;
  availablePortKeys: PortFieldKey[];
  coreName: string;
  hasCoreVersion: boolean;
  backendEndpoint: string;
  backendAlias?: string;
};

function tokenize(query: string): string[] {
  const normalized = query.trim().toLowerCase();
  return normalized ? normalized.split(/\s+/) : [];
}

function hit(tokens: string[], terms: Array<string | undefined | null>): boolean {
  if (tokens.length === 0) return true;
  const haystack = terms.filter(Boolean).join(' ').toLowerCase();
  return tokens.every((token) => haystack.includes(token));
}

export function getConfigSearchMatches(query: string, ctx: SearchContext): ConfigSearchMatches {
  const {
    t,
    isMihomo,
    availablePortKeys,
    coreName,
    hasCoreVersion,
    backendEndpoint,
    backendAlias,
  } = ctx;
  const tokens = tokenize(query);

  // 1. Proxy & Network
  const proxyGroupAll = hit(tokens, [
    t('config_nav_proxy'),
    t('config_nav_proxy_desc'),
    'proxy network',
  ]);
  const proxyRuntimeAll = proxyGroupAll || hit(tokens, [t('config_sub_runtime'), 'runtime']);
  const proxyPortsAll =
    proxyGroupAll ||
    hit(tokens, [t('config_sub_ports'), t('config_sub_ports_desc'), 'port ports inbound']);

  const proxyMode =
    proxyRuntimeAll || hit(tokens, [t('config_mode'), 'mode direct rule global script']);
  const proxyLogLevel =
    proxyRuntimeAll ||
    hit(tokens, [t('config_log_level'), 'log level debug info warning error silent']);
  const proxyAllowLan =
    isMihomo && (proxyRuntimeAll || hit(tokens, [t('allow_lan'), 'allow lan local network']));
  const proxySniffing =
    isMihomo && (proxyRuntimeAll || hit(tokens, [t('tls_sniffing'), 'sni tls sniffing sniffer']));

  const matchedPortKeys = new Set<PortFieldKey>();
  if (isMihomo) {
    for (const field of PORT_FIELDS) {
      if (!availablePortKeys.includes(field.key)) continue;
      if (proxyPortsAll || hit(tokens, [field.key, field.label, 'port'])) {
        matchedPortKeys.add(field.key);
      }
    }
  }
  const proxyVisible =
    proxyMode || proxyLogLevel || proxyAllowLan || proxySniffing || matchedPortKeys.size > 0;

  // 2. TUN (mihomo only)
  const tunAll = isMihomo && hit(tokens, [t('config_nav_tun'), t('config_nav_tun_desc'), 'tun']);
  const tunEnable = isMihomo && (tunAll || hit(tokens, [t('enable_tun_device'), 'tun enable']));
  const tunStack =
    isMihomo &&
    (tunAll || hit(tokens, [t('config_tun_stack'), 'tun ip stack system gvisor mips mixed']));
  const tunDevice =
    isMihomo &&
    (tunAll ||
      hit(tokens, [t('config_sub_tun_device'), t('config_tun_device'), 'tun device name']));
  const tunInterface =
    isMihomo &&
    (tunAll ||
      hit(tokens, [
        t('config_sub_tun_device'),
        t('config_interface_name'),
        'interface name outbound',
      ]));
  const tunVisible = isMihomo && (tunEnable || tunStack || tunDevice || tunInterface);

  // 3. Maintenance
  const maintAll = hit(tokens, [
    t('config_nav_maintenance'),
    t('config_nav_maintenance_desc'),
    'maintenance management',
  ]);
  const maintActionsAll = maintAll || hit(tokens, [t('config_sub_actions'), 'operations actions']);
  const maintUpdatesAll =
    isMihomo && (maintAll || hit(tokens, [t('config_sub_updates'), 'update upgrade version']));

  const maintReload =
    maintActionsAll ||
    hit(tokens, [
      t('reload_config_file'),
      t('label_reload'),
      t('config_reload_desc'),
      'reload config',
    ]);
  const maintFakeIp =
    maintActionsAll ||
    hit(tokens, [
      t('flush_fake_ip_pool'),
      t('label_fake_ip'),
      t('config_fake_ip_desc'),
      'fakeip fake-ip flush clear dns',
    ]);
  const maintGeo =
    isMihomo &&
    (maintActionsAll ||
      hit(tokens, [
        t('upgrade_geo'),
        t('label_geo_databases'),
        t('config_geo_desc'),
        'geo geoip geosite database',
      ]));
  const maintRestart =
    isMihomo &&
    (maintActionsAll ||
      hit(tokens, [
        t('restart_core'),
        t('label_restart'),
        t('config_restart_desc'),
        'restart core',
      ]));
  const maintUpgradeCore =
    isMihomo &&
    (maintUpdatesAll ||
      hit(tokens, [
        coreName,
        t('upgrade_core'),
        t('upgrade_core_release'),
        t('upgrade_core_alpha'),
        'core mihomo upgrade update release alpha stable',
      ]));
  const maintUpgradeUi =
    isMihomo &&
    (maintUpdatesAll || hit(tokens, ['yacd', t('upgrade_ui'), 'ui dashboard upgrade update']));
  const maintVisible =
    maintReload || maintFakeIp || maintGeo || maintRestart || maintUpgradeCore || maintUpgradeUi;

  // 4. Appearance
  const appAll = hit(tokens, [
    t('config_nav_appearance'),
    t('config_nav_appearance_desc'),
    'appearance dashboard display',
  ]);
  const appInterfaceAll = appAll || hit(tokens, [t('config_sub_interface'), 'interface']);
  const appFontsAll = appAll || hit(tokens, [t('config_sub_fonts'), 'font fonts typography']);

  const appTheme =
    appInterfaceAll ||
    hit(tokens, [
      t('theme'),
      t('theme_auto'),
      t('theme_light'),
      t('theme_dark'),
      'theme dark light auto system',
    ]);
  const appLang =
    appInterfaceAll || hit(tokens, [t('lang'), 'language lang i18n locale english chinese']);
  const appChart = appInterfaceAll || hit(tokens, [t('chart_style'), 'chart traffic style graph']);
  const appPanelFont =
    appFontsAll || hit(tokens, [t('panel_font'), t('font_system_default'), 'panel ui font']);
  const appEmojiFont = appFontsAll || hit(tokens, [t('emoji_font'), 'emoji twemoji font']);
  const appVisible = appTheme || appLang || appChart || appPanelFont || appEmojiFont;

  // 5. Tab Title
  const tabTitleVisible = hit(tokens, [
    t('config_nav_tab_title'),
    t('config_nav_tab_title_desc'),
    t('tab_title'),
    t('tab_title_separator'),
    t('tab_title_refresh'),
    t('title_seg_upload'),
    t('title_seg_download'),
    t('title_seg_connections'),
    t('title_seg_memory'),
    'tab title live browser preview separator refresh',
  ]);

  // 6. Version & Backend
  const aboutAll = hit(tokens, [
    t('config_nav_about'),
    t('config_nav_about_desc'),
    'version about backend',
  ]);
  const aboutBackend =
    aboutAll ||
    hit(tokens, [
      t('current_backend'),
      t('switch_backend'),
      coreName,
      backendEndpoint,
      backendAlias,
      'backend endpoint switch server api',
    ]);
  const aboutCoreVersion =
    hasCoreVersion &&
    (aboutAll || hit(tokens, [t('config_core_version'), coreName, 'core version github']));
  const aboutUiVersion =
    aboutAll ||
    hit(tokens, [
      t('config_sub_about_ui'),
      t('config_ui_version'),
      'yacd ui dashboard version github',
    ]);
  const aboutVisible = aboutBackend || aboutCoreVersion || aboutUiVersion;

  return {
    proxy: {
      mode: proxyMode,
      logLevel: proxyLogLevel,
      allowLan: proxyAllowLan,
      sniffing: proxySniffing,
      portKeys: matchedPortKeys,
      visible: proxyVisible,
    },
    tun: {
      enable: tunEnable,
      stack: tunStack,
      device: tunDevice,
      interfaceName: tunInterface,
      visible: tunVisible,
    },
    maintenance: {
      reload: maintReload,
      fakeIp: maintFakeIp,
      upgradeGeo: maintGeo,
      restart: maintRestart,
      upgradeCore: maintUpgradeCore,
      upgradeUi: maintUpgradeUi,
      visible: maintVisible,
    },
    appearance: {
      theme: appTheme,
      lang: appLang,
      chartStyle: appChart,
      panelFont: appPanelFont,
      emojiFont: appEmojiFont,
      visible: appVisible,
    },
    tabTitle: {
      visible: tabTitleVisible,
    },
    about: {
      backend: aboutBackend,
      coreVersion: aboutCoreVersion,
      uiVersion: aboutUiVersion,
      visible: aboutVisible,
    },
    hasAnyMatch:
      proxyVisible || tunVisible || maintVisible || appVisible || tabTitleVisible || aboutVisible,
  };
}
