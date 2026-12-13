import type { ReactNode } from 'react'
import type { ResultsByScale, RunSummary } from '../../../results/passTypes.ts'
import type { AlignedColumn } from '../../format/alignedFormat.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { Palette } from '../../palette/palette.ts'
import { HowToRead } from '../HowToRead.tsx'
import { MethodLink } from '../MethodLink.tsx'
import { ArrowLine } from './ArrowLine.tsx'
import type { ScaleColumns } from './internalsData.ts'
import { everyColumnOf, hasRunsAt, isLostRun, runsOf, technologiesIn } from './internalsData.ts'
import { InternalsBlock } from './InternalsBlock.tsx'
import {
  filledMarkLook,
  hollowMarkLook,
  markPositionStyle,
  missingLook,
  noteLook,
  positionStyle,
  stripMarkLook,
} from './internalsLooks.ts'
import {
  captionScalesText,
  compactScaleText,
  missingRunNotes,
  scaleSpanText,
} from './internalsText.ts'
import { cardsOnlyLook, Legend, LegendItem } from './Legend.tsx'
import type { WaitRow, WaitStatus } from './longestWait.ts'
import {
  beyondAxisNotes,
  decadeLinesMs,
  decadeLinesText,
  hasLostRun,
  isProblemEverywhere,
  longestWaitColumn,
  longestWaitOf,
  noticeableDelayMs,
  noticeableDelayText,
  problemRunsOf,
  sharedProblemOf,
  waitAxisEndsText,
  waitPosition,
  waitRowsOf,
  waitStatusOf,
  waitStatusText,
  waitTextCh,
} from './longestWait.ts'
import { LostKeyMark } from './LostMark.tsx'
import { ScaleCards } from './ScaleCards.tsx'
import { ScaleTable } from './ScaleTable.tsx'

const problemLooks: Readonly<Record<WaitStatus, string>> = {
  under: '',
  stalled: 'font-bold text-warn',
  behind: 'font-bold text-bad',
}

const decadeLineShares = decadeLinesMs.map((ms) => waitPosition(ms))

const missingRunText = 'no run'

function Unbroken({ children }: { children: ReactNode }) {
  return <span className="whitespace-nowrap">{children}</span>
}

type StripTrackProps = {
  tickShares: readonly number[]
  className: string
  children: ReactNode
}

function StripTrack({ tickShares, className, children }: StripTrackProps) {
  return (
    <span aria-hidden="true" className={className}>
      <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line" />
      {tickShares.map((share) => (
        <span
          key={share}
          className="absolute inset-y-0 border-l border-dotted border-line-strong"
          style={positionStyle(share)}
        />
      ))}
      {children}
    </span>
  )
}

type WaitMark = {
  waitMs: number
  isLost: boolean
}

function markStyle({ waitMs, isLost }: WaitMark, color: string) {
  return markPositionStyle(waitPosition(waitMs), { isHollow: isLost, color })
}

function WaitStrip({ mark, color }: { mark: WaitMark | null; color: string }) {
  return (
    <StripTrack tickShares={decadeLineShares} className="relative block h-4 min-w-0 flex-1">
      <span
        className="absolute inset-y-0 border-l border-dashed border-ink-muted"
        style={positionStyle(waitPosition(noticeableDelayMs))}
      />
      {mark === null ? null : (
        <span
          className={`${stripMarkLook} ${mark.isLost ? hollowMarkLook : filledMarkLook}`}
          style={markStyle(mark, color)}
        />
      )}
    </StripTrack>
  )
}

function markOf(summary: RunSummary): WaitMark {
  return { waitMs: summary.maxLagMs, isLost: isLostRun(summary) }
}

function waitSummaryAt(row: WaitRow, scale: number) {
  return row.runs.find((run) => run.scale === scale)?.summary ?? null
}

type WaitCellProps = {
  summary: RunSummary | null
  column: AlignedColumn
  color: string
  valueCh: number
}

function WaitCell({ summary, column, color, valueCh }: WaitCellProps) {
  const status = summary === null ? null : waitStatusOf(summary)
  return (
    <p className="flex items-center gap-2">
      <WaitStrip mark={summary === null ? null : markOf(summary)} color={color} />
      <span
        className={`shrink-0 ${status === null ? missingLook : problemLooks[status]}`}
        style={{ width: `${valueCh}ch` }}
      >
        {summary === null ? missingRunText : column.value(summary.maxLagMs)}
        {status === null || status === 'under' ? null : (
          <span className="sr-only">, {waitStatusText[status]}</span>
        )}
      </span>
    </p>
  )
}

