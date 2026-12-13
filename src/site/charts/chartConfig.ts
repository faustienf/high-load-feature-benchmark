import type {
  Chart,
  ChartData,
  ChartDataset,
  ChartOptions,
  ChartType,
  PointStyle,
  Scale,
} from 'chart.js'
import { toFont } from 'chart.js/helpers'
import { formatValue } from '../../analysis/formatValue.ts'
import type { TechnologyStyle } from '../palette/palette.ts'
import type { AxisRange } from './axisRange.ts'
import type {
  CursorPluginOptions,
  OffScaleOptions,
  ReferencePluginOptions,
  TrailingBandOptions,
  WhiskerPoint,
} from './chartPlugins.ts'
import type { ChartColors } from './chartTheme.ts'
import type {
  ChartCategory,
  ChartSeries,
  LimitLines,
  LineChartLook,
  ValueAxis,
} from './chartTypes.ts'

declare module 'chart.js' {
  interface PluginOptionsByType<TType extends ChartType> {
    benchCursor?: TType extends 'line' ? CursorPluginOptions : never
    benchReference?: TType extends 'line' ? ReferencePluginOptions : never
    benchTrailingBand?: TType extends 'line' ? TrailingBandOptions : never
    benchOffScale?: TType extends 'line' ? OffScaleOptions : never
  }
}

export type LineChartData = ChartData<'line', WhiskerPoint[], string[]>

export type LineChartInstance = Chart<'line', WhiskerPoint[], string[]>

const lineWidth = 1.5
const pointRadius = 4
const selectedPointRadius = 6
const seriesPointStyle: PointStyle = 'rect'
const pointRingWidth = 1
const pointOverflowPx = selectedPointRadius + pointRingWidth
const maxPixelRatio = 2
const tickFontSize = 11
const tickGapPx = 14
const gridDash = [1, 3]
const limitDash = [4, 3]
const limitLabelGapPx = 6

function pointPaint(style: TechnologyStyle, colors: ChartColors) {
  return {
    pointStyle: seriesPointStyle,
    pointBackgroundColor: style.color,
    pointBorderColor: colors.surface,
    pointBorderWidth: pointRingWidth,
    pointHoverBackgroundColor: style.color,
    pointHoverBorderColor: colors.surface,
    pointHoverBorderWidth: pointRingWidth,
  }
}

function pointsOf({ points }: ChartSeries, hasWhiskers: boolean): WhiskerPoint[] {
  return points.map((spread, x) => ({
    x,
    y: spread?.median ?? null,
    min: hasWhiskers ? (spread?.min ?? null) : null,
    max: hasWhiskers ? (spread?.max ?? null) : null,
  }))
}

function pointSizes(marksSelectedOnly: boolean) {
  return marksSelectedOnly
    ? { pointRadius: 0, pointHoverRadius: pointRadius }
    : { pointRadius, pointHoverRadius: selectedPointRadius }
}

function datasetOf(
  series: ChartSeries,
  colors: ChartColors,
  look: LineChartLook,
): ChartDataset<'line', WhiskerPoint[]> {
  const { style } = series
  return {
    label: style.technology,
    data: pointsOf(series, look.hasWhiskers ?? true),
    borderColor: style.color,
    backgroundColor: style.color,
    borderWidth: lineWidth,
    borderCapStyle: 'round',
    borderJoinStyle: 'round',
    ...pointPaint(style, colors),
    ...pointSizes(look.marksSelectedOnly ?? false),
    pointHitRadius: pointRadius,
    clip: { top: 0, right: pointOverflowPx, bottom: pointOverflowPx, left: pointOverflowPx },
    spanGaps: false,
    tension: 0,
  }
}

export function buildLineData(
  categories: readonly ChartCategory[],
  series: readonly ChartSeries[],
  colors: ChartColors,
  look: LineChartLook = {},
): LineChartData {
  return {
    labels: categories.map((category) => [...category.tick]),
    datasets: series.map((item) => datasetOf(item, colors, look)),
  }
}

function tickText(value: number, axis: ValueAxis, look: LineChartLook) {
  return value === look.referenceLine?.value ? '' : formatValue(value, axis.unit)
}

function valueScale(axis: ValueAxis, range: AxisRange, colors: ChartColors, look: LineChartLook) {
  const shared = {
    min: range.min,
    max: range.max,
    grid: { color: colors.grid, lineWidth: 1, drawTicks: false },
    border: { display: false, dash: gridDash },
    ticks: {
      color: colors.text,
      font: { size: tickFontSize },
      padding: 6,
      callback: (value: number | string) => tickText(Number(value), axis, look),
    },
    afterBuildTicks: (scale: Scale) => {
      scale.ticks = range.ticks.map((value) => ({ value }))
    },
  }
  return axis.kind === 'log'
    ? { type: 'logarithmic' as const, ...shared }
    : { type: 'linear' as const, ...shared }
}

function isInRange(value: number, range: AxisRange) {
  return value >= range.min && value <= range.max
}

