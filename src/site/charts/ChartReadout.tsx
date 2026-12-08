import type { AlignedColumn } from '../format/alignedFormat.ts'
import { Marker } from '../palette/Marker.tsx'
import { Readout } from '../ui/Readout.tsx'
import type { ChartColumns } from './chartColumns.ts'
import type { ChartCategory, ChartSeries } from './chartTypes.ts'

type ChartReadoutProps = {
  id: string
  label: string
  category: ChartCategory | undefined
  series: readonly ChartSeries[]
  columns: ChartColumns
  index: number
  isLive: boolean
  valueNote?: string
}

type ReadoutRowProps = {
  item: ChartSeries
  index: number
  format: AlignedColumn
  lines: number
}

const lineHeightRem = 1.5

function rowLineCounts(series: readonly ChartSeries[], columns: ChartColumns) {
  return series.map(({ points }) => {
    const hasRange = points.some((spread, index) => {
      if (spread === null) return false
      return columns(index).spread(spread.median, spread.min, spread.max).range !== null
    })
    return hasRange ? 2 : 1
  })
}

function missingText({ finishedFrom }: ChartSeries, index: number) {
  return finishedFrom !== undefined && index >= finishedFrom ? 'finished' : 'no reading'
}

function ReadoutValue({ item, index, format }: Omit<ReadoutRowProps, 'lines'>) {
  const spread = item.points[index] ?? null
  if (spread === null) {
    return <span className="text-right text-ink-muted">{missingText(item, index)}</span>
  }
  const text = format.spread(spread.median, spread.min, spread.max)
  return (
    <span className="text-right">
      <span className="block font-medium">{text.value}</span>
      {text.range === null ? null : (
        <span className="block text-xs leading-6 text-ink-muted">{text.range}</span>
      )}
    </span>
  )
}

function ReadoutRow({ item, index, format, lines }: ReadoutRowProps) {
  return (
    <li
      data-tech={item.style.technology}
      className="col-span-3 grid grid-cols-subgrid items-start"
      style={{ minHeight: `${lines * lineHeightRem}rem` }}
    >
      <span className="flex h-6 items-center">
        <Marker slot={item.style} />
      </span>
      <span className="break-words">{item.style.label}</span>
      <ReadoutValue item={item} index={index} format={format} />
    </li>
  )
}

export function ChartReadout({
  id,
  label,
  category,
  series,
  columns,
  index,
  isLive,
  valueNote = 'median · runs',
}: ChartReadoutProps) {
  const lineCounts = rowLineCounts(series, columns)
  const format = columns(index)
  const titleLines = 1
  const lines = titleLines + lineCounts.reduce((total, count) => total + count, 0)
  return (
    <Readout id={id} lines={lines} label={label} isLive={isLive}>
      <p className="flex items-baseline justify-between gap-3">
        <span className="truncate font-medium">
          {category === undefined ? 'No point selected' : category.label}
        </span>
        <span className="shrink-0 text-xs text-ink-muted">{valueNote}</span>
      </p>
      <ul className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2">
        {series.map((item, row) => (
          <ReadoutRow
            key={item.style.technology}
            item={item}
            index={index}
            format={format}
            lines={lineCounts[row] ?? 1}
          />
        ))}
      </ul>
    </Readout>
  )
}
