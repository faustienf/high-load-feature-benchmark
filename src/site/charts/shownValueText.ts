import type { ValueUnit } from '../../analysis/formatValue.ts'
import { millisecondsPerSecond } from '../../core/scenario.ts'
import { alignedColumn, fixedNumber, withColumnUnit } from '../format/alignedFormat.ts'
import type { AlignedColumn } from '../format/alignedFormat.ts'
import type { ChartPoints } from './chartColumns.ts'
import { longestValueText } from './chartRoom.ts'

export type ValueText = (value: number) => string

type ScaleColumn = Pick<AlignedColumn, 'value' | 'spread' | 'unit'>

export type ShownColumn = Pick<AlignedColumn, 'value' | 'spread'>

export type ShownColumns = (index: number) => ShownColumn

const secondsDigits = 1

function isTooLong(value: number, { value: textOf }: ScaleColumn) {
  return textOf(value).length > longestValueText
}

function secondsColumn(aligned: ScaleColumn, prefersSeconds: boolean): ShownColumn {
  const isInSeconds = (value: number) =>
    value >= millisecondsPerSecond && (prefersSeconds || isTooLong(value, aligned))
  const value = (shown: number) =>
    isInSeconds(shown)
      ? withColumnUnit(fixedNumber(shown / millisecondsPerSecond, secondsDigits), 's')
      : aligned.value(shown)
  const rangeOf = (median: number, low: number, high: number) => {
    if (!isInSeconds(high)) return aligned.spread(median, low, high).range
    if (low < millisecondsPerSecond) return `${aligned.value(low)}–${value(high)}`
    return alignedColumn([{ median, min: low, max: high }], 'ms').spread(median, low, high).range
  }
  return {
    value,
    spread: (median, low, high) => ({ value: value(median), range: rangeOf(median, low, high) }),
  }
}

export function shownColumns(
  columns: (index: number) => ScaleColumn,
  series: readonly ChartPoints[],
  unit: ValueUnit,
): ShownColumns {
  if (unit !== 'ms') return columns
  const prefersSeconds = series.some(({ points }) =>
    points.some((spread, index) => {
      if (spread === null) return false
      const column = columns(index)
      return column.unit === 's' || isTooLong(spread.max, column)
    }),
  )
  return (index) => {
    const column = columns(index)
    return column.unit === 's' ? column : secondsColumn(column, prefersSeconds)
  }
}
