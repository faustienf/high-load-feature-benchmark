import type { ReactNode } from 'react'

type ScaleCardsProps<Row> = {
  caption: string
  rows: readonly Row[]
  rowKey: (row: Row) => string
  rowTechnology: (row: Row) => string
  name: (row: Row) => ReactNode
  headline?: (row: Row) => ReactNode
  visual?: (row: Row) => ReactNode
  body: (row: Row) => ReactNode
}

export function ScaleCards<Row>({
  caption,
  rows,
  rowKey,
  rowTechnology,
  name,
  headline,
  visual,
  body,
}: ScaleCardsProps<Row>) {
  return (
    <ul aria-label={caption} className="grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:hidden">
      {rows.map((row) => (
        <li
          key={rowKey(row)}
          data-tech={rowTechnology(row)}
          className="min-w-0 space-y-1.5 text-sm"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="min-w-0">{name(row)}</span>
            {headline === undefined ? null : <span>{headline(row)}</span>}
          </div>
          {visual?.(row)}
          {body(row)}
        </li>
      ))}
    </ul>
  )
}
