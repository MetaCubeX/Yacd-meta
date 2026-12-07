import {
  type CustomBarItemData,
  type CustomData,
  type CustomSeriesOptions,
  type CustomSeriesPricePlotValues,
  type CustomSeriesWhitespaceData,
  customSeriesDefaultOptions,
  type IChartApi,
  type ICustomSeriesPaneRenderer,
  type ICustomSeriesPaneView,
  type IPrimitivePaneRenderer,
  type IPrimitivePaneView,
  type ISeriesApi,
  type ISeriesPrimitive,
  type MouseEventParams,
  type PaneRendererCustomData,
  type PriceToCoordinateConverter,
  type SeriesAttachedParameter,
  type SeriesPartialOptions,
  type Time,
  type WhitespaceData,
} from 'lightweight-charts';

type CanvasRenderingTarget2D = Parameters<ICustomSeriesPaneRenderer['draw']>[0];

export interface CurvedAreaData extends CustomData<Time> {
  value: number;
}

export interface CurvedAreaSeriesOptions extends CustomSeriesOptions {
  lineColor: string;
  topColor: string;
  bottomColor: string;
  lineWidth: number;
  crosshairMarkerVisible: boolean;
  crosshairMarkerRadius: number;
  crosshairMarkerBorderWidth: number;
  crosshairMarkerBorderColor: string;
}

export type CurvedAreaSeriesApi = ISeriesApi<
  'Custom',
  Time,
  CurvedAreaData | WhitespaceData<Time>,
  CurvedAreaSeriesOptions,
  SeriesPartialOptions<CurvedAreaSeriesOptions>
>;

type Point = { x: number; y: number };

function segmentSlope(p1: Point, p2: Point): number {
  const width = p2.x - p1.x;
  return width !== 0 ? (p2.y - p1.y) / width : 0;
}

/**
 * Steffen's monotone cubic slope limiter (same method as Lightweight Charts' LineType.Curved)
 * so curves stay smooth without overshooting below zero or creating artificial peaks.
 */
function monotoneSlope(
  leftWidth: number,
  leftSlope: number,
  rightWidth: number,
  rightSlope: number,
): number {
  if (leftWidth <= 0 || rightWidth <= 0) return 0;
  const weighted = (leftSlope * rightWidth + rightSlope * leftWidth) / (leftWidth + rightWidth);
  return (
    (Math.sign(leftSlope) + Math.sign(rightSlope)) *
    Math.min(Math.abs(leftSlope), Math.abs(rightSlope), 0.5 * Math.abs(weighted))
  );
}

function slopeThroughPoint(
  point: Point,
  neighbour: Point | null,
  width: number,
  slope: number,
): number {
  return neighbour === null
    ? slope
    : monotoneSlope(Math.abs(neighbour.x - point.x), segmentSlope(point, neighbour), width, slope);
}

function getControlPoints(points: readonly Point[], endIndex: number): [Point, Point] {
  const start = points[endIndex - 1];
  const end = points[endIndex];
  const width = end.x - start.x;
  const slope = segmentSlope(start, end);
  const beforeStart = endIndex > 1 ? points[endIndex - 2] : null;
  const afterEnd = endIndex < points.length - 1 ? points[endIndex + 1] : null;
  const offset = width / 3;
  const startSlope = slopeThroughPoint(start, beforeStart, width, slope);
  const endSlope = slopeThroughPoint(end, afterEnd, width, slope);
  return [
    { x: start.x + offset, y: start.y + offset * startSlope },
    { x: end.x - offset, y: end.y - offset * endSlope },
  ];
}

function resolvePoint(
  bar: CustomBarItemData<Time, CurvedAreaData>,
  inVisibleRange: boolean,
  anchorX: number,
  anchorTime: number,
  barSpacing: number,
  priceConverter: PriceToCoordinateConverter,
): Point | null {
  const y = priceConverter(bar.originalData.value);
  if (y === null || !Number.isFinite(y)) return null;
  const x =
    inVisibleRange && Number.isFinite(bar.x)
      ? bar.x
      : anchorX + (bar.time - anchorTime) * barSpacing;
  if (!Number.isFinite(x)) return null;
  return { x, y };
}

class CurvedAreaRenderer implements ICustomSeriesPaneRenderer {
  private _data: PaneRendererCustomData<Time, CurvedAreaData> | null = null;
  private _options: CurvedAreaSeriesOptions | null = null;

