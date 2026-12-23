import type { ReactNode } from 'react'
import type { StripCell, StripForm } from './dotStrip.ts'
import type { StripRulerProps } from './DotStrip.tsx'
import { DotStrip, StripRuler } from './DotStrip.tsx'

const rowColumnsLook = 'lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-x-6 lg:px-3'

const headerCellLook = 'border-b border-line-strong text-xs text-ink-muted'

type StripListProps<Row> = {
  caption: string
  rows: readonly Row[]
  rowTechnology: (row: Row) => string
  nameHeader: ReactNode
  ruler: StripRulerProps
  nameCell: (row: Row) => ReactNode
  cells: (row: Row) => readonly StripCell[]
  form?: StripForm
  speech: (row: Row) => string
  colorOf: (technology: string) => string
}

export function StripList<Row>({
  caption,
  rows,
  rowTechnology,
  nameHeader,
  ruler,
  nameCell,
  cells,
  form = 'path',
  speech,
  colorOf,
}: StripListProps<Row>) {
  return (
    <div>
      <div className={`hidden items-end ${rowColumnsLook}`}>
        <span aria-hidden="true" className={`py-2 ${headerCellLook}`}>
          {nameHeader}
        </span>
        <span className={`block ${headerCellLook}`}>
          <StripRuler {...ruler} />
        </span>
      </div>
      <ul
        aria-label={caption}
        className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)] lg:gap-0"
      >
        {rows.map((row) => {
          const technology = rowTechnology(row)
          return (
            <li
              key={technology}
              data-tech={technology}
              className={`min-w-0 space-y-1.5 text-sm lg:space-y-0 ${rowColumnsLook}`}
            >
              <div className="lg:space-y-1.25 lg:pt-2 lg:pb-1.75">{nameCell(row)}</div>
              <div className="grid min-w-0">
                <DotStrip
                  cells={cells(row)}
                  form={form}
                  guides={ruler.guides}
                  color={colorOf(technology)}
                />
                <p className="sr-only">{speech(row)}</p>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
