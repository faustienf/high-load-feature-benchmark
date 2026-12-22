import { Fragment } from 'react'
import type { ReactNode } from 'react'
import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import { headroomLoadLimits } from '../../../analysis/headroom.ts'
import type { UserCountSweep } from '../../../analysis/userCountSweep.ts'
import { userCountSweepScale } from '../../../analysis/userCountSweep.ts'
import { defaultScenario } from '../../../core/scenario.ts'
import { bandRooms, roomRatioText, roomRuleText } from '../../data/headroomBands.ts'
import type { AlignedColumn } from '../../format/alignedFormat.ts'
import { countText, lostText } from '../../format/numberText.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { Palette } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { HowToRead } from '../HowToRead.tsx'
import { FactorTerm } from '../heatmap/FactorSymbol.tsx'
import type { ArrowPart } from '../blocks/ArrowLine.tsx'
import { ArrowLine } from '../blocks/ArrowLine.tsx'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import {
  filledMarkLook,
  hollowMarkLook,
  markPositionStyle,
  missingLook,
  noteLook,
  stripMarkLook,
} from '../blocks/blockLooks.ts'
import { missingRunText, noReadingText } from '../blocks/blockText.ts'
import { cardsOnlyLook, Legend, LegendItem } from '../blocks/Legend.tsx'
import { noticeableDelayText } from '../internals/longestWait.ts'
import { LostKeyMark } from '../blocks/LostMark.tsx'
import { ScaleCards } from '../blocks/ScaleCards.tsx'
import { ScaleTable, wideNameColumnRem } from '../blocks/ScaleTable.tsx'
import { StripTrack } from '../blocks/StripTrack.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { LoadCell, LoadRow, RoomStatus } from './loadByUsers.ts'
import {
  hasDeviation,
  hasLostCell,
  hasNoticeableLatency,
  highestLoadCellOf,
  isLoadMeasured,
  isLoadProblemEverywhere,
  isMissingLoad,
  isProblemStatus,
  loadBlockOf,
  loadCellSpeech,
  loadProblemsOf,
  loadProblemText,
  loadShare,
  loadValueText,
  noLoadReadingNotes,
  headroomLineShares,
  headroomRulerSpeech,
  headroomRulerText,
  roomStatusText,
  uncertainCellsNote,
} from './loadByUsers.ts'
import { atUserCountsText, captionUsersText, userSpanText, usersText } from './userCountText.ts'

const statusLooks: Readonly<Record<RoomStatus, string>> = {
  room: '',
  tight: 'font-bold text-warn',
  full: 'font-bold text-bad',
  behind: 'font-bold text-bad',
  timedOut: 'font-bold text-bad',
}

const { large, small, minimal } = headroomLoadLimits

const largestRoom = roomRatioText(large)

function statusLookOf(cell: LoadCell) {
  if (isMissingLoad(cell)) return missingLook
  return cell.status === null ? '' : statusLooks[cell.status]
}

function LoadStrip({ cell, color }: { cell: LoadCell | null; color: string }) {
  const load = cell?.load ?? null
  const isHollow = cell?.status === 'behind'
  return (
    <StripTrack tickShares={headroomLineShares} className="relative block h-4 min-w-0 flex-1">
      {load === null ? null : (
        <span
          className={`${stripMarkLook} ${isHollow ? hollowMarkLook : filledMarkLook}`}
          style={markPositionStyle(loadShare(load.median), { isHollow, color })}
        />
      )}
    </StripTrack>
  )
}

function DeviationSeparator() {
  return (
    <>
      <span aria-hidden="true" className="text-ink-muted">
        {' · '}
      </span>
      <span className="sr-only">, </span>
    </>
  )
}

type DeviationLineProps = {
  cell: LoadCell
  latencyColumn: AlignedColumn
  className: string
  lead?: ReactNode
}

