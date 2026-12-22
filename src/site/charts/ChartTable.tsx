import type { Spread } from '../../analysis/spread.ts'
import type { AlignedColumn } from '../format/alignedFormat.ts'
import { Marker } from '../palette/Marker.tsx'
import { DataTable } from '../ui/DataTable.tsx'
import type { DataColumn } from '../ui/DataTable.tsx'
import { listsCategoriesAsRows } from './chartColumns.ts'
import type { ChartColumns } from './chartColumns.ts'
import type { ChartCategory, ChartSeries } from './chartTypes.ts'

type ChartTableProps = {
  caption: string
  categories: readonly ChartCategory[]
  series: readonly ChartSeries[]
  columns: ChartColumns
}

type CategoryRow = {
  category: ChartCategory
  index: number
}

const longestUnbrokenRange = 12

function RangeText({ range }: { range: string }) {
  const isUnbroken = range.length <= longestUnbrokenRange
  return (
    <span className={`block text-xs text-ink-muted ${isUnbroken ? '' : 'whitespace-normal'}`}>
      {isUnbroken ? range : range.replace(' ', '\u00a0')}
    </span>
  )
}

type SpreadCellProps = {
  spread: Spread | null
  format: AlignedColumn
}

function SpreadCell({ spread, format }: SpreadCellProps) {
  if (spread === null) return <span className="text-ink-muted">–</span>
  const text = format.spread(spread.median, spread.min, spread.max)
  return (
    <>
      <span className="block">{text.value}</span>
      {text.range === null ? null : <RangeText range={text.range} />}
    </>
  )
}

function SeriesName({ style }: ChartSeries) {
  return (
    <span className="inline-flex gap-2 whitespace-normal">
      <span className="flex h-5 shrink-0 items-center">
        <Marker slot={style} />
      </span>
      {style.label}
    </span>
  )
}

function columnsBySeries(
  categories: readonly ChartCategory[],
  columns: ChartColumns,
): DataColumn<ChartSeries>[] {
  return [
    { id: 'library', header: 'Library', cell: (item) => <SeriesName {...item} /> },
    ...categories.map((category, index): DataColumn<ChartSeries> => {
      const format = columns(index)
      const headerLines = category.tick.length > 0 ? category.tick : [category.label]
      return {
        id: category.title,
        align: 'end',
        header: headerLines.map((line) => (
          <span key={line} className="block">
            {line}
          </span>
        )),
        cell: ({ points }) => <SpreadCell spread={points[index] ?? null} format={format} />,
      }
    }),
  ]
}

function columnsByCategory(
  series: readonly ChartSeries[],
  columns: ChartColumns,
): DataColumn<CategoryRow>[] {
  return [
    { id: 'point', header: 'Point', cell: ({ category }) => category.label },
    ...series.map((item): DataColumn<CategoryRow> => ({
      id: item.style.technology,
      technology: item.style.technology,
      align: 'end',
      header: <SeriesName {...item} />,
      cell: ({ index }) => (
        <SpreadCell spread={item.points[index] ?? null} format={columns(index)} />
      ),
    })),
  ]
}

export function ChartTable({ caption, categories, series, columns }: ChartTableProps) {
  if (listsCategoriesAsRows(categories.length)) {
    return (
      <DataTable
        caption={caption}
        columns={columnsByCategory(series, columns)}
        rows={categories.map((category, index) => ({ category, index }))}
        rowKey={({ category }) => category.title}
      />
    )
  }
  return (
    <DataTable
      caption={caption}
      columns={columnsBySeries(categories, columns)}
      rows={series}
      rowKey={({ style }) => style.technology}
      rowTechnology={({ style }) => style.technology}
    />
  )
}
