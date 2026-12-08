import type { ValueUnit } from '../../analysis/formatValue.ts'
import type { Spread } from '../../analysis/spread.ts'
import { millisecondsPerSecond } from '../../core/scenario.ts'

const mostDigits = 2

const mostExtraRangeDigits = 1

export type AlignedOptions = {
  isSigned?: boolean
  extraDigits?: number
}

type NumberStyle = {
  digits: number
  isSigned: boolean
}

type ColumnStyle = NumberStyle & {
  isInSeconds: boolean
  keepsTenthBelowWhole: boolean
  sharesRangeSign: boolean
}

const numberFormats = new Map<string, Intl.NumberFormat>()

function numberFormatOf({ digits, isSigned }: NumberStyle) {
  const key = `${digits}:${isSigned}`
  const known = numberFormats.get(key)
  if (known !== undefined) return known
  const format = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    signDisplay: isSigned ? 'exceptZero' : 'auto',
  })
  numberFormats.set(key, format)
  return format
}

export function fixedNumber(value: number, digits: number, options: AlignedOptions = {}) {
  return numberFormatOf({ digits, isSigned: options.isSigned ?? false }).format(value)
}

function withUnit(number: string, unit: ValueUnit, isInSeconds: boolean) {
  switch (unit) {
    case 'ms':
      return isInSeconds ? `${number} s` : `${number} ms`
    case 'MB':
      return `${number} MB`
    case '%':
      return `${number}%`
    case '×':
      return `×${number}`
    case 'count':
      return number
  }
}

export function formatFixed(
  value: number,
  unit: ValueUnit,
  digits: number,
  options: AlignedOptions = {},
) {
  return withUnit(fixedNumber(value, digits, options), unit, false)
}

export function isJustBelowWhole(percent: number) {
  return percent > 99 && percent < 100
}

function millisecondDigits(high: number) {
  if (high < 10) return 2
  return high < 100 ? 1 : 0
}

function roundsToZero(value: number, digits: number) {
  return Math.round(value * 10 ** digits) === 0
}

function keepSmallestVisible(digits: number, smallest: number | undefined) {
  let kept = digits
  while (smallest !== undefined && kept < mostDigits && roundsToZero(smallest, kept)) kept += 1
  return kept
}

function baseDigits(unit: ValueUnit, high: number) {
  switch (unit) {
    case 'ms':
      return high < millisecondsPerSecond ? millisecondDigits(high) : 0
    case 'MB':
      return high < 100 ? 1 : 0
    case '×':
      return high < 10 ? 1 : 0
    case '%':
    case 'count':
      return 0
  }
}

function isWholeColumn(values: readonly number[], unit: ValueUnit) {
  return unit !== '×' && values.length > 0 && values.every(Number.isInteger)
}

function columnStyleOf(
  values: readonly number[],
  unit: ValueUnit,
  options: AlignedOptions,
): ColumnStyle {
  const magnitudes = values.map(Math.abs)
  const high = Math.max(0, ...magnitudes)
  const isInSeconds =
    unit === 'ms' &&
    magnitudes.length > 0 &&
    magnitudes.every((magnitude) => magnitude >= millisecondsPerSecond)
  const smallest = magnitudes.filter((magnitude) => magnitude > 0).sort((a, b) => a - b)[0]
  const keepsSmallest = unit === 'ms' || unit === 'MB' || unit === '×'
  const keepsTenthBelowWhole = unit === '%'
  const digits = (() => {
    if (isInSeconds) return 1
    if (isWholeColumn(values, unit)) return 0
    if (keepsTenthBelowWhole && values.some(isJustBelowWhole)) return 1
    const base = baseDigits(unit, high)
    return keepsSmallest ? keepSmallestVisible(base, smallest) : base
  })()
  const isSigned = options.isSigned ?? false
  return {
    digits,
    isSigned,
    isInSeconds,
    keepsTenthBelowWhole,
    sharesRangeSign: isSigned && values.every((value) => value >= 0),
  }
}

function flooredTo(value: number, digits: number) {
  const scale = 10 ** digits
  return Math.floor(Number((value * scale).toPrecision(12))) / scale
}

function numberText(value: number, style: ColumnStyle) {
  if (style.isInSeconds) return fixedNumber(value / millisecondsPerSecond, style.digits, style)
  if (style.keepsTenthBelowWhole && isJustBelowWhole(value)) {
    const digits = Math.max(style.digits, 1)
    return fixedNumber(flooredTo(value, digits), digits, style)
  }
  return fixedNumber(value, style.digits, style)
}

function rangeText(low: number, high: number, style: ColumnStyle, unit: ValueUnit) {
  const span = style.sharesRangeSign
    ? `+${numberText(low, { ...style, isSigned: false })}–${numberText(high, { ...style, isSigned: false })}`
    : `${numberText(low, style)}${style.isSigned ? '\u2009–\u2009' : '–'}${numberText(high, style)}`
  return unit === '×' ? `×${span}` : withUnit(span, unit, style.isInSeconds)
}

function distinctDigits(low: number, high: number, style: ColumnStyle) {
  if (low === high) return null
  const mostRangeDigits = style.digits + mostExtraRangeDigits
  for (let digits = style.digits; digits <= mostRangeDigits; digits += 1) {
    const atDigits = { ...style, digits }
    if (numberText(low, atDigits) !== numberText(high, atDigits)) return digits
  }
  return null
}

export type SpreadText = {
  value: string
  range: string | null
}

export type AlignedColumn = {
  value: (value: number) => string
  spread: (median: number, low: number, high: number) => SpreadText
}

type ColumnEntry = Spread | number | null | undefined

function spreadOfEntry(entry: ColumnEntry): Spread | null {
  if (typeof entry === 'number') return { median: entry, min: entry, max: entry }
  return entry ?? null
}

function isFiniteSpread(spread: Spread | null): spread is Spread {
  return (
    spread !== null &&
    Number.isFinite(spread.median) &&
    Number.isFinite(spread.min) &&
    Number.isFinite(spread.max)
  )
}

function columnDigits(spreads: readonly Spread[], style: ColumnStyle) {
  const needs = spreads.flatMap(({ min, max }) => distinctDigits(min, max, style) ?? [])
  return Math.max(style.digits, ...needs)
}

export function alignedColumn(
  entries: readonly ColumnEntry[],
  unit: ValueUnit,
  options: AlignedOptions = {},
): AlignedColumn {
  const spreads = entries.map(spreadOfEntry).filter(isFiniteSpread)
  const baseStyle = columnStyleOf(
    spreads.flatMap(({ median, min, max }) => [median, min, max]),
    unit,
    options,
  )
  const style = {
    ...baseStyle,
    digits: columnDigits(spreads, baseStyle) + (options.extraDigits ?? 0),
  }
  const value = (shown: number) => withUnit(numberText(shown, style), unit, style.isInSeconds)
  const spread = (median: number, low: number, high: number): SpreadText => {
    const isOneValue = numberText(low, style) === numberText(high, style)
    return { value: value(median), range: isOneValue ? null : rangeText(low, high, style, unit) }
  }
  return { value, spread }
}

export function alignedFormatter(
  values: readonly (number | null | undefined)[],
  unit: ValueUnit,
  options: AlignedOptions = {},
): (value: number) => string {
  return alignedColumn(values, unit, options).value
}
