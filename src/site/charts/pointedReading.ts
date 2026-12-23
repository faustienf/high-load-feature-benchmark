import { formatValue } from '../../analysis/formatValue.ts'
import { millisecondsPerSecond } from '../../core/scenario.ts'
import type { TechnologyStyle } from '../palette/palette.ts'
import type { AxisRange } from './axisRange.ts'
import type { ChartCategory, ChartSeries, ValueAxis } from './chartTypes.ts'
import type { ColumnPlace } from './dotLayout.ts'
import { dotRowsOf, valueOnAxis } from './dotLayout.ts'
import type { ValueText } from './shownValueText.ts'

const roundDigits = 2
const sampledSteps = 60

export type PointedDot = ColumnPlace & { row: number }

type PointedMark = 'filled' | 'ring' | 'small'

export type PointedReading = PointedDot & {
  style: TechnologyStyle
  scale: string
  level: string
  mark: PointedMark
  highestRow: number
  median: string | null
  highest: string | null
}

export function isSameDot(one: PointedDot | null, other: PointedDot | null) {
  return one?.group === other?.group && one?.index === other?.index && one?.row === other?.row
}

function numberShownIn(text: string) {
  const number = Number(text.replace(/[^\d.]/g, ''))
  return text.endsWith(' s') ? number * millisecondsPerSecond : number
}

function axisStepText(
  row: number,
  rows: number,
  { kind, unit }: ValueAxis,
  range: AxisRange,
  valueText: ValueText,
) {
  const value = valueOnAxis(row / rows, kind, range)
  const halfStep = value - valueOnAxis((row - 0.5) / rows, kind, range)
  const finest = formatValue(value, unit)
  const texts = [formatValue(Number(value.toPrecision(roundDigits)), unit), valueText(value)]
  return `≈${texts.find((text) => Math.abs(numberShownIn(text) - value) < halfStep) ?? finest}`
}

export function pointedLevelTexts(
  axis: ValueAxis,
  range: AxisRange,
  series: readonly ChartSeries[],
  valueTextAt: (index: number) => ValueText,
) {
  const indexes = series[0]?.points.map((_, index) => index) ?? []
  const steps = indexes.flatMap((index) =>
    Array.from({ length: sampledSteps }, (_, step) =>
      axisStepText(step + 1, sampledSteps, axis, range, valueTextAt(index)),
    ),
  )
  const values = series.flatMap(({ points }) =>
    points.flatMap((spread, index) =>
      spread === null ? [] : [spread.median, spread.max].map(valueTextAt(index)),
    ),
  )
  return [...steps, ...values]
}

type ReadingInput = {
  dot: PointedDot
  axis: ValueAxis
  range: AxisRange
  rows: number
  categories: readonly ChartCategory[]
  series: readonly ChartSeries[]
  valueTextAt: (index: number) => ValueText
}

export function pointedReadingOf({
  dot,
  axis,
  range,
  rows,
  categories,
  series,
  valueTextAt,
}: ReadingInput): PointedReading | null {
  const item = series[dot.group]
  const category = categories[dot.index]
  if (item === undefined || category === undefined) return null
  const row = Math.min(dot.row, rows)
  const valueText = valueTextAt(dot.index)
  const level = axisStepText(row, rows, axis, range, valueText)
  const place = { ...dot, row, style: item.style, scale: category.tick[0] ?? category.label }
  const spread = item.points[dot.index] ?? null
  if (spread === null) {
    return { ...place, level, mark: 'small', highestRow: 0, median: null, highest: null }
  }
  const rowOf = (value: number) => Math.max(dotRowsOf(value, axis.kind, range, rows), 1)
  const medianRow = rowOf(spread.median)
  const highestRow = Math.max(rowOf(spread.max), medianRow)
  const median = valueText(spread.median)
  const highest = valueText(spread.max)
  const column = { ...place, highestRow, median, highest: highest === median ? null : highest }
  if (row === medianRow) {
    return { ...column, level: median, mark: spread.median > 0 ? 'filled' : 'small' }
  }
  if (row < medianRow) return { ...column, level, mark: 'filled' }
  if (row > highestRow) return { ...column, level, mark: 'small' }
  return { ...column, level: row === highestRow ? highest : level, mark: 'ring' }
}
