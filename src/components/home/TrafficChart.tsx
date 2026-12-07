import {
  ColorType,
  createChart,
  CrosshairMode,
  type IChartApi,
  LineStyle,
  type MouseEventParams,
  PriceScaleMode,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import * as React from 'react';

import type { TrafficStream } from '~/api/traffic';
import { chartStyles } from '~/misc/chart';
import { addCurvedAreaSeries, type CurvedAreaSeriesApi } from '~/modules/home/curved-area-series';
import { CHART_WINDOW, useChartTheme } from '~/modules/home/hooks';
import {
  createSmoothScroller,
  SMOOTH_OVERSCAN,
  type SmoothScroller,
} from '~/modules/home/smooth-scroll';
import {
  buildPaddedSeries,
  bytesToLogScale,
  formatClockTime,
  formatTrafficRate,
  logScaleToBytes,
  toReadableAxisColor,
  TRAFFIC_MIN_MAX_LOG,
  withAlpha,
} from '~/modules/home/utils';

const { useEffect, useImperativeHandle, useRef } = React;

export type TrafficHoverSample = {
  time: number;
  down: number;
  up: number;
};

export type TrafficChartHandle = {
  scrollToLive: () => void;
};

type Props = {
  stream: TrafficStream;
  styleIndex: number;
  onHover: (sample: TrafficHoverSample | null) => void;
  onFollowChange: (isFollowing: boolean) => void;
  ref?: React.Ref<TrafficChartHandle>;
};

const COMPACT_MARGIN = 60;
const AXIS_MIN_WIDTH = 64;

function readNumericValue(
  seriesData: MouseEventParams<Time>['seriesData'],
  series: CurvedAreaSeriesApi,
): number | null {
  const item = seriesData.get(series);
  if (!item || !('value' in item) || typeof item.value !== 'number') return null;
  return item.value;
}

const autoscaleInfoProvider = (
  original: () => { priceRange: { minValue: number; maxValue: number } | null } | null,
) => {
  const res = original();
  const max = res?.priceRange?.maxValue ?? 0;
  return {
    priceRange: {
      minValue: 0,
      maxValue: Math.max(max, TRAFFIC_MIN_MAX_LOG),
    },
  };
};

const trafficPriceFormat = {
  type: 'custom' as const,
  minMove: 1,
  formatter: (v: number) => formatTrafficRate(logScaleToBytes(v)),
};

export default function TrafficChart({ stream, styleIndex, onHover, onFollowChange, ref }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const downSeriesRef = useRef<CurvedAreaSeriesApi | null>(null);
  const upSeriesRef = useRef<CurvedAreaSeriesApi | null>(null);
  const scrollerRef = useRef<SmoothScroller | null>(null);

  const theme = useChartTheme();
  const style = chartStyles[styleIndex] || chartStyles[0];

  const themeRef = useRef(theme);
  themeRef.current = theme;
  const styleRef = useRef(style);
  styleRef.current = style;
  const onHoverRef = useRef(onHover);
  onHoverRef.current = onHover;
  const onFollowChangeRef = useRef(onFollowChange);
  onFollowChangeRef.current = onFollowChange;

  useImperativeHandle(
    ref,
    () => ({
      scrollToLive() {
        scrollerRef.current?.resetToLive();
      },
    }),
    [],
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialTheme = themeRef.current;
    const initialStyle = styleRef.current;
    const downColor = initialStyle.down.borderColor;
    const upColor = initialStyle.up.borderColor;

    const chart = createChart(container, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: 'transparent' },
        textColor: initialTheme.textColor,
        fontFamily: initialTheme.fontFamily,
        fontSize: 11,
        attributionLogo: false,
      },
      // 双独立对数 Y 轴刻度落点不同，关闭单侧对齐的水平网格线，靠双侧带色标尺读数
      grid: {
        vertLines: { visible: false },
        horzLines: { visible: false },
      },
      leftPriceScale: {
        visible: true,
        mode: PriceScaleMode.Normal,
        borderVisible: true,
        borderColor: withAlpha(downColor, 0.3),
        ticksVisible: true,
        textColor: toReadableAxisColor(downColor, initialTheme.isDark),
        entireTextOnly: true,
        tickMarkDensity: 2.6,
        scaleMargins: { top: 0.08, bottom: 0.04 },
        minimumWidth: AXIS_MIN_WIDTH,
      },
      rightPriceScale: {
        visible: true,
        mode: PriceScaleMode.Normal,
        borderVisible: true,
        borderColor: withAlpha(upColor, 0.3),
        ticksVisible: true,
        textColor: toReadableAxisColor(upColor, initialTheme.isDark),
        entireTextOnly: true,
        tickMarkDensity: 2.6,
        scaleMargins: { top: 0.08, bottom: 0.04 },
        minimumWidth: AXIS_MIN_WIDTH,
      },
      timeScale: {
        visible: true,
        borderVisible: false,
        timeVisible: true,
        secondsVisible: true,
        allowBoldLabels: false,
        shiftVisibleRangeOnNewBar: false,
        fixLeftEdge: true,
        // Keep false so Lightweight Charts does not set needAlignCoordinate on the newest tick
        // label and pin/jitter it against the right edge; smooth-scroll clamps dragging instead.
        fixRightEdge: false,
        lockVisibleTimeRangeOnResize: true,
        rightOffset: 0,
        tickMarkFormatter: (time: Time) => (typeof time === 'number' ? formatClockTime(time) : ''),
      },
      localization: {
        timeFormatter: (time: Time) => (typeof time === 'number' ? formatClockTime(time) : ''),
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: {
          visible: true,
          color: initialTheme.crosshairColor,
          width: 1,
          style: LineStyle.Dashed,
          labelVisible: true,
          labelBackgroundColor: initialTheme.labelBgColor,
        },
        horzLine: { visible: false, labelVisible: false },
      },
      handleScroll: {
        mouseWheel: false,
        pressedMouseMove: true,
        horzTouchDrag: true,
        vertTouchDrag: false,
      },
      handleScale: {
        mouseWheel: false,
        pinch: true,
        axisPressedMouseMove: { time: true, price: false },
        axisDoubleClickReset: { time: true, price: false },
      },
    });

    const downSeries = addCurvedAreaSeries(chart, {
      priceScaleId: 'left',
      lineColor: downColor,
      topColor: withAlpha(downColor, 0.28),
      bottomColor: withAlpha(downColor, 0.02),
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 4,
      crosshairMarkerBorderWidth: 2,
      crosshairMarkerBorderColor: initialTheme.cardBgColor,
      priceFormat: trafficPriceFormat,
      autoscaleInfoProvider,
    });

    const upSeries = addCurvedAreaSeries(chart, {
      priceScaleId: 'right',
      lineColor: upColor,
      topColor: withAlpha(upColor, 0.24),
      bottomColor: withAlpha(upColor, 0.01),
      lineWidth: 2,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 4,
      crosshairMarkerBorderWidth: 2,
      crosshairMarkerBorderColor: initialTheme.cardBgColor,
      priceFormat: trafficPriceFormat,
      autoscaleInfoProvider,
    });

    const scroller = createSmoothScroller(chart, container, {
      windowBars: CHART_WINDOW,
      fallbackWidth: () => container.clientWidth - AXIS_MIN_WIDTH * 2,
      interactive: true,
      onFollowChange: (following) => onFollowChangeRef.current(following),
    });

    chartRef.current = chart;
    downSeriesRef.current = downSeries;
    upSeriesRef.current = upSeries;
    scrollerRef.current = scroller;

    let lastPlottedTime = 0;
    let plottedCount = 0;

    const loadAllSamples = () => {
      const targetLen = CHART_WINDOW + SMOOTH_OVERSCAN;
      const downData = buildPaddedSeries(stream.samples, targetLen, (s) => bytesToLogScale(s.down));
      const upData = buildPaddedSeries(stream.samples, targetLen, (s) => bytesToLogScale(s.up));
      downSeries.setData(downData);
      upSeries.setData(upData);
      plottedCount = downData.length;
      lastPlottedTime =
        stream.samples.length > 0 ? stream.samples[stream.samples.length - 1].time : 0;

      if (plottedCount > 0) {
        scroller.sync(plottedCount - 1);
      }
    };

    loadAllSamples();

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

      const downLog = readNumericValue(param.seriesData, downSeries);
      const upLog = readNumericValue(param.seriesData, upSeries);
      if (downLog === null && upLog === null) {
        if (lastHoverTime !== null) {
          lastHoverTime = null;
          onHoverRef.current(null);
        }
        return;
      }
      // downSeries/upSeries 顺序 update 期间可能出现单侧暂缺的中间回调，跳过以避免悬停读数闪回
      if (downLog === null || upLog === null) return;

      if (lastHoverTime !== param.time) {
        lastHoverTime = param.time;
        onHoverRef.current({
          time: param.time,
          down: logScaleToBytes(downLog),
          up: logScaleToBytes(upLog),
        });
      }
    };
    chart.subscribeCrosshairMove(handleCrosshair);

    const unsubscribe = stream.subscribe((sample) => {
      if (sample.time <= lastPlottedTime) return;
      if (lastPlottedTime === 0) {
        loadAllSamples();
        return;
      }

      const t = sample.time as UTCTimestamp;
      downSeries.update({ time: t, value: bytesToLogScale(sample.down) });
      upSeries.update({ time: t, value: bytesToLogScale(sample.up) });
      lastPlottedTime = sample.time;
      plottedCount += 1;
      scroller.onBarAppended(plottedCount - 1);

      // 长时间停留时定期裁掉超出缓冲上限的旧点，仅在跟随实时时执行以免打断历史浏览
      if (scroller.isFollowing() && plottedCount > stream.size + COMPACT_MARGIN) {
        loadAllSamples();
      }
    });

    return () => {
      unsubscribe();
      scroller.destroy();
      chart.unsubscribeCrosshairMove(handleCrosshair);
      chart.remove();
      chartRef.current = null;
      downSeriesRef.current = null;
      upSeriesRef.current = null;
      scrollerRef.current = null;
      onHoverRef.current(null);
    };
  }, [stream]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;
    const downColor = style.down.borderColor;
    const upColor = style.up.borderColor;

    chart.applyOptions({
      layout: {
        textColor: theme.textColor,
        fontFamily: theme.fontFamily,
      },
      leftPriceScale: {
        borderColor: withAlpha(downColor, 0.3),
        textColor: toReadableAxisColor(downColor, theme.isDark),
      },
      rightPriceScale: {
        borderColor: withAlpha(upColor, 0.3),
        textColor: toReadableAxisColor(upColor, theme.isDark),
      },
      crosshair: {
        vertLine: {
          color: theme.crosshairColor,
          labelBackgroundColor: theme.labelBgColor,
        },
      },
    });

    downSeriesRef.current?.applyOptions({
      lineColor: downColor,
      topColor: withAlpha(downColor, 0.28),
      bottomColor: withAlpha(downColor, 0.02),
      crosshairMarkerBorderColor: theme.cardBgColor,
    });
    upSeriesRef.current?.applyOptions({
      lineColor: upColor,
      topColor: withAlpha(upColor, 0.24),
      bottomColor: withAlpha(upColor, 0.01),
      crosshairMarkerBorderColor: theme.cardBgColor,
    });
  }, [theme, style]);

  return <div ref={containerRef} style={{ width: '100%', height: '100%' }} />;
}
