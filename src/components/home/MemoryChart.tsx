import {
  ColorType,
  createChart,
  CrosshairMode,
  type IChartApi,
  type IPriceLine,
  LineStyle,
  type MouseEventParams,
  PriceScaleMode,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import * as React from 'react';

import type { MemoryStream } from '~/api/memory';
import { chartStyles } from '~/misc/chart';
import prettyBytes from '~/misc/pretty-bytes';
import { addCurvedAreaSeries, type CurvedAreaSeriesApi } from '~/modules/home/curved-area-series';
import { CHART_WINDOW, useChartTheme } from '~/modules/home/hooks';
import { createSmoothScroller, SMOOTH_OVERSCAN } from '~/modules/home/smooth-scroll';
import { buildPaddedSeries, withAlpha } from '~/modules/home/utils';

const { useEffect, useRef } = React;

export type MemoryHoverSample = {
  time: number;
  inuse: number;
};

type Props = {
  stream: MemoryStream;
  peak: number;
  styleIndex: number;
  onHover: (sample: MemoryHoverSample | null) => void;
};

/** 内存读数平稳，量程上下至少留 2% 余量，避免细微波动被放大成锯齿 */
const PAD_RATIO = 0.02;
const COMPACT_MARGIN = 60;

const autoscaleInfoProvider = (
  original: () => { priceRange: { minValue: number; maxValue: number } | null } | null,
) => {
  const res = original();
  if (!res?.priceRange) return res;
  const { minValue, maxValue } = res.priceRange;
  if (maxValue <= 0) return { priceRange: { minValue: 0, maxValue: 1 } };
  const pad = Math.max((maxValue - minValue) * 0.25, maxValue * PAD_RATIO);
  return {
    priceRange: {
      minValue: Math.max(0, minValue - pad),
      maxValue: maxValue + pad,
    },
  };
};

const memoryPriceFormat = {
  type: 'custom' as const,
  minMove: 1,
  formatter: (v: number) => prettyBytes(Math.max(0, Math.round(v))),
};

export default function MemoryChart({ stream, peak, styleIndex, onHover }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<CurvedAreaSeriesApi | null>(null);
  const peakLineRef = useRef<IPriceLine | null>(null);

  const theme = useChartTheme();
  const style = chartStyles[styleIndex] || chartStyles[0];

  const themeRef = useRef(theme);
  themeRef.current = theme;
  const styleRef = useRef(style);
  styleRef.current = style;
  const peakRef = useRef(peak);
  peakRef.current = peak;
  const onHoverRef = useRef(onHover);
  onHoverRef.current = onHover;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialTheme = themeRef.current;
    const initialStyle = styleRef.current;

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: initialTheme.textColor,
        fontFamily: initialTheme.fontFamily,
        fontSize: 11,
        attributionLogo: false,
      },
      grid: {
        vertLines: { visible: false },
        horzLines: { visible: false },
      },
      rightPriceScale: {
        visible: false,
        mode: PriceScaleMode.Normal,
        borderVisible: false,
        scaleMargins: { top: 0.14, bottom: 0.06 },
      },
      leftPriceScale: { visible: false },
      timeScale: {
        visible: false,
        borderVisible: false,
        shiftVisibleRangeOnNewBar: false,
        fixLeftEdge: true,
        fixRightEdge: true,
        lockVisibleTimeRangeOnResize: true,
        rightOffset: 0,
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          visible: true,
          color: initialTheme.crosshairColor,
          width: 1,
          style: LineStyle.Dashed,
          labelVisible: false,
        },
        horzLine: { visible: false, labelVisible: false },
      },
      handleScroll: false,
      handleScale: false,
    });

    const series = addCurvedAreaSeries(chart, {
      lineColor: initialStyle.inuse.borderColor,
      topColor: withAlpha(initialStyle.inuse.borderColor, 0.3),
      bottomColor: withAlpha(initialStyle.inuse.borderColor, 0.02),
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 3.5,
      crosshairMarkerBorderWidth: 2,
      crosshairMarkerBorderColor: initialTheme.cardBgColor,
      priceFormat: memoryPriceFormat,
      autoscaleInfoProvider,
    });

    const scroller = createSmoothScroller(chart, container, {
      windowBars: CHART_WINDOW,
      fallbackWidth: () => container.clientWidth,
      interactive: false,
    });

    chartRef.current = chart;
    seriesRef.current = series;

    if (peakRef.current > 0) {
      peakLineRef.current = series.createPriceLine({
        price: peakRef.current,
        color: withAlpha(initialStyle.inuse.borderColor, 0.42),
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
      });
    }

    let lastPlottedTime = 0;
    let plottedCount = 0;

    const loadRecentSamples = () => {
      const targetLen = CHART_WINDOW + SMOOTH_OVERSCAN;
      const recent = stream.samples.slice(-targetLen);
      // 内核推送的首帧是 0，当作空白占位处理
      const data = buildPaddedSeries(recent, targetLen, (s) => (s.inuse > 0 ? s.inuse : null));
      series.setData(data);
      plottedCount = data.length;
      lastPlottedTime = recent.length > 0 ? recent[recent.length - 1].time : 0;

      if (plottedCount > 0) {
        scroller.sync(plottedCount - 1);
      }
    };

    loadRecentSamples();

    let lastHoverTime: number | null = null;
    const handleCrosshair = (param: MouseEventParams<Time>) => {
      if (
        !param.point ||
        param.point.x < 0 ||
        param.point.y < 0 ||
        typeof param.time !== 'number'
      ) {
        if (lastHoverTime !== null) {
          lastHoverTime = null;
          onHoverRef.current(null);
        }
        return;
      }

      const item = param.seriesData.get(series);
      if (!item || !('value' in item) || typeof item.value !== 'number') {
        if (lastHoverTime !== null) {
          lastHoverTime = null;
          onHoverRef.current(null);
        }
        return;
      }

      if (lastHoverTime !== param.time) {
        lastHoverTime = param.time;
        onHoverRef.current({ time: param.time, inuse: item.value });
      }
    };
    chart.subscribeCrosshairMove(handleCrosshair);

    const unsubscribe = stream.subscribe((sample) => {
      if (sample.time <= lastPlottedTime) return;
      if (lastPlottedTime === 0) {
        loadRecentSamples();
        return;
      }

      const t = sample.time as UTCTimestamp;
      series.update(sample.inuse > 0 ? { time: t, value: sample.inuse } : { time: t });
      lastPlottedTime = sample.time;
      plottedCount += 1;
      scroller.onBarAppended(plottedCount - 1);

      if (plottedCount > CHART_WINDOW + COMPACT_MARGIN) {
        loadRecentSamples();
      }
    });

    return () => {
      unsubscribe();
      scroller.destroy();
      chart.unsubscribeCrosshairMove(handleCrosshair);
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
      peakLineRef.current = null;
      onHoverRef.current(null);
    };
  }, [stream]);

  useEffect(() => {
    chartRef.current?.applyOptions({
      layout: {
        textColor: theme.textColor,
        fontFamily: theme.fontFamily,
      },
      crosshair: {
        vertLine: { color: theme.crosshairColor },
      },
    });
    seriesRef.current?.applyOptions({
      crosshairMarkerBorderColor: theme.cardBgColor,
    });
  }, [theme]);

  useEffect(() => {
    const color = style.inuse.borderColor;
    seriesRef.current?.applyOptions({
      lineColor: color,
      topColor: withAlpha(color, 0.3),
      bottomColor: withAlpha(color, 0.02),
    });
    peakLineRef.current?.applyOptions({
      color: withAlpha(color, 0.42),
    });
  }, [style]);

  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;
    if (peak <= 0) {
      if (peakLineRef.current) {
        series.removePriceLine(peakLineRef.current);
        peakLineRef.current = null;
      }
      return;
    }
    if (peakLineRef.current) {
      peakLineRef.current.applyOptions({ price: peak });
    } else {
      peakLineRef.current = series.createPriceLine({
        price: peak,
        color: withAlpha(styleRef.current.inuse.borderColor, 0.42),
        lineWidth: 1,
        lineStyle: LineStyle.Dashed,
        axisLabelVisible: false,
      });
    }
  }, [peak]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