function DeviationLine({ cell, latencyColumn, className, lead }: DeviationLineProps) {
  if (!hasDeviation(cell)) return null
  const lost =
    cell.lostPercent === null ? null : (
      <span className="font-bold text-bad">{lostText(cell.lostPercent)} lost</span>
    )
  const latency =
    cell.latencyMs === null ? null : (
      <span className="font-bold text-warn">
        <span className="sr-only">UI latency </span>p95 {latencyColumn.value(cell.latencyMs)}
      </span>
    )
  return (
    <p className={className}>
      {lead}
      {lost}
      {lost !== null && latency !== null ? <DeviationSeparator /> : null}
      {latency}
    </p>
  )
}

type LoadCellViewProps = {
  cell: LoadCell
  column: AlignedColumn
  latencyColumn: AlignedColumn
  color: string
  valueCh: number
}

function LoadCellView({ cell, column, latencyColumn, color, valueCh }: LoadCellViewProps) {
  return (
    <>
      <p className="flex items-center gap-2">
        <LoadStrip cell={cell} color={color} />
        <span className={`shrink-0 ${statusLookOf(cell)}`} style={{ width: `${valueCh}ch` }}>
          {loadValueText(cell, column)}
          {isProblemStatus(cell.status) && cell.status !== 'timedOut' ? (
            <span className="sr-only">, {roomStatusText[cell.status]}</span>
          ) : null}
        </span>
      </p>
      <DeviationLine
        cell={cell}
        latencyColumn={latencyColumn}
        className="text-end text-xs leading-5"
      />
    </>
  )
}

function cellAt(row: LoadRow, userCount: number) {
  return row.cells.find((cell) => cell.userCount === userCount) ?? null
}

function VerdictText({ row, userCounts }: { row: LoadRow; userCounts: readonly number[] }) {
  const problems = loadProblemsOf(row)
  const [onlyProblem] = problems
  if (onlyProblem === undefined) return null
  if (isLoadProblemEverywhere(row, problems)) {
    return (
      <span className={statusLooks[onlyProblem.status]}>{roomStatusText[onlyProblem.status]}</span>
    )
  }
  return (
    <>
      {problems.map((problem, index) => (
        <Fragment key={problem.status}>
          {index > 0 ? ', ' : null}
          <span className={statusLooks[problem.status]}>
            {loadProblemText(problem, userCounts)}
          </span>
        </Fragment>
      ))}
    </>
  )
}

type NameWithVerdictProps = {
  row: LoadRow
  userCounts: readonly number[]
  hasVerdict: boolean
}

function NameWithVerdict({ row, userCounts, hasVerdict }: NameWithVerdictProps) {
  return (
    <>
      <LibraryName technology={row.technology} />
      {!hasVerdict || loadProblemsOf(row).length === 0 ? null : (
        <p className="text-xs leading-5">
          <VerdictText row={row} userCounts={userCounts} />
        </p>
      )}
    </>
  )
}

function arrowPartOf(cell: LoadCell, column: AlignedColumn): ArrowPart {
  if (cell.status === 'timedOut') {
    return {
      scale: cell.userCount,
      value: { number: roomStatusText.timedOut, unit: '', look: statusLooks.timedOut },
    }
  }
  if (cell.headroom === null) {
    return { scale: cell.userCount, value: null, missingText: missingRunText }
  }
  if (cell.load === null) return { scale: cell.userCount, value: null }
  return {
    scale: cell.userCount,
    value: {
      number: column.number(cell.load.median),
      unit: column.unit,
      look: cell.status === null ? '' : statusLooks[cell.status],
      spoken: loadCellSpeech(cell, column),
    },
  }
}

type LoadCardBodyProps = {
  row: LoadRow
  column: AlignedColumn
  latencyColumn: AlignedColumn
  color: string
}