function VerdictText({ row }: { row: WaitRow }) {
  const problems = problemRunsOf(row)
  const [onlyProblem] = problems
  if (onlyProblem === undefined) return null
  if (isProblemEverywhere(row, problems)) {
    return (
      <span className={problemLooks[onlyProblem.status]}>{waitStatusText[onlyProblem.status]}</span>
    )
  }
  return (
    <>
      {problems.map((run, index) => (
        <span key={run.scales.join()}>
          <span className={`whitespace-nowrap ${problemLooks[run.status]}`}>
            {waitStatusText[run.status]} at{' '}
            <span className="sr-only">{run.scales.length === 1 ? 'scale ' : 'scales '}</span>
            {compactScaleText(run.scales)}
            {index < problems.length - 1 ? ',' : ''}
          </span>
          {index < problems.length - 1 ? ' ' : ''}
        </span>
      ))}
    </>
  )
}

function NameWithVerdict({ row, hasVerdict }: { row: WaitRow; hasVerdict: boolean }) {
  return (
    <>
      <LibraryName technology={row.technology} />
      {!hasVerdict || problemRunsOf(row).length === 0 ? null : (
        <p className="text-xs leading-5">
          <VerdictText row={row} />
        </p>
      )}
    </>
  )
}

function WaitCardLine({ row, column }: { row: WaitRow; column: AlignedColumn }) {
  return (
    <ArrowLine
      parts={row.runs.map(({ scale, summary }) => ({
        scale,
        value:
          summary === null
            ? null
            : {
                number: column.number(summary.maxLagMs),
                unit: column.unit,
                look: problemLooks[waitStatusOf(summary)],
              },
      }))}
      missingText={missingRunText}
      className="max-w-full shrink-0"
    />
  )
}

function DashedLineMark() {
  return <span className="block h-3 border-l border-dashed border-ink-muted" />
}

function DottedLineMark() {
  return <span className="block h-3 border-l border-dotted border-line-strong" />
}

type WaitLegendProps = {
  isLost: boolean
  hasQuietRow: boolean
  scales: readonly number[]
}

function WaitLegend({ isLost, hasQuietRow, scales }: WaitLegendProps) {
  return (
    <Legend>
      <LegendItem mark={<DashedLineMark />}>{noticeableDelayText}, noticeable</LegendItem>
      <LegendItem mark={<DottedLineMark />}>{decadeLinesText}</LegendItem>
      {isLost ? <LegendItem mark={<LostKeyMark />}>lost events</LegendItem> : null}
      {hasQuietRow ? <LegendItem>no verdict: under {noticeableDelayText}</LegendItem> : null}
      {scales.length > 1 ? (
        <LegendItem className={cardsOnlyLook}>{scaleSpanText(scales)}</LegendItem>
      ) : null}
      <LegendItem>log scale · lower is better ↓</LegendItem>
    </Legend>
  )
}

function LongestWaitHowToRead({ isMultiScale }: { isMultiScale: boolean }) {
  return (
    <HowToRead method="event-life">
      <p>
        Every event has a time in the seeded schedule. The harness hands it to the library at that
        time or, when the main thread is still busy with earlier work, as soon as it is free; the
        gap is the event’s wait, the queued step in the life of an event. Checkpoint pauses move the
        schedule with them, so they add no wait. Each value is the single longest wait of every
        event in one run, the median run of its cell, board and app alike, so one slow moment
        decides it, and another run of the same cell may differ.
      </p>
      <p>
        UI latency p95 in Key metrics runs from the planned time to the commit that shows the
        update, wait and work together, and leaves out the slowest 5% of updates. This is the wait
        alone, but the worst one: a one-off stall shows here and not there. A library that falls
        behind waits longer and longer until the run ends, and the events still queued then are lost
        and have no wait, so a hollow mark’s real worst wait may have been longer than shown.
      </p>
      <p>
        Every strip, in a table cell or on a card, is the same logarithmic axis, from{' '}
        <Unbroken>{waitAxisEndsText.lowest}</Unbroken> at its left end to{' '}
        <Unbroken>{waitAxisEndsText.highest}</Unbroken> at its right, at every
        {isMultiScale ? ' scale and' : ''} CPU slowdown; each dotted line is ten times the one
        before, so marks compare across strips and across CPU settings. The dashed line marks{' '}
        <Unbroken>{noticeableDelayText}</Unbroken>, past which a delay is easy to notice; it stays
        put at CPU ×4, unlike the Score’s latency limits, which grow with the slowdown: a person
        notices the same delay on any device. A card’s strip shows the row’s longest wait
        {isMultiScale ? ' at any scale, and the waits at each scale follow it' : ''}.
      </p>
      <p>
        A verdict under the library’s name names only the problems, in bold and color:{' '}
        {waitStatusText.stalled} when every event was delivered but one waited{' '}
        <Unbroken>{noticeableDelayText}</Unbroken> or more, {waitStatusText.behind} when the run
        lost events{isMultiScale ? ', each with the scales where it holds' : ''}. The waits of those
        runs print in the same look. A library with no verdict kept every wait under{' '}
        <Unbroken>{noticeableDelayText}</Unbroken>, and a verdict every library shares is said once
        above the table.
      </p>
    </HowToRead>
  )
}

