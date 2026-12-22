import { listText } from '../format/listText.ts'
import type { ChartColumns } from './chartColumns.ts'
import type { ChartCategory, ChartSeries, ChartLook, ValueAxis } from './chartTypes.ts'

type Reading = { label: string; value: number }

const unitNames: Readonly<Record<ValueAxis['unit'], string>> = {
  ms: 'milliseconds',
  MB: 'megabytes',
  '%': 'percent',
  '×': 'times the first measured scale',
  count: 'count',
}

function readingsAt(series: readonly ChartSeries[], index: number): Reading[] {
  return series.flatMap(({ style, points }) => {
    const median = points[index]?.median
    return median === undefined ? [] : [{ label: style.label, value: median }]
  })
}

function lastIndexWithData(series: readonly ChartSeries[], categoryCount: number) {
  for (let index = categoryCount - 1; index >= 0; index -= 1) {
    if (readingsAt(series, index).length > 0) return index
  }
  return null
}

function extremesText(readings: readonly Reading[], format: (value: number) => string) {
  const sorted = readings.toSorted((left, right) => left.value - right.value)
  const lowest = sorted.at(0)
  const highest = sorted.at(-1)
  if (lowest === undefined || highest === undefined) return ''
  const lowText = format(lowest.value)
  const highText = format(highest.value)
  if (sorted.length === 1) return `${lowest.label} ${lowText}`
  if (lowText === highText) return `all ${sorted.length} libraries ${lowText}`
  const labelsPrinting = (text: string) =>
    listText(sorted.filter(({ value }) => format(value) === text).map(({ label }) => label))
  return `lowest ${labelsPrinting(lowText)} ${lowText}, highest ${labelsPrinting(highText)} ${highText}`
}

export function describeChart(
  title: string,
  axis: ValueAxis,
  categories: readonly ChartCategory[],
  series: readonly ChartSeries[],
  columns: ChartColumns,
  look: ChartLook = {},
) {
  const scaleNote = axis.kind === 'log' ? ', logarithmic axis' : ''
  const heading = `${title}, in ${unitNames[axis.unit]}${scaleNote}, ${series.length} ${series.length === 1 ? 'library' : 'libraries'}, one dot column per app scale`
  const index = lastIndexWithData(series, categories.length)
  const category = index === null ? undefined : categories[index]
  if (index === null || category === undefined) return `${heading}. No readings.`
  const format = columns(index).value
  const limits = look.limitLines === undefined ? '' : ` ${look.limitLines.summary}`
  const picking = categories.length > 1 ? ' Use the arrow keys to pick the app scale.' : ''
  return `${heading}. ${category.title}: ${extremesText(readingsAt(series, index), format)}.${limits}${picking}`
}
