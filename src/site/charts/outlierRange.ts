import { spreadOf } from '../../analysis/spread.ts'
import { axisRangeOf, fittedRangeOfValues, plottedValues, rangeExtrasOf } from './axisRange.ts'
import type { AxisRange } from './axisRange.ts'
import type { AxisKind, ChartSeries, LineChartLook, ValueAxis } from './chartTypes.ts'

export const outlierGap = 5
export const mostFittedShare = 0.5
const leastSeriesToSplit = 3

export type FittedRange = {
  range: AxisRange
  outliers: readonly ChartSeries[]
  highest: number
  highestIndex: number
}

export type ChartRanges = {
  full: AxisRange
  fitted: FittedRange | null
}

type SeriesLevel = {
  index: number
  level: number
}

type Split = {
  position: number
  gap: number
}

const noSplit: Split = { position: 0, gap: 0 }

function isPlottable(value: number, kind: AxisKind) {
  return Number.isFinite(value) && (kind === 'linear' || value > 0)
}

function mediansOf({ points }: ChartSeries, kind: AxisKind) {
  return points.flatMap((spread) =>
    spread !== null && isPlottable(spread.median, kind) ? [spread.median] : [],
  )
}

export function levelOf(series: ChartSeries, kind: AxisKind) {
  return spreadOf(mediansOf(series, kind))?.median ?? null
}

function levelsOf(series: readonly ChartSeries[], kind: AxisKind): SeriesLevel[] {
  return series
    .flatMap((item, index) => {
      const level = levelOf(item, kind)
      return level === null ? [] : [{ index, level }]
    })
    .toSorted((left, right) => left.level - right.level)
}

function gapBelow(levels: readonly SeriesLevel[], position: number) {
  const lower = levels[position - 1]?.level ?? 0
  const upper = levels[position]?.level ?? 0
  return lower > 0 ? upper / lower : 0
}

function widestSplit(levels: readonly SeriesLevel[]) {
  return levels.reduce((widest, _, position) => {
    if (position === 0) return widest
    const gap = gapBelow(levels, position)
    return gap >= widest.gap ? { position, gap } : widest
  }, noSplit)
}

export function outlierIndexes(kind: AxisKind, series: readonly ChartSeries[]): number[] {
  const levels = levelsOf(series, kind)
  if (levels.length < leastSeriesToSplit) return []
  const { position, gap } = widestSplit(levels)
  const outlierCount = levels.length - position
  if (gap < outlierGap || outlierCount * 2 >= levels.length) return []
  return levels.slice(position).map(({ index }) => index)
}

function highestPointOf(series: readonly ChartSeries[], kind: AxisKind) {
  let highest = { value: Number.NEGATIVE_INFINITY, index: 0 }
  for (const { points } of series) {
    points.forEach((spread, index) => {
      if (spread !== null && isPlottable(spread.median, kind) && spread.median > highest.value) {
        highest = { value: spread.median, index }
      }
    })
  }
  return highest
}

function spanOf(range: AxisRange, kind: AxisKind) {
  return kind === 'log' ? Math.log10(range.max / range.min) : range.max - range.min
}

export function chartRangesOf(
  axis: ValueAxis,
  series: readonly ChartSeries[],
  look: LineChartLook = {},
): ChartRanges {
  const extras = rangeExtrasOf(look)
  const full = axisRangeOf(axis, series, extras)
  const outlierSet = new Set(outlierIndexes(axis.kind, series))
  if (outlierSet.size === 0) return { full, fitted: null }
  const rest = series.filter((_, index) => !outlierSet.has(index))
  const outliers = series.filter((_, index) => outlierSet.has(index))
  const restValues = plottedValues(rest, extras.hasWhiskers).filter((value) =>
    isPlottable(value, axis.kind),
  )
  const restTop = Math.max(...restValues)
  const outlierMedians = outliers.flatMap((item) => mediansOf(item, axis.kind))
  const range = fittedRangeOfValues(axis.kind, [
    ...restValues,
    ...outlierMedians.filter((median) => median <= restTop),
    ...extras.include,
  ])
  const isMostlyAbove = outliers.every((item) => (levelOf(item, axis.kind) ?? 0) > range.max)
  const isMuchNarrower = spanOf(range, axis.kind) <= mostFittedShare * spanOf(full, axis.kind)
  if (!isMostlyAbove || !isMuchNarrower) return { full, fitted: null }
  const highest = highestPointOf(outliers, axis.kind)
  return {
    full,
    fitted: { range, outliers, highest: highest.value, highestIndex: highest.index },
  }
}