type LongestWaitProps = {
  shown: readonly ScaleColumns[]
  measured: readonly ScaleColumns[]
  scales: readonly number[]
  visibleTechnologies: readonly string[]
  palette: Palette
  results: ResultsByScale
}

export function LongestWait({
  shown,
  measured,
  scales,
  visibleTechnologies,
  palette,
  results,
}: LongestWaitProps) {
  const nameOf = (technology: string) => palette.of(technology).label
  const measuredColumns = everyColumnOf(measured)
  const column = longestWaitColumn(measuredColumns)
  const valueCh = Math.max(waitTextCh(measuredColumns, column), missingRunText.length)
  const rows = waitRowsOf(shown, scales, visibleTechnologies)
  const notes = [
    ...beyondAxisNotes(shown, nameOf, column),
    ...missingRunNotes(
      visibleTechnologies.map((technology) => ({
        technology,
        runs: runsOf(shown, scales, technology),
      })),
      (scale, technology) => hasRunsAt(results, scale, technology),
      scales,
      nameOf,
    ),
  ]
  const caption = `Longest wait per library ${captionScalesText(scales)}, one run per cell`
  const colorOf = (technology: string) => palette.of(technology).color
  const sharedProblem = sharedProblemOf(waitRowsOf(measured, scales, technologiesIn(measured)))
  const hasRowVerdicts = sharedProblem === null
  return (
    <InternalsBlock
      title="Longest wait in the queue"
      lead={
        <>
          The longest an event waited for a busy main thread, in{' '}
          <MethodLink to="details-run">the median run of each cell</MethodLink>.
        </>
      }
    >
      <WaitLegend
        isLost={hasLostRun(everyColumnOf(shown))}
        hasQuietRow={rows.some((row) => problemRunsOf(row).length === 0)}
        scales={scales}
      />
      {sharedProblem === null ? null : (
        <p className="text-sm">
          <span className={problemLooks[sharedProblem]}>{waitStatusText[sharedProblem]}</span>{' '}
          <span className="text-ink-muted">
            in every library{scales.length > 1 ? ' at every scale' : ''}
          </span>
        </p>
      )}
      <ScaleTable
        caption={caption}
        scales={scales}
        rows={rows}
        rowKey={({ technology }) => technology}
        rowTechnology={({ technology }) => technology}
        nameHeader="Library"
        nameCell={(row) => <NameWithVerdict row={row} hasVerdict={hasRowVerdicts} />}
        scaleCell={(row, scale) => (
          <WaitCell
            summary={waitSummaryAt(row, scale)}
            column={column}
            color={colorOf(row.technology)}
            valueCh={valueCh}
          />
        )}
      />
      <ScaleCards
        caption={caption}
        rows={rows}
        rowKey={({ technology }) => technology}
        rowTechnology={({ technology }) => technology}
        name={({ technology }) => <LibraryName technology={technology} />}
        headline={hasRowVerdicts ? (row) => <VerdictText row={row} /> : undefined}
        body={(row) => {
          const longest = longestWaitOf(row)
          const summary = longest === null ? null : waitSummaryAt(row, longest.scale)
          return (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="flex min-w-24 flex-1">
                <WaitStrip
                  mark={summary === null ? null : markOf(summary)}
                  color={colorOf(row.technology)}
                />
              </span>
              <WaitCardLine row={row} column={column} />
            </div>
          )
        }}
      />
      {notes.length === 0 ? null : (
        <div className={noteLook}>
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <LongestWaitHowToRead isMultiScale={scales.length > 1} />
    </InternalsBlock>
  )
}
