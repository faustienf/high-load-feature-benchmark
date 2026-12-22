import type { Spread } from '../../../analysis/spread.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { Palette } from '../../palette/palette.ts'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { shareOfLargest } from '../../ui/meterStyle.ts'
import { HowToRead } from '../HowToRead.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import { MethodLink } from '../MethodLink.tsx'
import { factorLabels } from '../heatmap/factorText.ts'
import { isMeasuredAtAnyScale } from '../metricCharts/scalePoints.ts'
import type { ArrowPart } from '../blocks/ArrowLine.tsx'
import { ArrowLine } from '../blocks/ArrowLine.tsx'
import type { FeatureEventCell, FeatureEventRow, ColumnAt } from './featureEvents.ts'
import {
  featureEventColumnsOf,
  featureEventRowsOf,
  eventWindowText,
  largestEventMs,
  largestEventText,
  looseRunsNotes,
  noReadingNotes,
  noRunsNotes,
  readingText,
} from './featureEvents.ts'
import type { ScaleColumns } from '../blocks/scaleDetails.ts'
import { everyColumnOf } from '../blocks/scaleDetails.ts'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import { missingLook, noteLook } from '../blocks/blockLooks.ts'
import { captionScalesText, noReadingText, scaleSpanText } from '../blocks/blockText.ts'
import { cardsOnlyLook, Legend, LegendItem, LegendMeter, tableOnlyLook } from '../blocks/Legend.tsx'
import { ScaleCards } from '../blocks/ScaleCards.tsx'
import { ScaleTable } from '../blocks/ScaleTable.tsx'
import { ShareBar } from '../blocks/ShareBar.tsx'

const featureFill = 'var(--color-ink-muted)'

const eventBarLook = 'h-1.5 w-full forced-color-adjust-none'

const eventPairLook = 'h-3.5 w-full forced-color-adjust-none'

function shareOf(reading: Spread | null, largest: number) {
  return reading === null ? null : shareOfLargest(reading.median, largest)
}

