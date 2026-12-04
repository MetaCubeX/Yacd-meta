import type { AreaData, UTCTimestamp, WhitespaceData } from 'lightweight-charts';

import type { MemorySample } from '~/api/memory';
import prettyBytes from '~/misc/pretty-bytes';

/**
 * Maps bytes/sec to a base-10 log coordinate where integer steps land on clean SI decades:
 *   0 B/s -> 0, 1 KB/s -> 1, 10 KB/s -> 2, 100 KB/s -> 3, 1 MB/s -> 4, 10 MB/s -> 5, ...
 * Values in [0, 1000] B/s map linearly into [0, 1] so zero stays anchored at the bottom.
 * Paired with PriceScaleMode.Normal + minMove: 1, this avoids Lightweight Charts' built-in
 * Logarithmic tick builder dropping intermediate ticks or crowding 8-9 uneven labels.
 */
export const TRAFFIC_MIN_MAX_LOG = 3; // 100 KB/s floor

export type SeriesPoint = AreaData<UTCTimestamp> | WhitespaceData<UTCTimestamp>;

const clockFormatter = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function formatClockTime(unixSeconds: number) {
  return clockFormatter.format(new Date(unixSeconds * 1000));
}

export function formatTrafficRate(value: number) {
  return `${prettyBytes(Math.max(0, Math.round(value || 0)))}/s`;
}

export function bytesToLogScale(bytesPerSec: number) {
  if (bytesPerSec <= 0) return 0;
  if (bytesPerSec <= 1000) return bytesPerSec / 1000;
  return 1 + Math.log10(bytesPerSec / 1000);
}

export function logScaleToBytes(logValue: number) {
  if (logValue <= 0) return 0;
  if (logValue <= 1) return Math.round(logValue * 1000);
  return Math.round(Math.pow(10, logValue + 2));
}

type ValueWithUnit = { value: string; unit: string };

/** 把 "17.6 GB" 拆成数值和单位，方便大号数字 + 小号单位的排版 */
export function splitBytes(value: number): ValueWithUnit {
  const [num, unit] = prettyBytes(Math.max(0, Math.round(value || 0))).split(' ');
  return { value: num, unit };
}

/** 同 splitBytes，但单位带 /s 后缀 */
export function splitTrafficRate(value: number): ValueWithUnit {
  const { value: num, unit } = splitBytes(value);
  return { value: num, unit: `${unit}/s` };
}

/** 数量千分位，例如 1248 -> 1,248 */
export function formatCount(value: number) {
  return (value || 0).toLocaleString();
}

/** 把配色里的 rgb()/rgba() 颜色换成指定透明度 */
export function withAlpha(color: string, alpha: number) {
  const matched = color.match(/rgba?\(([^)]+)\)/);
  if (!matched) return color;
  const [r, g, b] = matched[1].split(',').map((x) => parseFloat(x));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Adjusts an rgb()/rgba() series color's lightness so axis tick labels stay legible
 * on both dark and light card surfaces across all 4 chart color presets.
 */
export function toReadableAxisColor(color: string, isDark: boolean) {
  const matched = color.match(/rgba?\(([^)]+)\)/);
  if (!matched) return color;
  const [r0, g0, b0] = matched[1].split(',').map((x) => parseFloat(x) / 255);
  const max = Math.max(r0, g0, b0);
  const min = Math.min(r0, g0, b0);
  const delta = max - min;

  let h = 0;
  if (delta > 0) {
    if (max === r0) h = ((g0 - b0) / delta + (g0 < b0 ? 6 : 0)) * 60;
    else if (max === g0) h = ((b0 - r0) / delta + 2) * 60;
    else h = ((r0 - g0) / delta + 4) * 60;
  }
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));

  const targetL = isDark ? Math.min(0.78, Math.max(0.66, l)) : Math.min(0.42, Math.max(0.3, l));
  const targetS = Math.min(0.85, Math.max(0.45, s));

  const c = (1 - Math.abs(2 * targetL - 1)) * targetS;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = targetL - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (h < 60) [r1, g1, b1] = [c, x, 0];
  else if (h < 120) [r1, g1, b1] = [x, c, 0];
  else if (h < 180) [r1, g1, b1] = [0, c, x];
  else if (h < 240) [r1, g1, b1] = [0, x, c];
  else if (h < 300) [r1, g1, b1] = [x, 0, c];
  else [r1, g1, b1] = [c, 0, x];

  const toByte = (v: number) => Math.round((v + m) * 255);
  return `rgb(${toByte(r1)}, ${toByte(g1)}, ${toByte(b1)})`;
}

/**
 * Converts streaming samples into Lightweight Charts points, prepending whitespace timestamps
 * when fewer than windowSize samples have arrived so the initial time axis spans the full window.
 */
export function buildPaddedSeries<T extends { time: number }>(
  samples: readonly T[],
  windowSize: number,
  getValue: (sample: T) => number | null,
): SeriesPoint[] {
  if (samples.length === 0) return [];

  const points: SeriesPoint[] = [];
  const padCount = Math.max(0, windowSize - samples.length);
  const firstTime = samples[0].time;
  for (let i = padCount; i > 0; i--) {
    points.push({ time: (firstTime - i) as UTCTimestamp });
  }

  for (const sample of samples) {
    const value = getValue(sample);
    if (value === null) {
      points.push({ time: sample.time as UTCTimestamp });
    } else {
      points.push({ time: sample.time as UTCTimestamp, value });
    }
  }

  return points;
}

/** 末尾 count 个采样点里的最大有效内存值（跳过内核首帧 0） */
export function peakMemoryOf(samples: readonly MemorySample[], count: number) {
  let peak = 0;
  for (let i = Math.max(0, samples.length - count); i < samples.length; i++) {
    const v = samples[i].inuse;
    if (v > peak) peak = v;
  }
  return peak;
}

/** 末尾一个有效内存采样点（跳过内核首帧 0） */
export function latestMemoryOf(samples: readonly MemorySample[]) {
  for (let i = samples.length - 1; i >= 0; i--) {
    if (samples[i].inuse > 0) return samples[i].inuse;
  }
  return 0;
}
