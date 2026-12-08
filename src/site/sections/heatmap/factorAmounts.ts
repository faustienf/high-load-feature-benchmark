import type { ValueUnit } from '../../../analysis/formatValue.ts'
import { millisecondsPerSecond } from '../../../core/scenario.ts'
import { alignedFormatter } from '../../format/alignedFormat.ts'

const ratioDigits = 2

const secondDigits = 1

export const mostExtraDigits = 3

export type AmountFormat = (amount: number) => string

const trimmedFormats = new Map<number, Intl.NumberFormat>()

function trimmedNumber(value: number, digits: number) {
  const known = trimmedFormats.get(digits)
  if (known !== undefined) return known.format(value)
  const format = new Intl.NumberFormat('en-US', { maximumFractionDigits: digits })
  trimmedFormats.set(digits, format)
  return format.format(value)
}

export function ratioDecimalsAt(extraDigits: number) {
  return ratioDigits + extraDigits
}

export function ratioText(ratio: number, extraDigits = 0) {
  return `×${trimmedNumber(ratio, ratioDecimalsAt(extraDigits))}`
}

function millisecondFormatter(amounts: readonly number[], extraDigits: number): AmountFormat {
  const belowSecond = alignedFormatter(
    amounts.filter((amount) => amount < millisecondsPerSecond),
    'ms',
    { extraDigits },
  )
  return (amount) =>
    amount >= millisecondsPerSecond
      ? `${trimmedNumber(amount / millisecondsPerSecond, secondDigits + extraDigits)} s`
      : belowSecond(amount)
}

export function amountFormatter(
  unit: ValueUnit,
  amounts: readonly number[],
  extraDigits = 0,
): AmountFormat {
  if (unit === '×') return (amount) => ratioText(amount, extraDigits)
  if (unit === 'ms') return millisecondFormatter(amounts, extraDigits)
  return alignedFormatter(amounts, unit, { extraDigits })
}

export function termFormatter(
  unit: ValueUnit,
  amounts: readonly number[],
  extraDigits = 0,
): AmountFormat {
  if (unit === '×') return (amount) => trimmedNumber(amount, ratioDecimalsAt(extraDigits))
  return alignedFormatter(amounts, unit, { extraDigits })
}

export function printedNumber(text: string) {
  return Number(text.replace(/[^\d.]/g, ''))
}

export function printsApart(amounts: readonly number[], format: AmountFormat) {
  return amounts.every((amount, index) =>
    amounts.slice(index + 1).every((other) => other === amount || format(other) !== format(amount)),
  )
}

export function firstExtraDigits(holds: (extraDigits: number) => boolean) {
  for (let extraDigits = 0; extraDigits < mostExtraDigits; extraDigits += 1) {
    if (holds(extraDigits)) return extraDigits
  }
  return mostExtraDigits
}

export function distinctAmountFormatter(unit: ValueUnit, amounts: readonly number[]) {
  const extraDigits = firstExtraDigits((extra) =>
    printsApart(amounts, amountFormatter(unit, amounts, extra)),
  )
  return amountFormatter(unit, amounts, extraDigits)
}
