import type { ReactNode } from 'react'
import { edgeAttributes, useScrollEdges } from './useScrollEdges.ts'

export type DataColumn<Row> = {
  id: string
  header: ReactNode
  cell: (row: Row) => ReactNode
  technology?: string
  align?: 'start' | 'end'
}

type DataTableProps<Row> = {
  caption: string
  columns: readonly DataColumn<Row>[]
  rows: readonly Row[]
  rowKey: (row: Row) => string
  rowTechnology?: (row: Row) => string | undefined
}

function alignClass(align: DataColumn<unknown>['align']) {
  return align === 'end' ? 'text-right' : 'text-left'
}

function ColumnHeader<Row>({ column }: { column: DataColumn<Row> }) {
  return (
    <th
      scope="col"
      data-tech={column.technology}
      className={`px-3 py-2 align-bottom text-xs font-medium whitespace-nowrap text-ink-muted ${alignClass(column.align)}`}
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
}

function DataRow<Row>({ row, rowHeader, valueColumns, technology }: DataRowProps<Row>) {
  const headerCell =
    rowHeader === undefined ? null : (
      <th
        scope="row"
        className={`px-3 py-2 font-medium whitespace-nowrap ${alignClass(rowHeader.align)}`}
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
    <tr data-tech={technology} className="border-b border-line last:border-b-0">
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
    />
  ))
  return (
    <div className="relative rounded-lg border border-line has-[>[role=region]:focus-visible]:outline-2 has-[>[role=region]:focus-visible]:outline-offset-2 has-[>[role=region]:focus-visible]:outline-focus">
      <div
        ref={ref}
        data-scroll-lane
        {...edgeAttributes(edges)}
        role={isScrollable ? 'region' : undefined}
        aria-label={isScrollable ? caption : undefined}
        tabIndex={isScrollable ? 0 : undefined}
        className="group/scroller relative overflow-x-auto overscroll-x-contain rounded-lg focus-visible:outline-none"
      >
        <table className="w-full border-collapse text-sm [&_tr>:first-child]:sticky [&_tr>:first-child]:left-0 [&_tr>:first-child]:z-1 [&_tr>:first-child]:bg-surface [&_tr>:first-child]:shadow-[1px_0_0_var(--color-line)] group-data-before/scroller:[&_tr>:first-child]:shadow-[1px_0_0_var(--color-line),8px_0_10px_-6px_var(--color-scrim)]">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-line">{headerCells}</tr>
          </thead>
          <tbody>{bodyRows}</tbody>
        </table>
      </div>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 right-0 w-4 rounded-r-lg shadow-[inset_-12px_0_10px_-10px_var(--color-scrim)] motion-safe:transition-opacity ${edges.hasAfter ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  )
}