function LoadCardBody({ row, column, latencyColumn, color }: LoadCardBodyProps) {
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex min-w-24 flex-1">
          <LoadStrip cell={highestLoadCellOf(row)} color={color} />
        </span>
        <ArrowLine
          parts={row.cells.map((cell) => arrowPartOf(cell, column))}
          missingText={noReadingText}
          pointText={usersText}
          className="max-w-full shrink-0"
        />
      </div>
      {row.cells.map((cell) => (
        <DeviationLine
          key={cell.userCount}
          cell={cell}
          latencyColumn={latencyColumn}
          className="text-xs leading-5"
          lead={
            <>
              <span className="text-ink-muted">{usersText(cell.userCount)}:</span>{' '}
            </>
          }
        />
      ))}
    </>
  )
}

type LoadLegendProps = {
  rows: readonly LoadRow[]
  userCounts: readonly number[]
}

function LoadLegend({ rows, userCounts }: LoadLegendProps) {
  return (
    <Legend>
      <LegendItem>
        <ReadAs text={headroomRulerSpeech}>{headroomRulerText}</ReadAs>
      </LegendItem>
      <LegendItem>
        <ReadAs text="the room under a line is about 100% divided by its load">
          {roomRuleText}
        </ReadAs>
      </LegendItem>
      {hasLostCell(rows) ? <LegendItem mark={<LostKeyMark />}>lost events</LegendItem> : null}
      {hasNoticeableLatency(rows) ? (
        <LegendItem>p95: UI latency p95 from {noticeableDelayText}</LegendItem>
      ) : null}
      {rows.some((row) => loadProblemsOf(row).length === 0) ? (
        <LegendItem>no verdict: up to {small}% load</LegendItem>
      ) : null}
      <LegendItem className={cardsOnlyLook}>load at {userSpanText(userCounts)}</LegendItem>
      <LegendItem>
        <ReadAs text="strips from 0 to 100%, lower is better">0–100% · lower is better ↓</ReadAs>
      </LegendItem>
    </Legend>
  )
}

function LoadHowToRead({ showsScoreSentence }: { showsScoreSentence: boolean }) {
  return (
    <HowToRead method="main-thread-load">
      <p>
        Each value is the share of each second the main thread spent on events over the last{' '}
        <Unbroken>{endLoadWindowSeconds} s</Unbroken> of the ramp, when the stream is densest: the
        end load the Main-thread load chart of {resultsSections.keyMetrics.title} shows, here at app
        scale {userCountSweepScale} with fewer or more users on the board. Each value is the median
        of the counted runs at that user count, and the mean of those seconds, so a library that
        peaks inside them reads lower than its worst second. Load sums every event handled then,
        board events and feature events alike, filter and sort changes included, and by then a
        filter hides part of the board, so it can order libraries differently from Event time.
      </p>
      <p>
        Every strip, in a table cell or on a card, is the same linear axis from 0% at its left end
        to 100% at its right. The dotted lines are the headroom lines of the methodology, with the
        room under each in the key; from {minimal}% a point has {bandRooms.saturated}: events wait
        in a queue and UI latency grows. A cell where the median of the counted runs lost events has{' '}
        {bandRooms.saturated} at any load, and its mark is hollow. Room {largestRoom} is room left
        by the measured work; it does not prove the library would cope with a {largestRoom} slower
        device.
      </p>
      <p>
        A verdict under the library’s name names only the problems, in bold and color, with the user
        counts where each holds: {roomStatusText.tight} over {small}% load, {roomStatusText.full}{' '}
        from {minimal}%, {roomStatusText.behind} when the median of the counted runs lost events,{' '}
        {roomStatusText.timedOut} when no run finished. That value prints in the same look, and
        under it the share of events lost and a UI latency p95 of{' '}
        <Unbroken>{noticeableDelayText}</Unbroken> or more, from the planned time of an event to the
        commit that shows it. A library with no verdict stayed at {small}% load or under and
        delivered every event at every user count; a verdict every library shares is said once above
        the table. A verdict follows the medians of the counted runs; a note names a cell whose runs
        fall on both sides of a headroom line.
      </p>
      <p>
        On a narrow screen a card’s strip shows the library’s highest load, the loads at each user
        count follow it, and a line under them names lost events and UI latency where they stand
        out. Lower is better: more of the main thread stays free.
        {showsScoreSentence
          ? ` The Score reads only the ${countText(defaultScenario.userCount)}-user runs, so how the room shrinks as the users grow shows here alone.`
          : null}
      </p>
    </HowToRead>
  )
}

