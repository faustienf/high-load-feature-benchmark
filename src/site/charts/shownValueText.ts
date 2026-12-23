import type { ValueUnit } from '../../analysis/formatValue.ts'
import { millisecondsPerSecond } from '../../core/scenario.ts'
import { fixedNumber, withColumnUnit } from '../format/alignedFormat.ts'
import { longestValueText } from './chartRoom.ts'

export type ValueText = (value: number) => string

const secondsDigits = 1

export function shownValueText(
  aligned: ValueText,
  shown: readonly number[],
  unit: ValueUnit,
): ValueText {
  if (unit !== 'ms') return aligned
  const isTooLong = (value: number) => aligned(value).length > longestValueText
  const prefersSeconds = shown.some(isTooLong)
  return (value) =>
    value >= millisecondsPerSecond && (prefersSeconds || isTooLong(value))
      ? withColumnUnit(fixedNumber(value / millisecondsPerSecond, secondsDigits), 's')
      : aligned(value)
}
