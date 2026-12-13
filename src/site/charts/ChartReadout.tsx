import type { CSSProperties } from 'react'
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
  stackedLines: number
}

function stackedLineCounts(series: readonly ChartSeries[], columns: ChartColumns) {
  return series.map(({ points }) => {
    const hasRange = points.some((spread, index) => {
      if (spread === null) return false
      return columns(index).spread(spread.median, spread.min, spread.max).range !== null
    })
    return hasRange ? 2 : 1
  })
}

function stackedLinesStyle(lines: number): CSSProperties {
  const variables: Record<string, number> = { '--stacked-lines': lines }
  return variables
}

function missingText({ finishedFrom }: ChartSeries, index: number) {
  return finishedFrom !== undefined && index >= finishedFrom ? 'finished' : 'no reading'
}

function ReadoutValues({ item, index, format }: Omit<ReadoutRowProps, 'stackedLines'>) {
  const spread = item.points[index] ?? null
  if (spread === null) {
    return <span className="text-right text-ink-muted">{missingText(item, index)}</span>
  }
  const text = format.spread(spread.median, spread.min, spread.max)
  return (
    <>
      <span className="text-right font-bold">{text.value}</span>
      {text.range === null ? null : (
        <span className="col-span-2 col-start-2 text-right text-xs leading-6 text-ink-muted @sm:col-span-1 @sm:col-start-auto @sm:text-left">
          {text.range}
        </span>
      )}
    </>
  )
}

function ReadoutRow({ item, index, format, stackedLines }: ReadoutRowProps) {
  return (
    <li
      data-tech={item.style.technology}
      className="col-span-full grid min-h-[calc(var(--stacked-lines)*1.5rem)] grid-cols-subgrid content-start @sm:min-h-6"
      style={stackedLinesStyle(stackedLines)}
    >
      <span className="flex h-6 items-center">
        <Marker slot={item.style} />
      </span>
      <span className="break-words text-ink-muted">
        {item.style.label}
        <span aria-hidden="true">:</span>
      </span>
      <ReadoutValues item={item} index={index} format={format} />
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
  const lineCounts = stackedLineCounts(series, columns)
  const format = columns(index)
  const titleLines = 1
  return (
    <Readout id={id} lines={titleLines + series.length} label={label} isLive={isLive}>
      <div className="@container">
        <p className="flex items-baseline justify-between gap-3">
          <span className="truncate font-bold">
            {category === undefined ? 'No point selected' : category.label}
          </span>
          <span className="hidden shrink-0 text-xs text-ink-muted @2xs:inline">{valueNote}</span>
        </p>
        <ul className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 @sm:grid-cols-[auto_minmax(0,auto)_auto_auto] @sm:justify-start @sm:gap-x-3">
          {series.map((item, row) => (
            <ReadoutRow
              key={item.style.technology}
              item={item}
              index={index}
              format={format}
              stackedLines={lineCounts[row] ?? 1}
            />
          ))}
        </ul>
      </div>
    </Readout>
  )
}