type LoadByUsersProps = {
  sweep: UserCountSweep
  visibleTechnologies: readonly string[]
  palette: Palette
  showsScoreSentence: boolean
}

export function LoadByUsers({
  sweep,
  visibleTechnologies,
  palette,
  showsScoreSentence,
}: LoadByUsersProps) {
  const nameOf = (technology: string) => palette.of(technology).label
  const colorOf = (technology: string) => palette.of(technology).color
  const { userCounts } = sweep
  const { rows, passRows, column, latencyColumn, valueCh, sharedProblem } = loadBlockOf(
    sweep,
    visibleTechnologies,
  )
  const hasRowVerdicts = sharedProblem === null
  const uncertainNote = uncertainCellsNote(rows, column, nameOf)
  const notes = [
    ...(uncertainNote === null ? [] : [uncertainNote]),
    ...noLoadReadingNotes(rows, nameOf, userCounts),
  ]
  const caption = `Main-thread load at the end of the ramp per library ${captionUsersText}, in %`
  const lead = (
    <>
      The <MethodLink to="main-thread-load">main-thread load</MethodLink> over the last{' '}
      <Unbroken>{endLoadWindowSeconds} s</Unbroken> of the ramp against the{' '}
      <MethodLink to="headroom">headroom lines</MethodLink>;{' '}
      <MethodLink to="repeats">medians of the counted runs</MethodLink>.
    </>
  )
  if (!isLoadMeasured(passRows)) {
    return (
      <ResultsBlock title={<FactorTerm factor="load" />} lead={lead}>
        <p className={noteLook}>Not measured in this pass.</p>
        <LoadHowToRead showsScoreSentence={showsScoreSentence} />
      </ResultsBlock>
    )
  }
  return (
    <ResultsBlock title={<FactorTerm factor="load" />} lead={lead}>
      <LoadLegend rows={rows} userCounts={userCounts} />
      {sharedProblem === null ? null : (
        <p className="text-sm">
          <span className={statusLooks[sharedProblem.status]}>
            {roomStatusText[sharedProblem.status]}
          </span>{' '}
          <span className="text-ink-muted">
            in every library {atUserCountsText(sharedProblem.userCounts, userCounts)}
          </span>
        </p>
      )}
      <ScaleTable
        caption={caption}
        scales={userCounts}
        rows={rows}
        rowKey={({ technology }) => technology}
        rowTechnology={({ technology }) => technology}
        nameHeader="Library"
        nameWidthRem={wideNameColumnRem}
        columnHeader={usersText}
        nameCell={(row) => (
          <NameWithVerdict row={row} userCounts={userCounts} hasVerdict={hasRowVerdicts} />
        )}
        scaleCell={(row, userCount) => {
          const cell = cellAt(row, userCount)
          return cell === null ? null : (
            <LoadCellView
              cell={cell}
              column={column}
              latencyColumn={latencyColumn}
              color={colorOf(row.technology)}
              valueCh={valueCh}
            />
          )
        }}
      />
      <ScaleCards
        caption={caption}
        rows={rows}
        rowKey={({ technology }) => technology}
        rowTechnology={({ technology }) => technology}
        name={({ technology }) => <LibraryName technology={technology} />}
        headline={
          hasRowVerdicts ? (row) => <VerdictText row={row} userCounts={userCounts} /> : undefined
        }
        body={(row) => (
          <LoadCardBody
            row={row}
            column={column}
            latencyColumn={latencyColumn}
            color={colorOf(row.technology)}
          />
        )}
      />
      {notes.length === 0 ? null : (
        <div className={noteLook}>
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <LoadHowToRead showsScoreSentence={showsScoreSentence} />
    </ResultsBlock>
  )
}
