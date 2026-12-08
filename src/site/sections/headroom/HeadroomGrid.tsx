import type { KeyboardEvent, PointerEvent } from 'react'
import type { HeadroomCell } from '../../../analysis/scaleVerdicts.ts'
import { Marker } from '../../palette/Marker.tsx'
import type { Palette, TechnologyStyle } from '../../palette/palette.ts'
import type { GridPosition } from '../../ui/rovingGrid.ts'
import { useScrubGesture } from '../../ui/useScrubGesture.ts'
import { BandGlyph } from './BandChip.tsx'
import { bandChipStyle, bandTexts } from './headroomBands.ts'
import type { HeadroomFormats, HeadroomRow } from './headroomDetails.ts'
import { cellDomId, lostShareText, readoutRows, spokenRows } from './headroomDetails.ts'

function CellMarks({ cell }: { cell: HeadroomCell }) {
  const lost = lostShareText(cell)
  return (
    <span className="inline-flex min-h-2.75 items-center gap-1 text-[0.6875rem] font-medium tracking-tight whitespace-nowrap">
      {lost === null ? null : (
        <span>
          {lost}
          <span className="sr-only sm:not-sr-only"> lost</span>
        </span>
      )}
      {cell.isBandUncertain ? <span>≈</span> : null}
      {cell.endLoadRunCount === 1 ? <span>1 run</span> : null}
    </span>
  )
}

function CellFace({ cell }: { cell: HeadroomCell }) {
  return (
    <>
      <span className="inline-flex items-center gap-0.5 text-[0.8125rem] font-semibold">
        {cell.band === null ? (
          '–'
        ) : (
          <>
            <BandGlyph band={cell.band} isTimedOut={cell.isTimedOut} className="size-2.5" />
            {bandTexts[cell.band].short}
          </>
        )}
      </span>
      {cell.band === null ? (
        <span className="min-h-2.75 text-[0.6875rem] font-medium tracking-tight whitespace-nowrap">
          no load
        </span>
      ) : (
        <CellMarks cell={cell} />
      )}
    </>
  )
}

function EmptyCell() {
  return (
    <span className="grid h-11 place-items-center rounded-md hatched text-ink-muted ring-1 ring-line ring-inset">
      <span aria-hidden="true">–</span>
      <span className="sr-only">no runs</span>
    </span>
  )
}

type GridRowProps = {
  row: HeadroomRow
  rowIndex: number
  style: TechnologyStyle
  tabStop: GridPosition | null
  selected: GridPosition | null
  formats: HeadroomFormats
  idPrefix: string
  onSelect: (position: GridPosition) => void
  onScrubbingChange: (isScrubbing: boolean) => void
  onStepKey: (event: KeyboardEvent<HTMLButtonElement>, from: GridPosition) => void
}

function isAt(position: GridPosition | null, row: number, column: number) {
  return position?.row === row && position.column === column
}

function columnUnder(event: PointerEvent<HTMLTableRowElement>) {
  const row = event.currentTarget
  const bounds = row.getBoundingClientRect()
  const hit = document.elementFromPoint(event.clientX, bounds.top + bounds.height / 2)
  const cell = hit?.closest<HTMLElement>('[data-headroom-column]')
  if (cell === null || cell === undefined || !row.contains(cell)) return null
  return Number(cell.dataset.headroomColumn)
}

function GridRow({
  row,
  rowIndex,
  style,
  tabStop,
  selected,
  formats,
  idPrefix,
  onSelect,
  onScrubbingChange,
  onStepKey,
}: GridRowProps) {
  const scrubHandlers = useScrubGesture<HTMLTableRowElement>({
    onScrub: (event) => {
      const column = columnUnder(event)
      if (column === null || row.points[column] === null || isAt(selected, rowIndex, column)) return
      onSelect({ row: rowIndex, column })
    },
    onScrubbingChange,
    mouseScrubsOnPress: true,
  })

  const { label } = style
  return (
    <tr data-tech={row.verdict.technology} {...scrubHandlers}>
      <th scope="row" className="px-1 text-left font-medium">
        <span className="flex items-center gap-1.5 text-sm leading-tight">
          <Marker slot={style} />
          <span className="min-w-0 break-words">{label}</span>
        </span>
      </th>
      {row.points.map((point, column) => {
        const position = { row: rowIndex, column }
        const isSelected = isAt(selected, rowIndex, column)
        return (
          <td key={column} className="p-0">
            {point === null ? (
              <EmptyCell />
            ) : (
              <button
                id={cellDomId(idPrefix, position)}
                type="button"
                data-headroom-column={column}
                tabIndex={isAt(tabStop, rowIndex, column) ? 0 : -1}
                aria-pressed={isSelected}
                onClick={() => {
                  if (!isSelected) onSelect(position)
                }}
                onKeyDown={(event) => onStepKey(event, position)}
                className={`flex h-11 w-full cursor-pointer touch-pan-y flex-col items-center justify-center gap-1 rounded-md border leading-none select-none aria-pressed:relative aria-pressed:z-1 aria-pressed:ring-2 aria-pressed:ring-ink aria-pressed:ring-offset-2 aria-pressed:ring-offset-surface ${point.cell.band === null ? 'border-line-strong text-ink-muted' : 'border-ink/15'}`}
                style={point.cell.band === null ? undefined : bandChipStyle(point.cell.band)}
              >
                <span className="sr-only">{`${label}, scale ${point.cell.scale}: `}</span>
                <CellFace cell={point.cell} />
                <span className="sr-only">{`. ${spokenRows(readoutRows(point, formats))}`}</span>
              </button>
            )}
          </td>
        )
      })}
    </tr>
  )
}

type HeadroomGridProps = {
  rows: readonly HeadroomRow[]
  scales: readonly number[]
  palette: Palette
  tabStop: GridPosition | null
  selected: GridPosition | null
  formats: HeadroomFormats
  idPrefix: string
  caption: string
  onSelect: (position: GridPosition) => void
  onScrubbingChange: (isScrubbing: boolean) => void
  onStepKey: (event: KeyboardEvent<HTMLButtonElement>, from: GridPosition) => void
}

export function HeadroomGrid({ rows, scales, palette, caption, ...rowProps }: HeadroomGridProps) {
  return (
    <table className="-mx-1 w-[calc(100%+0.5rem)] table-fixed border-separate border-spacing-1">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th
            scope="col"
            className="w-[36%] px-1 text-left align-bottom text-xs font-medium text-ink-muted"
          >
            Library
          </th>
          {scales.map((scale) => (
            <th
              key={scale}
              scope="col"
              className="px-0.5 text-center align-bottom text-[0.6875rem] font-medium whitespace-nowrap sm:text-xs"
            >
              <span className="text-ink-muted">Scale </span>
              {scale}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, rowIndex) => (
          <GridRow
            key={row.verdict.technology}
            row={row}
            rowIndex={rowIndex}
            style={palette.of(row.verdict.technology)}
            {...rowProps}
          />
        ))}
      </tbody>
    </table>
  )
}
