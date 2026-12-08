import type { AxisKind, ChartSeries, LineChartLook, ValueAxis } from './chartTypes.ts'

export type AxisRange = {
  min: number
  max: number
  ticks: readonly number[]
}

const logPadding = 1.15
const oneTwoFive = [1, 2, 5] as const
const finerLadders = [
  [1, 2, 3, 5],
  [1, 2, 4, 6, 8],
  [1, 1.5, 2, 3, 4, 5, 6, 8],
] as const
const maxStepTicks = 7
const enoughStepTicks = 3
const niceLinearSteps = [1, 2, 4, 5, 6, 8, 10] as const
const fittedLinearSteps = [1, 1.2, 1.6, 2, 4, 5, 6, 8, 10] as const
const fittedLinearPadding = 1.1
const roundingTolerance = 1e-9
const noMinRange = 0

function cleanPower(step: number, exponent: number) {
  return Number((step * 10 ** exponent).toPrecision(12))
}

function exponentOf(value: number) {
  return Math.floor(Math.log10(value) + roundingTolerance)
}

function exponentsAround(low: number, high: number) {
  const first = exponentOf(low) - 1
  return Array.from({ length: exponentOf(high) - first + 2 }, (_, offset) => first + offset)
}

function stepsAround(low: number, high: number, steps: readonly number[] = oneTwoFive) {
  return exponentsAround(low, high).flatMap((exponent) =>
    steps.map((step) => cleanPower(step, exponent)),
  )
}

function isWithin(value: number, low: number, high: number) {
  return value >= low * (1 - roundingTolerance) && value <= high * (1 + roundingTolerance)
}

function stepsBetween(low: number, high: number, steps: readonly number[] = oneTwoFive) {
  return stepsAround(low, high, steps).filter((value) => isWithin(value, low, high))
}

export function oneTwoFiveBetween(low: number, high: number) {
  return stepsBetween(low, high)
}

function finerStepsBetween(low: number, high: number) {
  return finerLadders
    .map((ladder) => stepsBetween(low, high, ladder))
    .find((ticks) => ticks.length >= enoughStepTicks && ticks.length <= maxStepTicks)
}

export function decadesBetween(low: number, high: number) {
  return stepsAround(low, high, [1]).filter((value) => isWithin(value, low, high))
}

function floorOneTwoFive(value: number) {
  return stepsAround(value, value).findLast((step) => step <= value * (1 + roundingTolerance))
}

function ceilOneTwoFive(value: number) {
  return stepsAround(value, value).find((step) => step >= value * (1 - roundingTolerance))
}

export function logAxisRange(values: readonly number[], minRange: number): AxisRange {
  const positive = values.filter((value) => value > 0 && Number.isFinite(value))
  const low = (positive.length > 0 ? Math.min(...positive) : minRange) / logPadding
  const high = Math.max(...positive, minRange) * logPadding
  const steps = oneTwoFiveBetween(low, high)
  if (steps.length > maxStepTicks) return { min: low, max: high, ticks: decadesBetween(low, high) }
  if (steps.length >= enoughStepTicks) return { min: low, max: high, ticks: steps }
  const finer = finerStepsBetween(low, high)
  if (finer !== undefined) return { min: low, max: high, ticks: finer }
  const min = floorOneTwoFive(low) ?? low
  const max = ceilOneTwoFive(high) ?? high
  return { min, max, ticks: oneTwoFiveBetween(min, max) }
}

function ceilingOn(value: number, steps: readonly number[]) {
  if (!(value > 0)) return 1
  const power = 10 ** exponentOf(value)
  const step = steps.find((candidate) => candidate * power >= value * (1 - roundingTolerance))
  return cleanPower(step ?? 10, exponentOf(value))
}

export function niceCeiling(value: number) {
  return ceilingOn(value, niceLinearSteps)
}

export function linearAxisRange(values: readonly number[], minRange: number): AxisRange {
  const finite = values.filter(Number.isFinite)
  const max = niceCeiling(Math.max(...finite, minRange))
  return { min: 0, max, ticks: [0, max / 2, max] }
}

export function fittedLinearRange(values: readonly number[]): AxisRange {
  const top = Math.max(...values.filter(Number.isFinite), 0)
  const max = ceilingOn(top * fittedLinearPadding, fittedLinearSteps)
  return { min: 0, max, ticks: [0, max / 2, max] }
}

export type RangeExtras = {
  hasWhiskers?: boolean
  include?: readonly number[]
}

export type SettledExtras = Required<RangeExtras>

export function plottedValues(series: readonly ChartSeries[], hasWhiskers = true) {
  return series.flatMap(({ points }) =>
    points.flatMap((spread) => {
      if (spread === null) return []
      return hasWhiskers ? [spread.median, spread.min, spread.max] : [spread.median]
    }),
  )
}

function rangeOfValues(axis: ValueAxis, values: readonly number[]): AxisRange {
  return axis.kind === 'log'
    ? logAxisRange(values, axis.minRange)
    : linearAxisRange(values, axis.minRange)
}

export function fittedRangeOfValues(kind: AxisKind, values: readonly number[]): AxisRange {
  return kind === 'log' ? logAxisRange(values, noMinRange) : fittedLinearRange(values)
}

export function axisRangeOf(
  axis: ValueAxis,
  series: readonly ChartSeries[],
  { hasWhiskers = true, include = [] }: RangeExtras = {},
): AxisRange {
  return rangeOfValues(axis, [...plottedValues(series, hasWhiskers), ...include])
}

export function rangeExtrasOf(look: LineChartLook): SettledExtras {
  const reference = look.referenceLine
  return {
    hasWhiskers: look.hasWhiskers ?? true,
    include: reference === undefined ? [] : [reference.value],
  }
}