  update(
    data: PaneRendererCustomData<Time, CurvedAreaData>,
    options: CurvedAreaSeriesOptions,
  ): void {
    this._data = data;
    this._options = options;
  }

  draw(target: CanvasRenderingTarget2D, priceConverter: PriceToCoordinateConverter): void {
    const data = this._data;
    const options = this._options;
    if (!data || !options || !data.visibleRange) return;

    const { bars, visibleRange, barSpacing } = data;
    if (bars.length === 0 || visibleRange.from >= bars.length || visibleRange.to <= 0) return;

    const visFrom = Math.max(0, visibleRange.from);
    const visTo = Math.min(bars.length, visibleRange.to);
    if (visFrom >= visTo) return;

    const anchorBar = bars[visFrom];
    if (!Number.isFinite(anchorBar.x)) return;

    // SeriesCustomPaneView passes extendedVisibleRange=false, so visibleRange stops at the
    // outermost bar center inside the viewport rather than extending off-screen like AreaSeries.
    // Extend paint bounds by 1 bar on each side so both edges stay filled while scrolling, and
    // resolve 1 extra neighbour beyond that so cubic Bezier control points never hit NaN.
    const paintFrom = Math.max(0, visFrom - 1);
    const paintTo = Math.min(bars.length, visTo + 1);
    const extFrom = Math.max(0, paintFrom - 1);
    const extTo = Math.min(bars.length, paintTo + 1);
    const points: Point[] = [];
    let drawStart = -1;
    let drawEnd = 0;

    for (let i = extFrom; i < extTo; i++) {
      const pt = resolvePoint(
        bars[i],
        i >= visFrom && i < visTo,
        anchorBar.x,
        anchorBar.time,
        barSpacing,
        priceConverter,
      );
      if (!pt) continue;
      if (i >= paintFrom && drawStart === -1) drawStart = points.length;
      points.push(pt);
      if (i < paintTo) drawEnd = points.length;
    }

    if (drawStart === -1 || drawEnd <= drawStart) return;

    target.useBitmapCoordinateSpace(
      ({ context: ctx, horizontalPixelRatio, verticalPixelRatio, bitmapSize }) => {
        ctx.save();

        const sx = (x: number) => x * horizontalPixelRatio;
        const sy = (y: number) => y * verticalPixelRatio;

        const traceCurve = () => {
          if (drawEnd - drawStart === 1) {
            const only = points[drawStart];
            const half = barSpacing / 2;
            ctx.moveTo(sx(only.x - half), sy(only.y));
            ctx.lineTo(sx(only.x + half), sy(only.y));
            return { firstX: sx(only.x - half), lastX: sx(only.x + half) };
          }

          const first = points[drawStart];
          ctx.moveTo(sx(first.x), sy(first.y));
          for (let i = drawStart + 1; i < drawEnd; i++) {
            const [cp1, cp2] = getControlPoints(points, i);
            const cur = points[i];
            ctx.bezierCurveTo(sx(cp1.x), sy(cp1.y), sx(cp2.x), sy(cp2.y), sx(cur.x), sy(cur.y));
          }
          return { firstX: sx(first.x), lastX: sx(points[drawEnd - 1].x) };
        };

        // Area fill
        ctx.beginPath();
        const { firstX, lastX } = traceCurve();
        ctx.lineTo(lastX, bitmapSize.height);
        ctx.lineTo(firstX, bitmapSize.height);
        ctx.closePath();
        const gradient = ctx.createLinearGradient(0, 0, 0, bitmapSize.height);
        gradient.addColorStop(0, options.topColor);
        gradient.addColorStop(1, options.bottomColor);
        ctx.fillStyle = gradient;
        ctx.fill();

        // Stroke line
        ctx.beginPath();
        traceCurve();
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'round';
        ctx.lineWidth = options.lineWidth * verticalPixelRatio;
        ctx.strokeStyle = options.lineColor;
        ctx.stroke();

        ctx.restore();
      },
    );
  }
}

class CurvedAreaPaneView implements ICustomSeriesPaneView<
  Time,
  CurvedAreaData,
  CurvedAreaSeriesOptions
