import { Fragment } from 'react'
import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import { headroomLoadLimits } from '../../../analysis/headroom.ts'
import type { UserCountSweep } from '../../../analysis/userCountSweep.ts'
import { userCountSweepScale } from '../../../analysis/userCountSweep.ts'
import { defaultScenario } from '../../../core/scenario.ts'
import { bandRooms, fullLoadPercent, roomRatioText } from '../../data/headroomBands.ts'
import type { AlignedColumn } from '../../format/alignedFormat.ts'
import { countText, lostText } from '../../format/numberText.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { Palette } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { HowToRead } from '../HowToRead.tsx'
import { FactorTerm } from '../heatmap/FactorSymbol.tsx'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import { noteLook } from '../blocks/blockLooks.ts'
import { cardsOnlyLook, Legend, LegendItem } from '../blocks/Legend.tsx'
import { noticeableDelayText } from '../internals/longestWait.ts'
import { RoomRule } from '../blocks/RoomRule.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { LoadDeviation, LoadRow } from './loadByUsers.ts'
import {
  hasLostCell,
  hasNoticeableLatency,
  isLoadMeasured,
  isLoadProblemEverywhere,
  loadBlockOf,
  loadDeviationsOf,
  loadPathLabelsOf,
  loadPathOf,
  loadProblemsOf,
  loadProblemText,
  loadRowSpeech,
  noLoadReadingNotes,
  headroomRulerSpeech,
  headroomRulerText,
  roomStatusText,
  uncertainCellsNote,
} from './loadByUsers.ts'
import { HeadroomRuler, HollowSquareKeyMark, LoadPathStrip, PathKeyMark } from './LoadPath.tsx'
import { roomStatusLooks } from './roomStatusLooks.ts'
import {
  atUserCountsText,
  captionUsersText,
  namedUserCountsText,
  userPathText,
  usersText,
} from './userCountText.ts'

const { large, small, minimal } = headroomLoadLimits

const largestRoom = roomRatioText(large)

function DeviationSeparator() {
  return (
    <>
      <span aria-hidden="true" className="font-normal text-ink-muted">
        ·{' '}
      </span>
      <span className="sr-only">, </span>
    </>
  )
}

type DeviationLineProps = {
  deviation: LoadDeviation
  latencyColumn: AlignedColumn
}

function DeviationLine({ deviation, latencyColumn }: DeviationLineProps) {
  const { cell, isNamedByVerdict } = deviation
  const lost =
    cell.lostPercent === null ? null : (
      <span className="font-bold whitespace-nowrap text-bad">
        {lostText(cell.lostPercent)} lost
      </span>
    )
  const latency =
    cell.latencyMs === null ? null : (
      <span className="font-bold whitespace-nowrap text-warn">
        {lost === null ? null : <DeviationSeparator />}
        <span className="sr-only">UI latency </span>p95 {latencyColumn.value(cell.latencyMs)}
      </span>
    )
  return (
    <p className="text-xs leading-5">
      <span className={isNamedByVerdict ? 'sr-only' : 'text-ink-muted'}>
        {usersText(cell.userCount)}:{' '}
      </span>
      {lost}
      {lost !== null && latency !== null ? ' ' : null}
      {latency}
    </p>
  )
}

function VerdictText({ row, userCounts }: { row: LoadRow; userCounts: readonly number[] }) {
  const problems = loadProblemsOf(row)
  const [onlyProblem] = problems
  if (onlyProblem === undefined) return null
  if (isLoadProblemEverywhere(row, problems)) {
    return (
      <span className={roomStatusLooks[onlyProblem.status]}>
        {roomStatusText[onlyProblem.status]}
      </span>
    )
  }
  return (
    <>
      {problems.map((problem, index) => (
        <Fragment key={problem.status}>
          {index > 0 ? ', ' : null}
          <span className={roomStatusLooks[problem.status]}>
            {loadProblemText(problem, userCounts)}
          </span>
        </Fragment>
      ))}
    </>
  )
}

const rowColumnsLook = 'lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:gap-x-6 lg:px-3'

const headerCellLook = 'border-b border-line-strong text-xs text-ink-muted'

function LoadHeader() {
  return (
    <div className={`hidden items-end ${rowColumnsLook}`}>
      <span aria-hidden="true" className={`py-2 ${headerCellLook}`}>
        Library
      </span>
      <HeadroomRuler className={headerCellLook} />
    </div>
  )
}

type LoadItemProps = {
  row: LoadRow
  userCounts: readonly number[]
  hasVerdict: boolean
  column: AlignedColumn
  latencyColumn: AlignedColumn
  color: string
}

function LoadItem({ row, userCounts, hasVerdict, column, latencyColumn, color }: LoadItemProps) {
  return (
    <li
      data-tech={row.technology}
      className={`min-w-0 space-y-1.5 text-sm lg:space-y-0 ${rowColumnsLook}`}
    >
      <div className="lg:space-y-1.25 lg:pt-2 lg:pb-1.75">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 lg:block lg:space-y-1.25">
          <LibraryName technology={row.technology} />
          {!hasVerdict || loadProblemsOf(row).length === 0 ? null : (
            <p className="lg:text-xs lg:leading-5">
              <VerdictText row={row} userCounts={userCounts} />
            </p>
          )}
        </div>
        {loadDeviationsOf(row, hasVerdict).map((deviation) => (
          <DeviationLine
            key={deviation.cell.userCount}
            deviation={deviation}
            latencyColumn={latencyColumn}
          />
        ))}
      </div>
      <div className="grid min-w-0">
        <LoadPathStrip
          path={loadPathOf(row)}
          labels={loadPathLabelsOf(row, column)}
          color={color}
        />
        <p className="sr-only">{loadRowSpeech(row, column)}</p>
      </div>
    </li>
  )
}

