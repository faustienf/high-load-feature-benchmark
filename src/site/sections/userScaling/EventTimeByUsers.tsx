import type { UserCountSweep } from '../../../analysis/userCountSweep.ts'
import { userCountSweepScale } from '../../../analysis/userCountSweep.ts'
import { userCountSweepCpu } from '../../data/scenarioChoice.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import { countText, fixedRatioText } from '../../format/numberText.ts'
import { secondsText } from '../../methodology/facts/describe.ts'
import { eventTimeWindowMs } from '../../methodology/facts/harnessFacts.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import type { Palette } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { DotBar } from '../../ui/DotBar.tsx'
import { Measured, ReadAs, Subscript } from '../../ui/FormulaText.tsx'
import { HowToRead } from '../HowToRead.tsx'
import { FactorSymbol, FactorTerm } from '../heatmap/FactorSymbol.tsx'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import { missingLook, noteLook } from '../blocks/blockLooks.ts'
import { noFigure } from '../blocks/blockText.ts'
import { DotBarKeyMark, GuideKeyMark, StripKeyMark } from '../blocks/DotStrip.tsx'
import { cardsOnlyLook, Legend, LegendItem, LegendSample } from '../blocks/Legend.tsx'
import type { DoublingAxis } from '../blocks/stripAxis.ts'
import { stripAxisText } from '../blocks/stripAxis.ts'
import { StripList } from '../blocks/StripList.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { EventRow } from './eventTimeByUsers.ts'
import {
  eventAxisOf,
  eventColumnsOf,
  eventNotes,
  eventRowSpeech,
  eventRowsOf,
  eventStripCellsOf,
  fasterThanUsersText,
  growsFasterThanUsers,
  growthFormatOf,
  growthShare,
  guidesPerUsersRatio,
  isEventTimeMeasured,
  usersRatioOf,
  usersTimesText,
} from './eventTimeByUsers.ts'
import {
  captionUsersText,
  namedUserCountsText,
  userPathText,
  userSpanText,
  usersText,
} from './userCountText.ts'

const fasterLook = 'font-bold text-warn'

type GrowthProps = {
  row: EventRow
  usersRatio: number | null
  growthFormat: RatioFormat
}

function GrowthText({ row, usersRatio, growthFormat }: GrowthProps) {
  if (row.growth === null) return <span className={missingLook}>{noFigure.text}</span>
  return (
    <span className={growsFasterThanUsers(row.growth, usersRatio) ? fasterLook : ''}>
      {growthFormat(row.growth)}
    </span>
  )
}

function GrowthColumnHeader({ userCounts }: { userCounts: readonly number[] }) {
  return (
    <span className="flex items-end justify-between gap-3">
      <span>Library</span>
      <span className="text-right">
        growth
        <span className="block">{userSpanText(userCounts)}</span>
      </span>
    </span>
  )
}

function LibraryGrowth({ color, ...growth }: GrowthProps & { color: string }) {
  const { row, usersRatio } = growth
  return (
    <div className="space-y-1.25 max-lg:pb-1.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 sm:max-lg:justify-start">
        <LibraryName technology={row.technology} />
        <span aria-hidden="true">
          <GrowthText {...growth} />
        </span>
      </div>
      <DotBar share={growthShare(row.growth, usersRatio)} color={color} />
    </div>
  )
}

function rangeSpeechOf({ startText, endText }: DoublingAxis) {
  return `strips: from ${startText} to ${endText}`
}

function guideSpeechOf({ factorPerGuide }: DoublingAxis) {
  return `log scale: each dotted line is ${countText(factorPerGuide)} times the one before it`
}

type EventLegendProps = {
  rows: readonly EventRow[]
  userCounts: readonly number[]
  usersRatio: number | null
  axis: DoublingAxis
}

