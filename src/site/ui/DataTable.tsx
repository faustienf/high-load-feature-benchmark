import type { ReactNode } from 'react'
import { edgeAttributes, useScrollEdges } from './useScrollEdges.ts'

export type DataColumn<Row> = {
  id: string
  header: ReactNode
  cell: (row: Row) => ReactNode
  technology?: string
  align?: 'start' | 'end'
  width?: string
}

type DataTableProps<Row> = {
  caption: string
  columns: readonly DataColumn<Row>[]
  rows: readonly Row[]
  rowKey: (row: Row) => string
  rowTechnology?: (row: Row) => string | undefined
  width?: string
  highlightsHoveredRow?: boolean
}

const fixedLayoutLook = 'table-fixed [&_tbody_th]:align-top [&_td]:align-top'

function alignClass(align: DataColumn<unknown>['align']) {
  return align === 'end' ? 'text-right' : 'text-left'
}

function ColumnHeader<Row>({ column }: { column: DataColumn<Row> }) {
  return (
    <th
      scope="col"
      data-tech={column.technology}
      className={`bg-[linear-gradient(var(--color-line-strong),var(--color-line-strong))] bg-size-[calc(100%-1.5rem)_1px] bg-bottom bg-no-repeat px-3 py-2 align-bottom text-xs font-normal whitespace-nowrap text-ink-muted ${alignClass(column.align)}`}
    >
      {column.header}
    </th>
  )
}

type DataRowProps<Row> = {
  row: Row
  rowHeader: DataColumn<Row> | undefined
  valueColumns: readonly DataColumn<Row>[]
  technology: string | undefined
  highlightsHoveredRow: boolean
}

const hoveredRowLook = 'hover:bg-surface-raised hover:[&>:first-child]:bg-surface-raised'

function DataRow<Row>({
  row,
  rowHeader,
  valueColumns,
  technology,
  highlightsHoveredRow,
}: DataRowProps<Row>) {
  const headerCell =
    rowHeader === undefined ? null : (
      <th
        scope="row"
        className={`px-3 py-2 font-normal whitespace-nowrap ${alignClass(rowHeader.align)}`}
      >
        {rowHeader.cell(row)}
      </th>
    )
  const valueCells = valueColumns.map((column) => (
    <td
      key={column.id}
      data-tech={column.technology}
      className={`px-3 py-2 whitespace-nowrap ${alignClass(column.align)}`}
    >
      {column.cell(row)}
    </td>
  ))
  return (
    <tr data-tech={technology} className={highlightsHoveredRow ? hoveredRowLook : undefined}>
      {headerCell}
      {valueCells}
    </tr>
  )
}

export function DataTable<Row>({
  caption,
  columns,
  rows,
  rowKey,
  rowTechnology,
  width,
  highlightsHoveredRow = true,
}: DataTableProps<Row>) {
  const [rowHeader, ...valueColumns] = columns
  const { ref, edges } = useScrollEdges<HTMLDivElement>()
  const isScrollable = edges.hasBefore || edges.hasAfter
  const headerCells = columns.map((column) => <ColumnHeader key={column.id} column={column} />)
  const bodyRows = rows.map((row) => (
    <DataRow
      key={rowKey(row)}
      row={row}
      rowHeader={rowHeader}
      valueColumns={valueColumns}
      technology={rowTechnology?.(row)}
      highlightsHoveredRow={highlightsHoveredRow}
    />
  ))
  return (
    <div className="has-[>[role=region]:focus-visible]:outline-2 has-[>[role=region]:focus-visible]:outline-offset-2 has-[>[role=region]:focus-visible]:outline-focus">
      <div
        ref={ref}
        data-scroll-lane
        {...edgeAttributes(edges)}
        role={isScrollable ? 'region' : undefined}
        aria-label={isScrollable ? caption : undefined}
        tabIndex={isScrollable ? 0 : undefined}
        className="group/scroller relative overflow-x-auto overscroll-x-contain fade-edges-x focus-visible:outline-none data-after:[--fade-end:1.5rem]"
      >
        <table
          className={`border-collapse text-sm [&_tr>:first-child]:sticky [&_tr>:first-child]:left-0 [&_tr>:first-child]:z-1 [&_tr>:first-child]:bg-surface group-data-before/scroller:[&_tr>:first-child]:shadow-[1px_0_0_var(--color-line-strong)] ${width === undefined ? 'w-full' : fixedLayoutLook}`}
          style={width === undefined ? undefined : { width }}
        >
          <caption className="sr-only">{caption}</caption>
          {width === undefined ? null : (
            <colgroup>
              {columns.map((column) => (
                <col key={column.id} style={{ width: column.width }} />
              ))}
            </colgroup>
          )}
          <thead>
            <tr>{headerCells}</tr>
          </thead>
          <tbody>{bodyRows}</tbody>
        </table>
      </div>
    </div>
  )
}
