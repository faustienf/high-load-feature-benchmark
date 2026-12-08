import type { ChartColumns } from './chartColumns.ts'
import type { ChartCategory, ChartSeries, ValueAxis } from './chartTypes.ts'

type Reading = { label: string; value: number }

const unitNames: Readonly<Record<ValueAxis['unit'], string>> = {
  ms: 'milliseconds',
  MB: 'megabytes',
  '%': 'percent',
  '×': 'times the baseline',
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
  const lowText = `${lowest.label} ${format(lowest.value)}`
  if (sorted.length === 1) return lowText
  return `lowest ${lowText}, highest ${highest.label} ${format(highest.value)}`
}

export function describeLineChart(
  title: string,
  axis: ValueAxis,
  categories: readonly ChartCategory[],
  series: readonly ChartSeries[],
  columns: ChartColumns,
) {
  const scaleNote = axis.kind === 'log' ? ', logarithmic axis' : ''
  const heading = `${title}, in ${unitNames[axis.unit]}${scaleNote}, ${series.length} ${series.length === 1 ? 'library' : 'libraries'}`
  const index = lastIndexWithData(series, categories.length)
  const category = index === null ? undefined : categories[index]
  if (index === null || category === undefined) return `${heading}. No data.`
  const format = columns(index).value
  return `${heading}. ${category.title}: ${extremesText(readingsAt(series, index), format)}. Use the arrow keys to move between points.`
}
