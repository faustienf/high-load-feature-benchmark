import type { ValueUnit } from '../../analysis/formatValue.ts'
import { millisecondsPerSecond } from '../../core/scenario.ts'
import { fixedNumber, withColumnUnit } from '../format/alignedFormat.ts'
import { longestValueText } from './chartRoom.ts'

type ValueText = (value: number) => string

const secondsDigits = 1

export function shownValueText(
  aligned: ValueText,
  shown: readonly number[],
  unit: ValueUnit,
): ValueText {
  const fitsAsAligned = shown.every((value) => aligned(value).length <= longestValueText)
  if (unit !== 'ms' || fitsAsAligned) return aligned
  return (value) =>
    value < millisecondsPerSecond
      ? aligned(value)
      : withColumnUnit(fixedNumber(value / millisecondsPerSecond, secondsDigits), 's')
}