function EventLegend({ rows, userCounts, usersRatio, axis }: EventLegendProps) {
  const first = userCounts[0]
  const last = userCounts.at(-1)
  return (
    <Legend>
      <LegendItem mark={<StripKeyMark points={userCounts} />}>
        <ReadAs
          text={`each strip: ticks at ${namedUserCountsText(userCounts.slice(0, -1), userCounts)}, then a square at ${namedUserCountsText(userCounts.slice(-1), userCounts)}`}
        >
          {userPathText(userCounts)}
        </ReadAs>
      </LegendItem>
      {first === undefined || last === undefined || usersRatio === null ? null : (
        <>
          <LegendItem mark={<LegendSample>×n</LegendSample>}>
            <ReadAs
              text={`growth: event time at ${usersText(last)} divided by event time at ${usersText(first)}; where a growth is printed, the longer the line, the higher it is`}
            >
              <Measured>t</Measured>
              <Subscript>{countText(last)}</Subscript> ÷ <Measured>t</Measured>
              <Subscript>{countText(first)}</Subscript>, the line length
            </ReadAs>
          </LegendItem>
          <LegendItem mark={<DotBarKeyMark />}>
            <ReadAs
              text={`growth bar: growth divided by ${fixedRatioText(usersRatio)}, the growth of the users from ${countText(first)} to ${usersText(last)}`}
            >
              ×n ÷ {fixedRatioText(usersRatio)}, the users
            </ReadAs>
          </LegendItem>
        </>
      )}
      <LegendItem mark={<GuideKeyMark />}>
        <ReadAs text={guideSpeechOf(axis)}>{axis.factorText} per dotted line, log scale</ReadAs>
      </LegendItem>
      <LegendItem
        className={cardsOnlyLook}
        mark={
          <LegendSample>
            <FactorSymbol factor="eventTime" />
          </LegendSample>
        }
      >
        <ReadAs text={rangeSpeechOf(axis)}>{stripAxisText(axis)}</ReadAs>
      </LegendItem>
      {rows.some((row) => growsFasterThanUsers(row.growth, usersRatio)) ? (
        <LegendItem mark={<span className={fasterLook}>×</span>}>{fasterThanUsersText}</LegendItem>
      ) : null}
      <LegendItem>lower is better ↓</LegendItem>
    </Legend>
  )
}

type EventHowToReadProps = {
  userCounts: readonly number[]
  usersRatio: number | null
  keyMetricsUserCount: number | null
  axis: DoublingAxis | null
}

function EventHowToRead({
  userCounts,
  usersRatio,
  keyMetricsUserCount,
  axis,
}: EventHowToReadProps) {
  const first = userCounts[0] ?? 0
  const last = userCounts.at(-1) ?? 0
  const ratioText = usersRatio === null ? null : fixedRatioText(usersRatio)
  const timesText = usersRatio === null ? null : usersTimesText(usersRatio)
  return (
    <HowToRead method="event-time">
      <p>
        Each value is the main-thread time of one board event, filter and sort changes aside, from
        the dispatch until everything it caused has finished, averaged over the first{' '}
        {secondsText(eventTimeWindowMs)} of the ramp, when every user still has a row on screen.
        Each value is the median of the counted runs at that user count
        {keyMetricsUserCount === null
          ? ''
          : `; at ${usersText(keyMetricsUserCount)} it is the Event time of ${resultsSections.keyMetrics.title} at app scale ${userCountSweepScale}, CPU ×${userCountSweepCpu}, with the same digits`}
        .
      </p>
      <p>
        Growth divides a library’s time at <Unbroken>{usersText(last)}</Unbroken> by its time at{' '}
        {countText(first)}, a ratio of medians, so it needs a reading at both ends.
        {ratioText === null || timesText === null ? null : (
          <>
            {' '}
            With {timesText} the users, {ratioText} would mean every user costs the same at any
            size; less means part of each event does not grow with the board. The bar under the name
            runs from 0 to {ratioText}, so a full bar grows as fast as the users; a growth above it,
            a time that grows {fasterThanUsersText}, prints in bold and color.
          </>
        )}{' '}
        Growth compares a library only with itself, so a small one can still belong to a slow
        library: where its line stands tells how long an event takes.
      </p>
      {axis === null ? null : (
        <p>
          Every library has one strip, the same axis from {axis.startText} to{' '}
          <Unbroken>{axis.endText}</Unbroken>. The ticks mark its time at{' '}
          {namedUserCountsText(userCounts.slice(0, -1), userCounts)}, the square at{' '}
          {usersText(last)}, and the line runs from the lowest of these times to the highest. It is
          a log scale: each dotted line is {axis.factorText} the one before it, so the same growth
          has the same length anywhere on the strip
          {usersRatio === null || ratioText === null
            ? ''
            : `, and ${ratioText}, the growth of the users, would span ${countText(guidesPerUsersRatio(usersRatio, axis))} gaps between dotted lines`}
          . A library without a growth has a line for a part of the range, so its length does not
          compare. The distance between two libraries is a ratio too, not a number of milliseconds.
          One dot is one step of the axis, not an exact number: the exact time stands under its
          mark, moved aside where two would touch; if a time falls as the users grow or a user count
          has no reading, every time names its user count.
        </p>
      )}
      <p>
        Every library renders the same rows, so part of each time is React’s and the same in every
        library; only the differences between libraries are the library’s own. Lower is better.
      </p>
    </HowToRead>
  )
}