function cellAt(row: FeatureEventRow, scale: number): FeatureEventCell {
  return row.cells.find((cell) => cell.scale === scale) ?? { scale, feature: null, board: null }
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

type EventTimesCellProps = {
  cell: FeatureEventCell
  column: ReturnType<ColumnAt>
  largest: number
  color: string
}

function EventTimesCell({ cell, column, largest, color }: EventTimesCellProps) {
  const { feature, board } = cell
  if (feature === null && board === null) {
    return (
      <>
        <p className={missingLook}>{noReadingText}</p>
        <ShareBar share={null} color={color} className={eventPairLook} />
      </>
    )
  }
  return (
    <>
      <p className="flex flex-row-reverse flex-wrap items-baseline justify-between gap-x-2">
        <span
          className={`inline-flex items-baseline gap-1.5 ${feature === null ? missingLook : ''}`}
        >
          <ColorTick color={featureFill} />
          <span className="sr-only">feature event time: </span>
          {readingText(feature, column)}
        </span>
        <span
          className={`inline-flex items-baseline gap-1.5 text-xs ${board === null ? missingLook : 'text-ink-muted'}`}
        >
          <ColorTick color={color} />
          <span className="sr-only">, event time: </span>
          {readingText(board, column)}
        </span>
      </p>
      <div className="space-y-0.5">
        <ShareBar
          share={shareOf(board, largest)}
          color={color}
          showsAnyValue
          className={eventBarLook}
        />
        <ShareBar
          share={shareOf(feature, largest)}
          color={featureFill}
          track="transparent"
          showsAnyValue
          className={eventBarLook}
        />
      </div>
    </>
  )
}

function arrowParts(
  row: FeatureEventRow,
  columnAt: ColumnAt,
  read: (cell: FeatureEventCell) => Spread | null,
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

type EventTimeCardLinesProps = {
  row: FeatureEventRow
  columnAt: ColumnAt
  color: string
}

function EventTimeCardLines({ row, columnAt, color }: EventTimeCardLinesProps) {
  return (
    <div className="space-y-0.5 text-[0.8125rem]">
      <ArrowLine
        lead={
          <>
            <ColorTick color={featureFill} />
            <span className="sr-only">feature event time:</span>
          </>
        }
        parts={arrowParts(row, columnAt, ({ feature }) => feature)}
        missingText={noReadingText}
      />
      <ArrowLine
        lead={
          <>
            <ColorTick color={color} />
            <span className="sr-only">event time:</span>
          </>
        }
        parts={arrowParts(row, columnAt, ({ board }) => board)}
        missingText={noReadingText}
      />
    </div>
  )
}

type FeatureEventsLegendProps = {
  scales: readonly number[]
  largestText: string | null
}

function FeatureEventsLegend({ scales, largestText }: FeatureEventsLegendProps) {
  return (
    <Legend>
      <LegendItem mark={<ColorTick color={featureFill} />}>feature event time</LegendItem>
      <LegendItem>library color: event time</LegendItem>
      {largestText === null ? null : (
        <LegendItem className={tableOnlyLook} mark={<LegendMeter share={0.5} />}>
          <ReadAs text={`bars: the median divided by the largest median, ${largestText}`}>
            ms ÷ {largestText}
          </ReadAs>
        </LegendItem>
      )}
      {scales.length > 1 ? (
        <LegendItem className={cardsOnlyLook}>{scaleSpanText(scales)}</LegendItem>
      ) : null}
      <LegendItem>lower is better ↓</LegendItem>
    </Legend>
  )
}

type HowToReadProps = {
  windowText: string
  isMultiScale: boolean
}

function FeatureEventsHowToRead({ windowText, isMultiScale }: HowToReadProps) {
  return (
    <HowToRead method="event-time">
      <p>
        Besides the live board, the app holds <MethodLink to="app-scales">features</MethodLink> in
        the same store: counters and requests that hidden components read. A feature event is a
        feature counter changing or a feature request starting or finishing; the board shows none of
        it. Next to it stands the {factorLabels.eventTime} of {resultsSections.keyMetrics.title},
        the mean time of a board event: a score, a presence change, a follow, a selection, the
        leaderboard, the clock or the unread badge; filter and sort changes are timed on their own,
        as {factorLabels.filterSort}.
        {isMultiScale ? ' Each app scale adds as many features again.' : null}
      </p>
      <p>
        Each event is timed on the main thread from its dispatch to the end of the React commit it
        causes, over the first {windowText} of the ramp. Each value is the median of the counted
        runs at that app scale. A table cell prints the event time at the left after a square in the
        library’s color and the feature event time at the right after a gray one, over their bars in
        the same colors, the event time’s first. Every bar of the block shares one scale, the
        largest median of any library
        {isMultiScale ? ' at any scale' : ''} in this scenario. On a narrow screen each card lists
        the feature event time after a gray square and the event time after a square in the
        library’s color{isMultiScale ? ', from the first scale to the last' : ''}.
      </p>
      <p>
        Every library renders the same feature components for a feature event, so the cheapest
        library{isMultiScale ? ' at a scale' : ''} shows at most how much of it is shared React
        work; what a library spends beyond it is its own: notifying subscribers, running the board’s
        selectors, comparing values. A gray bar as long as the colored one means a feature event,
        which the board does not show, costs about as much as a board event. A run that did not
        deliver every event of the first {windowText} has no reading; the median takes the runs that
        have one.
      </p>
    </HowToRead>
  )
}

type FeatureEventsProps = {
  grid: StatsByScale
  visibleTechnologies: readonly string[]
  palette: Palette
  measured: readonly ScaleColumns[]
}

export function FeatureEvents({
  grid,
  visibleTechnologies,
  palette,
  measured,
}: FeatureEventsProps) {
  if (!isMeasuredAtAnyScale(grid, (stats) => stats.appEventTimeMs)) return null
  const nameOf = (technology: string) => palette.of(technology).label
  const scales = grid.scales
  const isMultiScale = scales.length > 1
  const rows = featureEventRowsOf(grid, visibleTechnologies)
  const columnAt = featureEventColumnsOf(grid)
  const windowText = eventWindowText(everyColumnOf(measured))
  const largest = largestEventMs(grid)
  const hasReading = rows.some(({ cells }) => cells.some(({ feature }) => feature !== null))
  const notes = [
    ...looseRunsNotes(rows, nameOf, columnAt, scales),
    ...noReadingNotes(rows, grid, nameOf, windowText),
    ...noRunsNotes(grid, visibleTechnologies, nameOf),
  ]
  const caption = `Feature event time and event time per library ${captionScalesText(scales)}`
  return (
    <ResultsBlock
      title="Feature events"
      lead={
        <>
          Main-thread time of one feature event, a change the board never shows, next to{' '}
          <MethodLink to="event-time">{factorLabels.eventTime}</MethodLink>, the time of one board
          event; <MethodLink to="repeats">medians of the counted runs</MethodLink>.
        </>
      }
    >
      {rows.length === 0 ? null : (
        <>
          {hasReading ? (
            <FeatureEventsLegend scales={scales} largestText={largestEventText(grid, columnAt)} />
          ) : null}
          <ScaleTable
            caption={caption}
            scales={scales}
            rows={rows}
            rowKey={({ technology }) => technology}
            rowTechnology={({ technology }) => technology}
            nameHeader="Library"
            nameCell={({ technology }) => <LibraryName technology={technology} />}
            scaleCell={(row, scale) => (
              <EventTimesCell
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
              <EventTimeCardLines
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
      <FeatureEventsHowToRead windowText={windowText} isMultiScale={isMultiScale} />
    </ResultsBlock>
  )
}
