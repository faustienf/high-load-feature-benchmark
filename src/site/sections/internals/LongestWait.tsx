import type { ReactNode } from 'react'
import type { ResultsByScale, RunSummary } from '../../../results/passTypes.ts'
import type { AlignedColumn, ColumnUnit } from '../../format/alignedFormat.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { Palette } from '../../palette/palette.ts'
import { dotScaleLook, dotShareStyle, drawnLook } from '../../ui/dotLooks.ts'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { HowToRead } from '../HowToRead.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import { MethodLink } from '../MethodLink.tsx'
import { ArrowLine } from '../blocks/ArrowLine.tsx'
import type { ScaleColumns } from '../blocks/scaleDetails.ts'
import {
  everyColumnOf,
  hasRunsAt,
  isLostRun,
  runsOf,
  technologiesIn,
} from '../blocks/scaleDetails.ts'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import { missingLook, noteLook } from '../blocks/blockLooks.ts'
import {
  captionScalesText,
  compactScaleText,
  missingRunNotes,
  missingRunText,
  scalePathText,
} from '../blocks/blockText.ts'
import {
  cardsOnlyLook,
  Legend,
  LegendItem,
  LegendSample,
  tableOnlyLook,
} from '../blocks/Legend.tsx'
import type { WaitRow, WaitStatus } from './longestWait.ts'
import {
  beyondAxisNotes,
  decadeLinesMs,
  decadeLinesText,
  hasLongestWaitOfDeliveredRun,
  hasLostRun,
  hasStalledRun,
  isNoticeableWait,
  isProblemEverywhere,
  longestWaitColumn,
  longestWaitOf,
  noticeableDelayMs,
  noticeableDelayText,
  problemRunsOf,
  sharedProblemOf,
  waitAxis,
  waitAxisEndsText,
  waitPosition,
  waitRowsOf,
  waitRulerLabels,
  waitStatusOf,
  waitStatusText,
  waitTextCh,
} from './longestWait.ts'
import {
  GuideKeyMark,
  HollowSquareKeyMark,
  litRowsLook,
  SquareMark,
  StripBlocksKeyMark,
  StripGuides,
} from '../blocks/DotStrip.tsx'
import { ScaleCards } from '../blocks/ScaleCards.tsx'
import { ScaleTable } from '../blocks/ScaleTable.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'

const problemLooks: Readonly<Record<WaitStatus, string>> = {
  under: '',
  stalled: 'font-bold text-warn',
  behind: 'font-bold text-bad',
}

const decadeLineShares = decadeLinesMs.map((ms) => waitPosition(ms))

const noticeableDelayShare = waitPosition(noticeableDelayMs)

type WaitMark = {
  waitMs: number
  isLost: boolean
}

const noticeableDotsLook = `w-(--dot-size) bg-ink-muted dot-grid forced-colors:bg-[CanvasText] ${drawnLook}`

function WaitTrack({ className, children }: { className: string; children?: ReactNode }) {
  return (
    <span aria-hidden="true" className={`relative block dot-width ${dotScaleLook} ${className}`}>
      <span className={`absolute inset-0 dot-field ${drawnLook}`} />
      <StripGuides shares={decadeLineShares} />
      <span
        className={`absolute inset-y-0 dot-column ${noticeableDotsLook}`}
        style={dotShareStyle(noticeableDelayShare)}
      />
      {children}
    </span>
  )
}

