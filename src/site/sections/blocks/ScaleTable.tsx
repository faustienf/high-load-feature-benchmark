import type { ReactNode } from 'react'
import { DataTable } from '../../ui/DataTable.tsx'
import type { DataColumn } from '../../ui/DataTable.tsx'

const nameColumnRem = 10

export const wideNameColumnRem = 15

const leastScaleColumnRem = 8

const oneScaleColumnRem = 28

type ScaleTableProps<Row> = {
  caption: string
  scales: readonly number[]
  rows: readonly Row[]
  rowKey: (row: Row) => string
  rowTechnology: (row: Row) => string
  nameHeader: ReactNode
  nameWidthRem?: number
  nameCell: (row: Row) => ReactNode
  scaleCell: (row: Row, scale: number) => ReactNode
  columnHeader?: (scale: number) => ReactNode
}

function scaleHeader(scale: number) {
  return `Scale ${scale}`
}

function remText(rem: number) {
  return `${rem}rem`
}

function tableWidth(nameRem: number, scaleCount: number) {
  if (scaleCount === 1) return `min(100%, ${remText(nameRem + oneScaleColumnRem)})`
  return `max(100%, ${remText(nameRem + scaleCount * leastScaleColumnRem)})`
}

export function ScaleTable<Row>({
  caption,
  scales,
  rows,
  rowKey,
  rowTechnology,
  nameHeader,
  nameWidthRem = nameColumnRem,
  nameCell,
  scaleCell,
  columnHeader = scaleHeader,
}: ScaleTableProps<Row>) {
  const scaleColumns = scales.map((scale): DataColumn<Row> => ({
    id: `scale-${scale}`,
    header: columnHeader(scale),
    align: 'end',
    cell: (row) => <div className="space-y-1 whitespace-normal">{scaleCell(row, scale)}</div>,
  }))
  return (
    <div className="hidden lg:block">
      <DataTable
        caption={caption}
        columns={[
          {
            id: 'name',
            header: nameHeader,
            width: remText(nameWidthRem),
            cell: (row) => <div className="space-y-0.5 whitespace-normal">{nameCell(row)}</div>,
          },
          ...scaleColumns,
        ]}
        rows={rows}
        rowKey={rowKey}
        rowTechnology={rowTechnology}
        width={tableWidth(nameWidthRem, scales.length)}
        highlightsHoveredRow={false}
      />
    </div>
  )
}
