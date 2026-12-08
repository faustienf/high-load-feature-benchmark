import { millisecondsPerSecond } from '../core/scenario.ts'

export const valueUnits = ['ms', 'MB', '%', '×', 'count'] as const

export type ValueUnit = (typeof valueUnits)[number]

const englishNumber = new Intl.NumberFormat('en-US')

function roundedTo(value: number, digits: number) {
  const scale = 10 ** digits
  return Math.round(value * scale) / scale
}

function formatRounded(value: number, digits: number) {
  return englishNumber.format(roundedTo(value, digits))
}

function isJustBelowWhole(percent: number) {
  return percent > 99 && percent < 100
}

function millisecondDigits(value: number) {
  if (value < 10) return 2
  return value < 100 ? 1 : 0
}

const formatters: Readonly<Record<ValueUnit, (value: number) => string>> = {
  ms: (value) =>
    value >= millisecondsPerSecond
      ? `${formatRounded(value / millisecondsPerSecond, 1)} s`
      : `${formatRounded(value, millisecondDigits(value))} ms`,
  MB: (value) => `${formatRounded(value, value < 100 ? 1 : 0)} MB`,
  '×': (value) => `×${formatRounded(value, value < 10 ? 1 : 0)}`,
  '%': (value) =>
    isJustBelowWhole(value)
      ? `${formatRounded(Math.floor(value * 10) / 10, 1)}%`
      : `${formatRounded(value, 0)}%`,
  count: (value) => formatRounded(value, 0),
}

export function formatValue(value: number, unit: ValueUnit) {
  return formatters[unit](value)
}