function WaitStrip({ mark, color }: { mark: WaitMark | null; color: string }) {
  return (
    <span className="block min-w-0 flex-1">
      <WaitTrack className="h-[calc(3*var(--dot-pitch))]">
        {mark === null ? null : (
          <span className={litRowsLook}>
            <SquareMark
              share={waitPosition(mark.waitMs)}
              isHollow={mark.isLost}
              color={color}
              limit={{
                share: noticeableDelayShare,
                isReached: isNoticeableWait(mark.waitMs),
              }}
            />
          </span>
        )}
      </WaitTrack>
    </span>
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

function VerdictText({ row, namesScale = false }: { row: WaitRow; namesScale?: boolean }) {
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
            <span className={namesScale && index === 0 ? '' : 'sr-only'}>
              {run.scales.length === 1 ? 'scale ' : 'scales '}
            </span>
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
    />
  )
}

function NoticeableKeyMark() {
  return <span className={`h-[calc(3*var(--dot-pitch))] ${dotScaleLook} ${noticeableDotsLook}`} />
}

function rulerLabelLook(ms: number) {
  if (ms === waitAxis.lowestMs) return ''
  return ms === noticeableDelayMs ? '@max-[6rem]:ml-1' : 'hidden @min-[14rem]:block'
}

function WaitRuler({ className }: { className: string }) {
  return (
    <span aria-hidden="true" className={`@container block ${className}`}>
      <span className={`relative block h-4 dot-width leading-4 ${dotScaleLook}`}>
        {waitRulerLabels.map(({ ms, text }) => (
          <span
            key={ms}
            className={`absolute dot-column ${rulerLabelLook(ms)}`}
            style={dotShareStyle(waitPosition(ms))}
          >
            {text}
          </span>
        ))}
      </span>
      <WaitTrack className="h-(--dot-pitch)" />
    </span>
  )
}

const waitRulerSpoken = `strips: a log scale from ${waitAxisEndsText.lowest} to ${waitAxisEndsText.highest}, faint dotted lines at ${decadeLinesText}, a bold one at ${noticeableDelayText}`

function ScaleHeader({ scale, valueCh }: { scale: number; valueCh: number }) {
  return (
    <span className="flex items-end gap-2">
      <WaitRuler className="min-w-0 flex-1" />
      <span className="flex justify-end text-sm" style={{ width: `${valueCh}ch` }}>
        <span className="text-xs leading-4">Scale {scale}</span>
      </span>
    </span>
  )
}

type WaitLegendProps = {
  unit: ColumnUnit
  isLost: boolean
  rows: readonly WaitRow[]
  scales: readonly number[]
}

function WaitLegend({ unit, isLost, rows, scales }: WaitLegendProps) {
  return (
    <Legend>
      <LegendItem mark={<LegendSample>{unit}</LegendSample>}>
        <ReadAs text="wait: the longest time from when an event was due to its dispatch">
          max(dispatch − due)
        </ReadAs>
      </LegendItem>
      <LegendItem className={cardsOnlyLook}>
        <ReadAs text={waitRulerSpoken}>
          <span className="flex gap-1 leading-4">
            <WaitRuler className="w-56 shrink-0" />
            {waitAxisEndsText.highest}
          </span>
        </ReadAs>
      </LegendItem>
      <LegendItem mark={<NoticeableKeyMark />}>
        <ReadAs text={`${noticeableDelayText}, noticeable`}>noticeable</ReadAs>
      </LegendItem>
      <LegendItem className={tableOnlyLook} mark={<GuideKeyMark />}>
        {decadeLinesText}
      </LegendItem>
      {hasStalledRun(rows) ? (
        <LegendItem>
          {waitStatusText.stalled}: {noticeableDelayText} or more
        </LegendItem>
      ) : null}
      {isLost ? (
        <LegendItem mark={<HollowSquareKeyMark />}>{waitStatusText.behind}: lost events</LegendItem>
      ) : null}
      {scales.length > 1 && hasLongestWaitOfDeliveredRun(rows) ? (
        <LegendItem className={cardsOnlyLook} mark={<StripBlocksKeyMark points={[1]} />}>
          <ReadAs text="each strip: a square at the longest wait of the scales">
            longest of the scales
          </ReadAs>
        </LegendItem>
      ) : null}
      {scales.length > 1 ? (
        <LegendItem className={cardsOnlyLook}>{scalePathText(scales)}</LegendItem>
      ) : null}
      <LegendItem>lower is better ↓</LegendItem>
    </Legend>
  )
}

function LongestWaitHowToRead({ isMultiScale }: { isMultiScale: boolean }) {
  return (
    <HowToRead method="event-life">
      <p>
        Every event has a time in the seeded schedule. The harness hands it to the library at that
        time or, when the main thread is still busy with earlier work, as soon as it is free; the
        gap is the event’s wait, the Queued stage in the life of an event. Checkpoint pauses move
        the schedule with them, so they add no wait. Each value is the single longest wait of every
        event in one run, the details run of its cell, board and feature events alike, so one slow
        moment decides it, and another run of the same cell may differ.
      </p>
      <p>
        UI latency p95 in {resultsSections.keyMetrics.title} runs from the planned time to the
        commit that shows the event, wait and work together, and leaves out the slowest 5% of
        events. This is the wait alone, but the worst one: a one-off stall shows here and not there.
        A library that falls behind waits longer and longer until the run ends, and the events still
        queued then are lost and have no wait, so a hollow mark’s real worst wait may have been
        longer than shown.
      </p>
      <p>
        Every strip, in a table cell or on a card, is the same logarithmic axis, from{' '}
        <Unbroken>{waitAxisEndsText.lowest}</Unbroken> at its left end to{' '}
        <Unbroken>{waitAxisEndsText.highest}</Unbroken> at its right, at every
        {isMultiScale ? ' scale and' : ''} CPU slowdown; each dotted line is ten times the one
        before, so marks compare across strips and across CPU slowdowns. The bold one marks{' '}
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
  const caption = `Longest wait per library ${captionScalesText(scales)}, in the details run of each cell`
  const colorOf = (technology: string) => palette.of(technology).color
  const sharedProblem = sharedProblemOf(waitRowsOf(measured, scales, technologiesIn(measured)))
  const hasRowVerdicts = sharedProblem === null
  return (
    <ResultsBlock
      title="Longest wait"
      lead={
        <>
          The longest an event waited in the queue for a busy main thread, in{' '}
          <MethodLink to="details-run">the details run of each cell</MethodLink>.
        </>
      }
    >
      <WaitLegend
        unit={column.unit}
        isLost={hasLostRun(everyColumnOf(shown))}
        rows={rows}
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
        columnHeader={(scale) => <ScaleHeader scale={scale} valueCh={valueCh} />}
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
        headline={hasRowVerdicts ? (row) => <VerdictText row={row} namesScale /> : undefined}
        body={(row) => {
          const longest = longestWaitOf(row)
          const summary = longest === null ? null : waitSummaryAt(row, longest.scale)
          return (
            <div className="space-y-1">
              <WaitStrip
                mark={summary === null ? null : markOf(summary)}
                color={colorOf(row.technology)}
              />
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
    </ResultsBlock>
  )
}
