import type { Spread } from '../../../analysis/spread.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { Palette } from '../../palette/palette.ts'
import { shareOfLargest } from '../../ui/meterStyle.ts'
import { HowToRead } from '../HowToRead.tsx'
import { MethodLink } from '../MethodLink.tsx'
import { isMeasuredAtAnyScale } from '../metricCharts/scalePoints.ts'
import type { ArrowPart } from '../blocks/ArrowLine.tsx'
import { ArrowLine } from '../blocks/ArrowLine.tsx'
import type { AppUpdateCell, AppUpdateRow, ColumnAt } from './appUpdates.ts'
import {
  appUpdateColumnsOf,
  appUpdateRowsOf,
  eventWindowText,
  largestUpdateMs,
  looseRunsNotes,
  noReadingNotes,
  noRunsNotes,
  readingText,
} from './appUpdates.ts'
import type { ScaleColumns } from '../blocks/scaleDetails.ts'
import { everyColumnOf } from '../blocks/scaleDetails.ts'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import { missingLook, noteLook } from '../blocks/blockLooks.ts'
import { captionScalesText, noReadingText, scaleSpanText } from '../blocks/blockText.ts'
import { cardsOnlyLook, Legend, LegendItem } from '../blocks/Legend.tsx'
import { ScaleCards } from '../blocks/ScaleCards.tsx'
import { ScaleTable } from '../blocks/ScaleTable.tsx'
import { ShareBar } from '../blocks/ShareBar.tsx'

const featureFill = 'var(--color-ink-muted)'

const updateBarLook = 'h-1.5 w-full forced-color-adjust-none'

const updatePairLook = 'h-3.5 w-full forced-color-adjust-none'

function shareOf(reading: Spread | null, largest: number) {
  return reading === null ? null : shareOfLargest(reading.median, largest)
}

function cellAt(row: AppUpdateRow, scale: number): AppUpdateCell {
  return row.cells.find((cell) => cell.scale === scale) ?? { scale, app: null, board: null }
}

function ColorTick({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-3 w-0.5 shrink-0 self-center align-middle forced-color-adjust-none"
      style={{ backgroundColor: color }}
    />
  )
}

type UpdateCellProps = {
  cell: AppUpdateCell
  column: ReturnType<ColumnAt>
  largest: number
  color: string
}

function UpdateCell({ cell, column, largest, color }: UpdateCellProps) {
  const { app, board } = cell
  if (app === null && board === null) {
    return (
      <>
        <p className={missingLook}>{noReadingText}</p>
        <ShareBar share={null} color={color} className={updatePairLook} />
      </>
    )
  }
  return (
    <>
      <p className="flex flex-row-reverse flex-wrap items-baseline justify-between gap-x-2">
        <span className={`inline-flex items-baseline gap-1.5 ${app === null ? missingLook : ''}`}>
          <ColorTick color={featureFill} />
          <span className="sr-only">feature update: </span>
          {readingText(app, column)}
        </span>
        <span
          className={`inline-flex items-baseline gap-1.5 text-xs ${board === null ? missingLook : 'text-ink-muted'}`}
        >
          <ColorTick color={color} />
          <span className="sr-only">, board update: </span>
          {readingText(board, column)}
        </span>
      </p>
      <div className="space-y-0.5">
        <ShareBar
          share={shareOf(board, largest)}
          color={color}
          showsAnyValue
          className={updateBarLook}
        />
        <ShareBar
          share={shareOf(app, largest)}
          color={featureFill}
          track="transparent"
          showsAnyValue
          className={updateBarLook}
        />
      </div>
    </>
  )
}

function arrowParts(
  row: AppUpdateRow,
  columnAt: ColumnAt,
  read: (cell: AppUpdateCell) => Spread | null,
): ArrowPart[] {
  return row.cells.map((cell) => {
    const reading = read(cell)
    const column = columnAt(cell.scale)
    return {
      scale: cell.scale,
      value: reading === null ? null : { number: column.number(reading.median), unit: column.unit },
    }
  })
}

type UpdateCardLinesProps = {
  row: AppUpdateRow
  columnAt: ColumnAt
  color: string
}

function UpdateCardLines({ row, columnAt, color }: UpdateCardLinesProps) {
  return (
    <div className="space-y-0.5 text-[0.8125rem]">
      <ArrowLine
        lead={
          <>
            <ColorTick color={featureFill} />
            <span className="sr-only">feature update:</span>
          </>
        }
        parts={arrowParts(row, columnAt, ({ app }) => app)}
        missingText={noReadingText}
      />
      <ArrowLine
        lead={
          <>
            <ColorTick color={color} />
            <span className="sr-only">board update:</span>
          </>
        }
        parts={arrowParts(row, columnAt, ({ board }) => board)}
        missingText={noReadingText}
      />
    </div>
  )
}

