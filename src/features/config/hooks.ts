import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import * as configsAPI from '~/api/configs';
import type { UpgradeChannel } from '~/api/configs';
import * as logsApi from '~/api/logs';
import * as memoryAPI from '~/api/memory';
import { readErrorMessage } from '~/api/request-helper';
import * as trafficAPI from '~/api/traffic';
import type { ClashGeneralConfig, ClashTunConfig, TunPartial } from '~/api/types';
import { requestVersion, toVersionData, type VersionData } from '~/api/version';
import { updateAppConfig } from '~/store/app';
import { openAPIConfigModal } from '~/store/modals';
import { toast } from '~/store/toast';
import { versionQueryKey, versionQueryOptions } from '~/store/version';
import { unregisterAndReload } from '~/swRegistration';
import { ClashAPIConfig } from '~/types';

import { useCoreUpdate } from './useCoreUpdate';

const { useCallback, useEffect, useRef, useState } = React;

const CONFIGS_QUERY_KEY = '/configs';
const STARTUP_TIMEOUT_MS = 2000;

export function configsQueryKey(apiConfig: ClashAPIConfig) {
  return [CONFIGS_QUERY_KEY, apiConfig] as const;
}

/**
 * Fetch backend general configs via GET /configs.
 * Enforces a 2s startup timeout before the first successful fetch, opens the backend modal on
 * failure, and pre-connects traffic/memory streams once reachability is confirmed.
 */
export function useConfigsQuery(apiConfig: ClashAPIConfig) {
  const queryClient = useQueryClient();
  const queryKey = configsQueryKey(apiConfig);

  return useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const haveFetched = queryClient.getQueryData<ClashGeneralConfig>(queryKey) !== undefined;
      const controller = new AbortController();
      const onOuterAbort = () => controller.abort();
      signal.addEventListener('abort', onOuterAbort);
      const timeoutId = haveFetched
        ? null
        : setTimeout(() => controller.abort(), STARTUP_TIMEOUT_MS);

      let res: Response;
      try {
        res = await configsAPI.fetchConfigs(apiConfig, controller.signal);
      } catch (err) {
        if (!signal.aborted) openAPIConfigModal();
        throw err;
      } finally {
        signal.removeEventListener('abort', onOuterAbort);
        if (timeoutId !== null) clearTimeout(timeoutId);
      }

      if (!res.ok) {
        console.log('Error fetch configs', res.statusText);
        openAPIConfigModal();
        throw new Error(await readErrorMessage(res, 'Error fetch configs'));
      }

      const payload: ClashGeneralConfig = await res.json();

      // Pre-connect overview streams once backend reachability is confirmed so /home renders with
      // buffered samples immediately; both calls are idempotent and also reconnect after core restarts.
      trafficAPI.fetchData(apiConfig);
      memoryAPI.fetchData(apiConfig);

      return payload;
    },
    retry: false,
    refetchOnWindowFocus: false,
  });
}

function mergePartialConfig(
  prev: ClashGeneralConfig,
  partial: TunPartial<ClashGeneralConfig>,
): ClashGeneralConfig {
  return {
    ...prev,
    ...partial,
    tun: partial.tun ? ({ ...prev.tun, ...partial.tun } as ClashTunConfig) : prev.tun,
  };
}