function limitScale(axis: ValueAxis, range: AxisRange, colors: ChartColors, limits: LimitLines) {
  const shown = limits.lines.filter(({ value }) => isInRange(value, range))
  const labelOf = new Map(shown.map(({ value, label }) => [value, label]))
  const shared = {
    axis: 'y' as const,
    position: 'right' as const,
    min: range.min,
    max: range.max,
    grid: { color: colors.cursor, lineWidth: 1, drawTicks: false },
    border: { display: false, dash: limitDash },
    ticks: {
      color: colors.text,
      font: { size: tickFontSize },
      padding: limitLabelGapPx,
      autoSkip: false,
      callback: (value: number | string) => labelOf.get(Number(value)) ?? '',
    },
    afterBuildTicks: (scale: Scale) => {
      scale.ticks = shown.map(({ value }) => ({ value }))
    },
  }
  return axis.kind === 'log'
    ? { type: 'logarithmic' as const, ...shared }
    : { type: 'linear' as const, ...shared }
}

type TickMeasure = (line: string) => number

export function fittingTickOf(
  categories: readonly ChartCategory[],
  slotWidth: number,
  measure: TickMeasure,
) {
  const widths = categories.map(({ tick }) => Math.max(0, ...tick.map(measure)))
  const isFull = widths.every((width, index) => {
    const next = widths[index + 1]
    return next === undefined || (width + next) / 2 + tickGapPx <= slotWidth
  })
  return (category: ChartCategory) =>
    isFull ? category.tick : (category.compactTick ?? category.tick)
}

function measureWith(scale: Scale): TickMeasure {
  const font = toFont({ size: tickFontSize }).string
  return (line) => {
    scale.ctx.save()
    scale.ctx.font = font
    const { width } = scale.ctx.measureText(line)
    scale.ctx.restore()
    return width
  }
}

function fitCategoryTicks(categories: readonly ChartCategory[]) {
  if (!categories.some((category) => category.compactTick !== undefined)) return undefined
  return (scale: Scale) => {
    const slotWidth = scale.width / Math.max(categories.length, 1)
    const tickOf = fittingTickOf(categories, slotWidth, measureWith(scale))
    for (const tick of scale.ticks) {
      const category = categories[tick.value]
      if (category !== undefined) tick.label = [...tickOf(category)]
    }
  }
}

type LineOptionsInput = {
  axis: ValueAxis
  categories: readonly ChartCategory[]
  range: AxisRange
  colors: ChartColors
  look?: LineChartLook
  onIndex: (index: number) => void
}

export function buildLineOptions({
  axis,
  categories,
  range,
  colors,
  look = {},
  onIndex,
}: LineOptionsInput): ChartOptions<'line'> {
  return {
    animation: false,
    responsive: true,
    maintainAspectRatio: false,
    devicePixelRatio: Math.min(window.devicePixelRatio, maxPixelRatio),
    parsing: false,
    normalized: true,
    events: ['mousemove', 'click'],
    interaction: { mode: 'index', intersect: false, axis: 'x' },
    layout: { padding: { top: 8, right: 4 } },
    plugins: {
      tooltip: {
        enabled: false,
        external: ({ tooltip }) => {
          const [active] = tooltip.getActiveElements()
          if (active !== undefined) onIndex(active.index)
        },
      },
      benchCursor: { color: colors.cursor },
      benchReference: {
        value: look.referenceLine?.value ?? null,
        label: look.referenceLine?.label ?? '',
        lineColor: colors.cursor,
        textColor: colors.text,
        fontSize: tickFontSize,
      },
      benchTrailingBand: { from: look.shadedFrom ?? null, color: colors.band },
      benchOffScale: { outline: colors.surface },
    },
    scales: {
      x: {
        type: 'category',
        offset: true,
        grid: { display: false },
        border: { color: colors.grid },
        ticks: {
          color: colors.text,
          font: { size: tickFontSize },
          maxRotation: 0,
          autoSkip: false,
          padding: 4,
        },
        afterTickToLabelConversion: fitCategoryTicks(categories),
      },
      y: valueScale(axis, range, colors, look),
      ...(look.limitLines === undefined
        ? {}
        : { limits: limitScale(axis, range, colors, look.limitLines) }),
    },
  }
}

export function datasetIdsOf(chart: Pick<LineChartInstance, 'data'>) {
  return chart.data.datasets.map((dataset) => dataset.label ?? '')
}

export function selectIndexOn(chart: LineChartInstance, index: number) {
  const wanted = chart.data.datasets.flatMap((dataset, datasetIndex) =>
    dataset.data[index]?.y === null ? [] : [{ datasetIndex, index }],
  )
  const current = chart.getActiveElements()
  const isSame =
    current.length === wanted.length &&
    current.every(
      (element, position) =>
        element.index === index && element.datasetIndex === wanted[position]?.datasetIndex,
    )
  if (isSame) return
  chart.setActiveElements(wanted)
  chart.update('none')
}