> {
  private readonly _renderer = new CurvedAreaRenderer();

  renderer(): ICustomSeriesPaneRenderer {
    return this._renderer;
  }

  update(
    data: PaneRendererCustomData<Time, CurvedAreaData>,
    seriesOptions: CurvedAreaSeriesOptions,
  ): void {
    this._renderer.update(data, seriesOptions);
  }

  priceValueBuilder(plotRow: CurvedAreaData): CustomSeriesPricePlotValues {
    return [plotRow.value];
  }

  isWhitespace(
    data: CurvedAreaData | CustomSeriesWhitespaceData<Time>,
  ): data is CustomSeriesWhitespaceData<Time> {
    return typeof (data as Partial<CurvedAreaData>).value !== 'number';
  }

  defaultOptions(): CurvedAreaSeriesOptions {
    return {
      ...customSeriesDefaultOptions,
      lineColor: '#2962FF',
      topColor: 'rgba(41, 98, 255, 0.28)',
      bottomColor: 'rgba(41, 98, 255, 0.02)',
      lineWidth: 2,
      crosshairMarkerVisible: true,
      crosshairMarkerRadius: 4,
      crosshairMarkerBorderWidth: 2,
      crosshairMarkerBorderColor: '#ffffff',
    };
  }
}

/**
 * CustomSeries does not participate in Lightweight Charts' built-in CrosshairMarksPaneView.
 * This lightweight primitive draws the matching hover dot on top of the series.
 */
class CrosshairMarkerPrimitive implements ISeriesPrimitive<Time> {
  private _chart: IChartApi | null = null;
  private _series: CurvedAreaSeriesApi | null = null;
  private _requestUpdate: (() => void) | null = null;
  private _hovered: { time: Time; value: number } | null = null;
  private readonly _paneViews: IPrimitivePaneView[];

  constructor() {
    const renderer: IPrimitivePaneRenderer = {
      draw: (target) => this._draw(target),
    };
    this._paneViews = [
      {
        zOrder: () => 'top',
        renderer: () => renderer,
      },
    ];
  }

  private readonly _onCrosshairMove = (param: MouseEventParams<Time>) => {
    const series = this._series;
    if (!series) return;

    let next: { time: Time; value: number } | null = null;
    if (param.point && param.point.x >= 0 && param.point.y >= 0 && param.time !== undefined) {
      const item = param.seriesData.get(series);
      if (item && 'value' in item && typeof item.value === 'number') {
        next = { time: param.time, value: item.value };
      }
    }

    if (this._hovered?.time === next?.time && this._hovered?.value === next?.value) return;
    this._hovered = next;
    this._requestUpdate?.();
  };

  attached(param: SeriesAttachedParameter<Time>): void {
    this._chart = param.chart as IChartApi;
    this._series = param.series as CurvedAreaSeriesApi;
    this._requestUpdate = param.requestUpdate;
    this._chart.subscribeCrosshairMove(this._onCrosshairMove);
  }

  detached(): void {
    this._chart?.unsubscribeCrosshairMove(this._onCrosshairMove);
    this._chart = null;
    this._series = null;
    this._requestUpdate = null;
    this._hovered = null;
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this._paneViews;
  }

  private _draw(target: CanvasRenderingTarget2D): void {
    const chart = this._chart;
    const series = this._series;
    const hovered = this._hovered;
    if (!chart || !series || !hovered) return;

    const options = series.options();
    if (!options.crosshairMarkerVisible) return;

    const x = chart.timeScale().timeToCoordinate(hovered.time);
    const y = series.priceToCoordinate(hovered.value);
    if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y)) return;

    target.useBitmapCoordinateSpace(
      ({ context: ctx, horizontalPixelRatio, verticalPixelRatio }) => {
        const cx = x * horizontalPixelRatio;
        const cy = y * verticalPixelRatio;
        const r = options.crosshairMarkerRadius * verticalPixelRatio;
        const border = options.crosshairMarkerBorderWidth * verticalPixelRatio;

        ctx.save();
        if (border > 0 && options.crosshairMarkerBorderColor) {
          ctx.beginPath();
          ctx.arc(cx, cy, r + border, 0, Math.PI * 2);
          ctx.fillStyle = options.crosshairMarkerBorderColor;
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fillStyle = options.lineColor;
        ctx.fill();
        ctx.restore();
      },
    );
  }
}

export function addCurvedAreaSeries(
  chart: IChartApi,
  options?: SeriesPartialOptions<CurvedAreaSeriesOptions>,
): CurvedAreaSeriesApi {
  const series = chart.addCustomSeries(new CurvedAreaPaneView(), options);
  series.attachPrimitive(new CrosshairMarkerPrimitive());
  return series;
}
