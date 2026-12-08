import { formatValue } from '../../analysis/formatValue.ts'
import { formatFixed } from './alignedFormat.ts'

const ratioDigits = 2

const mostRatioDigits = 4

const wholeRatioFrom = 10

export type RatioFormat = (ratio: number) => string

export function countText(value: number) {
  return formatValue(value, 'count')
}

function printsAsOne(ratio: number, digits: number) {
  return formatFixed(ratio, '×', digits) === formatFixed(1, '×', digits)
}

export function readsAsOne(ratio: number) {
  return printsAsOne(ratio, ratioDigits)
}

function ratioDigitsOf(ratio: number) {
  if (ratio >= wholeRatioFrom) return 0
  let digits = ratioDigits
  while (digits < mostRatioDigits && ratio !== 1 && printsAsOne(ratio, digits)) digits += 1
  return digits
}

function isFiniteRatio(ratio: number | null | undefined): ratio is number {
  return ratio !== null && ratio !== undefined && Number.isFinite(ratio)
}

export function ratioFormatter(ratios: readonly (number | null | undefined)[]): RatioFormat {
  const shown = ratios.filter(isFiniteRatio)
  const digits = shown.length === 0 ? ratioDigits : Math.max(...shown.map(ratioDigitsOf))
  return (ratio) => formatFixed(ratio, '×', digits)
}

export function fixedRatioText(ratio: number) {
  return ratioFormatter([ratio])(ratio)
}

const wholePercent = 1

const smallestShownPercent = 0.1

const smallPercent = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

export function percentText(percent: number) {
  return formatValue(percent, '%')
}

export function lostText(lost: number) {
  if (lost > 0 && lost < smallestShownPercent)
    return `<${smallPercent.format(smallestShownPercent)}%`
  return lost > 0 && lost < wholePercent ? `${smallPercent.format(lost)}%` : percentText(lost)
}
