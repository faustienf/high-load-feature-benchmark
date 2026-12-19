import type { ReactNode } from 'react'
import { DataTable } from '../../ui/DataTable.tsx'
import type { DataColumn } from '../../ui/DataTable.tsx'

const nameColumnRem = 10

const leastScaleColumnRem = 8

const summaryColumnRem = 12

const oneScaleColumnRem = 28

export type ScaleTableSummary<Row> = {
  header: ReactNode
  cell: (row: Row) => ReactNode
  align: 'start' | 'end'
}

type ScaleTableProps<Row> = {
  caption: string
  scales: readonly number[]
  rows: readonly Row[]
  rowKey: (row: Row) => string
  rowTechnology: (row: Row) => string
  nameHeader: string
  nameCell: (row: Row) => ReactNode
  scaleCell: (row: Row, scale: number) => ReactNode
  columnHeader?: (scale: number) => ReactNode
  summary?: ScaleTableSummary<Row>
}

function scaleHeader(scale: number) {
  return `Scale ${scale}`
}

function remText(rem: number) {
  return `${rem}rem`
}

function tableWidth(scaleCount: number, hasSummary: boolean) {
  const summary = hasSummary ? summaryColumnRem : 0
  if (scaleCount === 1) return `min(100%, ${remText(nameColumnRem + oneScaleColumnRem + summary)})`
  return `max(100%, ${remText(nameColumnRem + scaleCount * leastScaleColumnRem + summary)})`
}

export function ScaleTable<Row>({
  caption,
  scales,
  rows,
  rowKey,
  rowTechnology,
  nameHeader,
  nameCell,
  scaleCell,
  columnHeader = scaleHeader,
  summary,
}: ScaleTableProps<Row>) {
  const scaleColumns = scales.map((scale): DataColumn<Row> => ({
    id: `scale-${scale}`,
    header: columnHeader(scale),
    align: 'end',
    cell: (row) => <div className="space-y-1 whitespace-normal">{scaleCell(row, scale)}</div>,
  }))
  const summaryColumns: DataColumn<Row>[] =
    summary === undefined
      ? []
      : [
          {
            id: 'summary',
            header: summary.header,
            align: summary.align,
            width: remText(summaryColumnRem),
            cell: (row) => <div className="whitespace-normal">{summary.cell(row)}</div>,
          },
        ]
  return (
    <div className="hidden lg:block">
      <DataTable
        caption={caption}
        columns={[
          {
            id: 'name',
            header: nameHeader,
            width: remText(nameColumnRem),
            cell: (row) => <div className="space-y-0.5 whitespace-normal">{nameCell(row)}</div>,
          },
          ...scaleColumns,
          ...summaryColumns,
        ]}
        rows={rows}
        rowKey={rowKey}
        rowTechnology={rowTechnology}
        width={tableWidth(scales.length, summary !== undefined)}
        highlightsHoveredRow={false}
      />
    </div>
  )
}