type EventTimeByUsersProps = {
  sweep: UserCountSweep
  visibleTechnologies: readonly string[]
  palette: Palette
  keyMetricsUserCount: number | null
}

export function EventTimeByUsers({
  sweep,
  visibleTechnologies,
  palette,
  keyMetricsUserCount,
}: EventTimeByUsersProps) {
  const nameOf = (technology: string) => palette.of(technology).label
  const colorOf = (technology: string) => palette.of(technology).color
  const { userCounts } = sweep
  const usersRatio = usersRatioOf(userCounts)
  const axis = isEventTimeMeasured(sweep) ? eventAxisOf(sweep) : null
  const howToRead = (
    <EventHowToRead
      userCounts={userCounts}
      usersRatio={usersRatio}
      keyMetricsUserCount={keyMetricsUserCount}
      axis={axis}
    />
  )
  const lead = (
    <>
      Main-thread time of <MethodLink to="event-time">one board event</MethodLink> in the first{' '}
      {secondsText(eventTimeWindowMs)} of the ramp, and how many times it grows;{' '}
      <MethodLink to="repeats">medians of the counted runs</MethodLink>.
    </>
  )
  if (axis === null) {
    return (
      <ResultsBlock title={<FactorTerm factor="eventTime" />} lead={lead}>
        <p className={noteLook}>Not measured in this pass.</p>
        {howToRead}
      </ResultsBlock>
    )
  }
  const rows = eventRowsOf(sweep, visibleTechnologies)
  const columns = eventColumnsOf(sweep)
  const growthFormat = growthFormatOf(sweep)
  const notes = eventNotes(rows, userCounts, nameOf)
  const caption = `Event time growth per library, then the event time ${captionUsersText}, in ms`
  return (
    <ResultsBlock title={<FactorTerm factor="eventTime" />} lead={lead}>
      {rows.length === 0 ? null : (
        <>
          <EventLegend rows={rows} userCounts={userCounts} usersRatio={usersRatio} axis={axis} />
          <StripList
            caption={caption}
            rows={rows}
            rowTechnology={({ technology }) => technology}
            nameHeader={<GrowthColumnHeader userCounts={userCounts} />}
            ruler={{
              name: <FactorSymbol factor="eventTime" />,
              startText: axis.startText,
              guides: axis.guides,
              speech: rangeSpeechOf(axis),
            }}
            nameCell={(row) => (
              <LibraryGrowth
                row={row}
                usersRatio={usersRatio}
                growthFormat={growthFormat}
                color={colorOf(row.technology)}
              />
            )}
            cells={(row) => eventStripCellsOf(row, userCounts, columns, axis)}
            speech={(row) => eventRowSpeech(row, userCounts, columns, growthFormat, usersRatio)}
            colorOf={colorOf}
          />
        </>
      )}
      {notes.length === 0 && rows.length > 0 ? null : (
        <div className={noteLook}>
          {rows.length === 0 ? <p>No library shown has an event time reading.</p> : null}
          {notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
        </div>
      )}
      {howToRead}
    </ResultsBlock>
  )
}
