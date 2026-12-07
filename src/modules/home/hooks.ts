import { useQuery } from '@tanstack/react-query';
import * as React from 'react';

import * as connAPI from '~/api/connections';
import type { ConnectionsData } from '~/api/connections';
import { fetchData as fetchMemory, type MemorySample } from '~/api/memory';
import { fetchRules } from '~/api/rules';
import { fetchData as fetchTraffic, type TrafficSample } from '~/api/traffic';
import { ClashAPIConfig } from '~/types';

import { latestMemoryOf, peakMemoryOf } from './utils';

const { useCallback, useEffect, useState } = React;

/** 默认可视窗口长度（秒），后端每秒推送一帧 */
export const CHART_WINDOW = 60;

export type ChartTheme = {
  isDark: boolean;
  cardBgColor: string;
  textColor: string;
  gridColor: string;
  crosshairColor: string;
  labelBgColor: string;
  labelTextColor: string;
  fontFamily: string;
};

function readChartTheme(): ChartTheme {
  const root = document.documentElement;
  const attr = root.getAttribute('data-theme');
  const isDark =
    attr === 'dark' ||
    (attr !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const rootStyle = getComputedStyle(root);
  const bodyStyle = getComputedStyle(document.body);

  return {
    isDark,
    cardBgColor:
      rootStyle.getPropertyValue('--color-bg-card').trim() || (isDark ? '#1e1e1e' : '#ffffff'),
    textColor:
      rootStyle.getPropertyValue('--color-text-secondary').trim() ||
      (isDark ? '#9ca3af' : '#64748b'),
    gridColor: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(100, 116, 139, 0.16)',
    crosshairColor: isDark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(100, 116, 139, 0.48)',
    labelBgColor: isDark ? '#374151' : '#334155',
    labelTextColor: '#f8fafc',
    fontFamily: bodyStyle.fontFamily || 'system-ui, sans-serif',
  };
}

/** Subscribes to active theme and custom font changes for canvas-based charts. */
export function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState<ChartTheme>(readChartTheme);

  useEffect(() => {
    const sync = () => setTheme(readChartTheme());
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style'],
    });

    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', sync);
    sync();

    return () => {
      observer.disconnect();
      media.removeEventListener('change', sync);
    };
  }, []);

  return theme;
}

type ConnectionSummary = {
  /** 首条消息到达前为 true，其余字段此时都是 0 */
  isLoading: boolean;
  /** 自内核启动累计上传，单位 byte */
  upTotal: number;
  /** 自内核启动累计下载，单位 byte */
  dlTotal: number;
  connNumber: number;
  tcpNumber: number;
  udpNumber: number;
};

const initialSummary: ConnectionSummary = {
  isLoading: true,
  upTotal: 0,
  dlTotal: 0,
  connNumber: 0,
  tcpNumber: 0,
  udpNumber: 0,
};

export function useConnectionSummary(apiConfig: ClashAPIConfig): ConnectionSummary {
  const [state, setState] = useState(initialSummary);

  const read = useCallback(({ downloadTotal, uploadTotal, connections }: ConnectionsData) => {
    let tcpNumber = 0;
    let udpNumber = 0;
    for (const conn of connections || []) {
      if (conn.metadata?.network === 'udp') {
        udpNumber += 1;
      } else {
        tcpNumber += 1;
      }
    }
    setState({
      isLoading: false,
      upTotal: uploadTotal || 0,
      dlTotal: downloadTotal || 0,
      connNumber: connections ? connections.length : 0,
      tcpNumber,
      udpNumber,
    });
  }, []);

  useEffect(() => {
    return connAPI.fetchData(apiConfig, read, () => {
      /* noop */
    });
  }, [apiConfig, read]);

  return state;
}

/** 规则条数，和规则页共用同一份缓存。请求完成前返回 undefined */
export function useRulesCount(apiConfig: ClashAPIConfig): number | undefined {
  const { data } = useQuery({
    queryKey: ['/rules', apiConfig],
    queryFn: () => fetchRules('/rules', apiConfig),
  });
  return data?.length;
}

/** 流量流式数据源：卡片读 latest 更新数字，图表直接订阅 stream 做增量推送 */
export function useTrafficStream(apiConfig: ClashAPIConfig) {
  const stream = fetchTraffic(apiConfig);
  const [latest, setLatest] = useState<TrafficSample | null>(
    () => stream.samples[stream.samples.length - 1] ?? null,
  );

  useEffect(() => {
    setLatest(stream.samples[stream.samples.length - 1] ?? null);
    return stream.subscribe((sample) => {
      setLatest(sample);
    });
  }, [stream]);

  return {
    stream,
    latest,
    isLoading: latest === null,
  };
}

type MemorySummary = {
  latest: number;
  peak: number;
  hasData: boolean;
};

function readMemorySummary(samples: readonly MemorySample[]): MemorySummary {
  const latest = latestMemoryOf(samples);
  return {
    latest,
    peak: peakMemoryOf(samples, CHART_WINDOW),
    hasData: latest > 0,
  };
}

/** 内存流式数据源：卡片读 latest/peak 更新指标，图表直接订阅 stream 做增量推送 */
export function useMemoryStream(apiConfig: ClashAPIConfig) {
  const stream = fetchMemory(apiConfig);
  const [summary, setSummary] = useState<MemorySummary>(() => readMemorySummary(stream.samples));

  useEffect(() => {
    setSummary(readMemorySummary(stream.samples));
    return stream.subscribe(() => {
      setSummary(readMemorySummary(stream.samples));
    });
  }, [stream]);

  return {
    stream,
    latest: summary.latest,
    peak: summary.peak,
    isLoading: !summary.hasData,
  };
}