function UpdatesLegend({ scales }: { scales: readonly number[] }) {
  return (
    <Legend>
      <LegendItem mark={<ColorTick color={featureFill} />}>feature update</LegendItem>
      <LegendItem>library color: board update</LegendItem>
      {scales.length > 1 ? (
        <LegendItem className={cardsOnlyLook}>{scaleSpanText(scales)}</LegendItem>
      ) : null}
      <LegendItem>ms · lower is better ↓</LegendItem>
    </Legend>
  )
}

type HowToReadProps = {
  windowText: string
  isMultiScale: boolean
}

function AppUpdatesHowToRead({ windowText, isMultiScale }: HowToReadProps) {
  return (
    <HowToRead method="event-time">
      <p>
        Besides the live board, the app holds <MethodLink to="app-scales">features</MethodLink> in
        the same store: counters and requests that hidden components read. A feature update is a
        feature counter changing or a feature request starting or finishing; the board shows none of
        it. A board update is a score, a presence change, a follow, a selection, the leaderboard,
        the clock or the unread badge (filter and sort changes are timed on their own); it is the
        Event time of Key metrics.
        {isMultiScale ? ' Each app scale adds as many features again.' : null}
      </p>
      <p>
        Each update is timed on the main thread from its dispatch to the end of the React commit it
        causes, over the first {windowText} of the ramp. Each value is the median of the counted
        runs at that app scale. A table cell prints the board update at the left after a square in
        the library’s color and the feature update at the right after a gray one, over their bars in
        the same colors, the board update’s first. Every bar of the block shares one scale, the
        largest median of any library
        {isMultiScale ? ' at any scale' : ''} in this scenario. On a narrow screen each card lists
        the feature update after a gray square and the board update after a square in the library’s
        color{isMultiScale ? ', from the first scale to the last' : ''}.
      </p>
      <p>
        Every library renders the same feature components for a feature update, so the cheapest
        library{isMultiScale ? ' at a scale' : ''} shows at most how much of it is shared React
        work; what a library spends beyond it is its own: notifying subscribers, running the board’s
        selectors, comparing values. A gray bar as long as the colored one means a feature update,
        which the board does not show, costs about as much as a board update. A run that did not
        deliver every event of the first {windowText} has no reading; the median takes the runs that
        have one.
      </p>
    </HowToRead>
  )
}

type AppUpdatesProps = {
  grid: StatsByScale
  visibleTechnologies: readonly string[]
  palette: Palette
  measured: readonly ScaleColumns[]
}

export function AppUpdates({ grid, visibleTechnologies, palette, measured }: AppUpdatesProps) {
  if (!isMeasuredAtAnyScale(grid, (stats) => stats.appEventTimeMs)) return null
  const nameOf = (technology: string) => palette.of(technology).label
  const scales = grid.scales
  const isMultiScale = scales.length > 1
  const rows = appUpdateRowsOf(grid, visibleTechnologies)
  const columnAt = appUpdateColumnsOf(grid)
  const windowText = eventWindowText(everyColumnOf(measured))
  const largest = largestUpdateMs(grid)
  const hasReading = rows.some(({ cells }) => cells.some(({ app }) => app !== null))
  const notes = [
    ...looseRunsNotes(rows, nameOf, columnAt, scales),
    ...noReadingNotes(rows, grid, nameOf, windowText),
    ...noRunsNotes(grid, visibleTechnologies, nameOf),
  ]
  const caption = `Feature update and board update per library ${captionScalesText(scales)}`
  return (
    <ResultsBlock
      title="Feature updates"
      lead={
        <>
          One update of state the board never shows, next to one board update;{' '}
          <MethodLink to="repeats">medians of the counted runs</MethodLink>.
        </>
      }
    >
      {rows.length === 0 ? null : (
        <>
          {hasReading ? <UpdatesLegend scales={scales} /> : null}
          <ScaleTable
            caption={caption}
            scales={scales}
            rows={rows}
            rowKey={({ technology }) => technology}
            rowTechnology={({ technology }) => technology}
            nameHeader="Library"
            nameCell={({ technology }) => <LibraryName technology={technology} />}
            scaleCell={(row, scale) => (
              <UpdateCell
                cell={cellAt(row, scale)}
                column={columnAt(scale)}
                largest={largest}
                color={palette.of(row.technology).color}
              />
            )}
          />
          <ScaleCards
            caption={caption}
            rows={rows}
            rowKey={({ technology }) => technology}
            rowTechnology={({ technology }) => technology}
            name={({ technology }) => <LibraryName technology={technology} />}
            body={(row) => (
              <UpdateCardLines
                row={row}
                columnAt={columnAt}
                color={palette.of(row.technology).color}
              />
            )}
          />
        </>
      )}
      {notes.length === 0 ? null : (
        <div className={noteLook}>
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <AppUpdatesHowToRead windowText={windowText} isMultiScale={isMultiScale} />
    </ResultsBlock>
  )
}