export function useUpdateConfigsMutation(apiConfig: ClashAPIConfig) {
  const queryClient = useQueryClient();
  const queryKey = configsQueryKey(apiConfig);

  return useMutation({
    mutationFn: async (partialConfig: TunPartial<ClashGeneralConfig>) => {
      const res = await configsAPI.updateConfigs(apiConfig, partialConfig);
      if (!res.ok) throw new Error(await readErrorMessage(res, 'Error update configs'));
    },
    onMutate: async (partialConfig) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<ClashGeneralConfig>(queryKey);
      if (previous) {
        queryClient.setQueryData<ClashGeneralConfig>(
          queryKey,
          mergePartialConfig(previous, partialConfig),
        );
      }
      return { previous };
    },
    onError: (err, _partial, context) => {
      if (context?.previous) {
        queryClient.setQueryData<ClashGeneralConfig>(queryKey, context.previous);
      }
      console.error('Error update configs', err);
      toast('error', err.message);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

// 面板更新成功后到自动刷新之间的间隔，够看清通知即可
const UI_RELOAD_DELAY_MS = 1500;

// 值同时是 i18n key 的前缀：`${action}_success` / `${action}_failed`
export type ConfigAction =
  | 'reload_config'
  | 'restart_core'
  | 'upgrade_core'
  | 'upgrade_geo'
  | 'upgrade_ui'
  | 'flush_fake_ip_pool';

type ConfigActionVars = { action: ConfigAction; channel?: UpgradeChannel };

const CONFIG_ACTIONS: Record<
  ConfigAction,
  {
    send: (apiConfig: ClashAPIConfig, channel?: UpgradeChannel) => Promise<Response>;
    logLabel: string;
    // 动作成功后配置可能变了，要回头拉一次 configs
    refetchConfigs: boolean;
  }
> = {
  reload_config: {
    send: configsAPI.reloadConfigFile,
    logLabel: 'Error reload config file',
    refetchConfigs: true,
  },
  // mihomo 先回 200 再重启进程，紧接着拉配置大概率撞上重启窗口，失败会弹出后端配置框
  restart_core: {
    send: configsAPI.restartCore,
    logLabel: 'Error restart core',
    refetchConfigs: false,
  },
  // 内核更新成功后会自行重启，理由同上
  upgrade_core: {
    send: configsAPI.upgradeCore,
    logLabel: 'Error upgrade core',
    refetchConfigs: false,
  },
  upgrade_geo: {
    send: configsAPI.upgradeGeo,
    logLabel: 'Error upgrade geo',
    refetchConfigs: true,
  },
  // 只是把面板静态文件换掉，内核配置没变
  upgrade_ui: {
    send: configsAPI.upgradeUI,
    logLabel: 'Error upgrade ui',
    refetchConfigs: false,
  },
  flush_fake_ip_pool: {
    send: configsAPI.flushFakeIPPool,
    logLabel: 'Error flush FakeIP pool',
    refetchConfigs: true,
  },
};

function useConfigVersionQuery(apiConfig: ClashAPIConfig) {
  return useSuspenseQuery(versionQueryOptions(apiConfig));
}

const CORE_RESTART_POLL_INTERVAL_MS = 1000;
const CORE_RESTART_POLL_ATTEMPTS = 30;

// 内核更新后回 200 再重启，重启前旧进程还会应答 /version，所以要等到版本号变了才算数。
// 不能直接 invalidate：fetchVersion 在重启窗口内会吞掉错误，缓存里的版本号会被冲成空
async function waitForUpgradedVersion(apiConfig: ClashAPIConfig, previous: string | undefined) {
  for (let i = 0; i < CORE_RESTART_POLL_ATTEMPTS; i++) {
    await new Promise((resolve) => setTimeout(resolve, CORE_RESTART_POLL_INTERVAL_MS));
    try {
      const res = await requestVersion(apiConfig);
      if (!res.ok) continue;
      const data = toVersionData(await res.json());
      if (data.version !== previous) return data;
    } catch {
      // 内核还在重启
    }
  }
  return null;
}

export function useConfigState(configs: ClashGeneralConfig) {
  const [configState, setConfigStateInternal] = useState(configs);
  const refConfigs = useRef(configs);

  useEffect(() => {
    if (refConfigs.current !== configs) {
      setConfigStateInternal(configs);
    }
    refConfigs.current = configs;
  }, [configs]);

  const setConfigState = useCallback((name: string, value: any) => {
    setConfigStateInternal((prev) => ({ ...prev, [name]: value }));
  }, []);

  const setTunConfigState = useCallback((name: string, value: any) => {
    setConfigStateInternal((prev) => ({
      ...prev,
      tun: { ...prev.tun, [name]: value } as ClashTunConfig,
    }));
  }, []);

  return {
    configState,
    setConfigState,
    setTunConfigState,
  };
}

export function useConfigPage({
  apiConfig,
  configs,
}: {
  apiConfig: ClashAPIConfig;
  configs: ClashGeneralConfig;
}) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { mutate: updateConfigs } = useUpdateConfigsMutation(apiConfig);

  const { configState, setConfigState, setTunConfigState } = useConfigState(configs);
  const versionQuery = useConfigVersionQuery(apiConfig);
  const coreUpdate = useCoreUpdate(apiConfig);

  const handleInputOnChange = useCallback(
    ({ name, value }: { name: string; value: any }) => {
      switch (name) {
        case 'mode':
        case 'log-level':
        case 'allow-lan':
        case 'sniffing':
          setConfigState(name, value);
          updateConfigs({ [name]: value });
          if (name === 'log-level') {
            logsApi.reconnect({ ...apiConfig, logLevel: value });
          }
          break;
        case 'mitm-port':
        case 'redir-port':
        case 'socks-port':
        case 'mixed-port':
        case 'port':
          if (value !== '') {
            if (!/^\d+$/.test(value)) return;
            const num = parseInt(value, 10);
            if (num < 0 || num > 65535) return;
          }
          setConfigState(name, value);
          break;
        case 'enable':
        case 'stack':
          setTunConfigState(name, value);
          updateConfigs({ tun: { [name]: value } });
          break;
        default:
          return;
      }
    },
    [apiConfig, setConfigState, setTunConfigState, updateConfigs],
  );

  const handleInputOnBlur = useCallback(
    (
      e:
        | React.FocusEvent<HTMLSelectElement | HTMLInputElement>
        | React.ChangeEvent<HTMLSelectElement | HTMLInputElement>,
    ) => {
      const { name, value } = e.target;

      switch (name) {
        case 'port':
        case 'socks-port':
        case 'mixed-port':
        case 'redir-port':
        case 'mitm-port': {
          const num = parseInt(value, 10);
          if (Number.isNaN(num) || num < 0 || num > 65535) return;
          if (configs[name] === num) return;
          updateConfigs({ [name]: num });
          break;
        }
        case 'latencyTestUrl':
          updateAppConfig('latencyTestUrl', value);
          break;
        case 'device name':
        case 'interface name':
          break;
        default:
          throw new Error(`unknown input name ${name}`);
      }
    },
    [configs, updateConfigs],
  );

  // 所有动作共用一个 mutation，同一时刻只跑一个：重载、重启、升级会互相打断。
  // 不能拿 isPending 拦：它经 notifyManager 异步才更新，紧跟着的第二次点击会漏过去
  const inFlightRef = useRef(false);

  const { mutate, isPending, variables } = useMutation({
    mutationFn: async ({ action, channel }: ConfigActionVars) => {
      const { send, logLabel } = CONFIG_ACTIONS[action];
      const res = await send(apiConfig, channel);
      if (!res.ok) throw new Error(await readErrorMessage(res, logLabel));
    },
    onSuccess: (_data, { action }) => {
      toast('success', t(`${action}_success`));
      if (CONFIG_ACTIONS[action].refetchConfigs) {
        void queryClient.invalidateQueries({ queryKey: configsQueryKey(apiConfig) });
      }
      // 留一点时间让通知露个面，再带着清缓存整页刷新
      if (action === 'upgrade_ui') setTimeout(unregisterAndReload, UI_RELOAD_DELAY_MS);
      if (action === 'upgrade_core') {
        const key = versionQueryKey(apiConfig);
        const previous = queryClient.getQueryData<VersionData>(key)?.version;
        void waitForUpgradedVersion(apiConfig, previous).then((data) => {
          if (!data) return;
          queryClient.setQueryData(key, data);
          void queryClient.invalidateQueries({ queryKey: ['mihomo-latest'] });
        });
      }
    },
    onError: (err, { action }) => {
      console.error(CONFIG_ACTIONS[action].logLabel, err);
      toast('error', t(`${action}_failed`, { message: err.message }));
    },
    onSettled: () => {
      inFlightRef.current = false;
    },
  });

  const runAction = useCallback(
    (action: ConfigAction, channel?: UpgradeChannel) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      mutate({ action, channel });
    },
    [mutate],
  );

  const pending = isPending ? variables : undefined;
  const pendingAction = pending?.action ?? null;
  const upgradingChannel = pendingAction === 'upgrade_core' ? (pending?.channel ?? null) : null;

  return {
    configState,
    openAPIConfigModal,
    handleInputOnChange,
    handleInputOnBlur,
    runAction,
    pendingAction,
    upgradingChannel,
    versionQuery,
    coreUpdate,
  };
}