type LoadLegendProps = {
  rows: readonly LoadRow[]
  userCounts: readonly number[]
}

function LoadLegend({ rows, userCounts }: LoadLegendProps) {
  return (
    <Legend>
      <LegendItem mark={<PathKeyMark userCounts={userCounts} />}>
        <ReadAs
          text={`each strip: ticks at ${namedUserCountsText(userCounts.slice(0, -1), userCounts)}, then a square at ${namedUserCountsText(userCounts.slice(-1), userCounts)}`}
        >
          {userPathText(userCounts)}
        </ReadAs>
      </LegendItem>
      {hasLostCell(rows) ? (
        <LegendItem mark={<HollowSquareKeyMark />}>lost events</LegendItem>
      ) : null}
      <LegendItem className={cardsOnlyLook}>
        <ReadAs text={headroomRulerSpeech}>{headroomRulerText}</ReadAs>
      </LegendItem>
      <LegendItem>
        <RoomRule />
      </LegendItem>
      {hasNoticeableLatency(rows) ? (
        <LegendItem>p95: UI latency p95 from {noticeableDelayText}</LegendItem>
      ) : null}
      {rows.some((row) => loadProblemsOf(row).length === 0) ? (
        <LegendItem>no verdict: up to {small}% load</LegendItem>
      ) : null}
      <LegendItem>
        <ReadAs text="strips from 0 to 100%, lower is better">0–100% · lower is better ↓</ReadAs>
      </LegendItem>
    </Legend>
  )
}

type LoadHowToReadProps = {
  userCounts: readonly number[]
  showsScoreSentence: boolean
}

function LoadHowToRead({ userCounts, showsScoreSentence }: LoadHowToReadProps) {
  const lastUserCount = userCounts.slice(-1)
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
        Every library has one strip, the same linear axis from 0% at its left end to 100% at its
        right. The ticks mark its load at {namedUserCountsText(userCounts.slice(0, -1), userCounts)}
        , the square at {namedUserCountsText(lastUserCount, userCounts)}, and the line runs from the
        lowest of these loads to the highest. One dot is one step of the axis, not an exact number:
        the exact value stands under its mark, moved aside where two would touch; if a load falls as
        the users grow or a user count has no load, every value names its user count. The dotted
        lines are the headroom lines of the methodology, each with its room; from {minimal}% a point
        has {bandRooms.saturated}: events wait in a queue and UI latency grows. Where the median of
        the counted runs lost events there is {bandRooms.saturated} at any load, and the mark is a
        hollow square. Room {largestRoom} is room left by the measured work; it does not prove the
        library would cope with a {largestRoom} slower device.
      </p>
      <p>
        The axis ends at {fullLoadPercent}%, so the line of a library that starts close to it cannot
        get much longer: a short line at the right end is not slow growth. How the cost of one event
        grows shows in Event time below.
      </p>
      <p>
        A verdict under the library’s name names only the problems, in bold and color, with the user
        counts where each holds: {roomStatusText.tight} over {small}% load, {roomStatusText.full}{' '}
        from {minimal}%, {roomStatusText.behind} when the median of the counted runs lost events,{' '}
        {roomStatusText.timedOut} when no run finished. The value of such a user count prints in the
        same look; one that timed out or has no reading has no mark and no value on the strip. Under
        the verdict stand the share of events lost and a UI latency p95 of{' '}
        <Unbroken>{noticeableDelayText}</Unbroken> or more, from the planned time of an event to the
        commit that shows it; that line names its user count unless the verdict just did. A library
        with no verdict stayed at {small}% load or under and delivered every event at every user
        count; a verdict every library shares is said once above the list. A verdict follows the
        medians of the counted runs; a note names a cell whose runs fall on both sides of a headroom
        line.
      </p>
      <p>
        Lower is better: more of the main thread stays free.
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
  const { rows, passRows, column, latencyColumn, sharedProblem } = loadBlockOf(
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
        <LoadHowToRead userCounts={userCounts} showsScoreSentence={showsScoreSentence} />
      </ResultsBlock>
    )
  }
  return (
    <ResultsBlock title={<FactorTerm factor="load" />} lead={lead}>
      <LoadLegend rows={rows} userCounts={userCounts} />
      {sharedProblem === null ? null : (
        <p className="text-sm">
          <span className={roomStatusLooks[sharedProblem.status]}>
            {roomStatusText[sharedProblem.status]}
          </span>{' '}
          <span className="text-ink-muted">
            in every library {atUserCountsText(sharedProblem.userCounts, userCounts)}
          </span>
        </p>
      )}
      <div>
        <LoadHeader />
        <ul
          aria-label={caption}
          className="grid grid-cols-[minmax(0,1fr)] gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)] lg:gap-0"
        >
          {rows.map((row) => (
            <LoadItem
              key={row.technology}
              row={row}
              userCounts={userCounts}
              hasVerdict={hasRowVerdicts}
              column={column}
              latencyColumn={latencyColumn}
              color={colorOf(row.technology)}
            />
          ))}
        </ul>
      </div>
      {notes.length === 0 ? null : (
        <div className={noteLook}>
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      <LoadHowToRead userCounts={userCounts} showsScoreSentence={showsScoreSentence} />
    </ResultsBlock>
  )
}
