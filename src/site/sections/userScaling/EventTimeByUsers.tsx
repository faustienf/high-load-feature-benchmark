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
import { Measured, ReadAs, Subscript } from '../../ui/FormulaText.tsx'
import { Meter } from '../../ui/Meter.tsx'
import { shareOfLargest } from '../../ui/meterStyle.ts'
import { HowToRead } from '../HowToRead.tsx'
import { FactorTerm } from '../heatmap/FactorSymbol.tsx'
import { ArrowLine } from '../blocks/ArrowLine.tsx'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import { barLook, missingLook, noteLook } from '../blocks/blockLooks.ts'
import { noFigure, noReadingText } from '../blocks/blockText.ts'
import {
  cardsOnlyLook,
  Legend,
  LegendItem,
  LegendMeter,
  LegendSample,
  tableOnlyLook,
} from '../blocks/Legend.tsx'
import { ScaleCards } from '../blocks/ScaleCards.tsx'
import { ScaleTable, wideNameColumnRem } from '../blocks/ScaleTable.tsx'
import { ShareBar } from '../blocks/ShareBar.tsx'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { EventColumns, EventRow } from './eventTimeByUsers.ts'
import {
  eventColumnsOf,
  eventNotes,
  eventRowSpeech,
  eventRowsOf,
  eventTimeText,
  fasterThanUsersText,
  growsFasterThanUsers,
  growthFormatOf,
  growthShare,
  isEventTimeMeasured,
  largestEventMsOf,
  largestEventTimeText,
  usersRatioOf,
  usersTimesText,
} from './eventTimeByUsers.ts'
import { captionUsersText, userSpanText, usersText } from './userCountText.ts'

const fasterLook = 'font-bold text-warn'

type EventCellProps = {
  row: EventRow
  index: number
  columns: EventColumns
  largest: number
  color: string
}

function EventCell({ row, index, columns, largest, color }: EventCellProps) {
  const time = row.times[index] ?? null
  if (time === null) {
    return (
      <>
        <p className={missingLook}>{eventTimeText(row, index, columns)}</p>
        <ShareBar share={null} color={color} className={barLook} />
      </>
    )
  }
  return (
    <>
      <p>{eventTimeText(row, index, columns)}</p>
      <Meter
        share={shareOfLargest(time.median, largest)}
        fill={color}
        showsAnyValue
        className={barLook}
      />
    </>
  )
}

type GrowthProps = {
  row: EventRow
  usersRatio: number | null
  growthFormat: RatioFormat
}

function GrowthText({ row, usersRatio, growthFormat }: GrowthProps) {
  if (row.growth === null) return <span className={missingLook}>{noFigure.text}</span>
  const isFaster = growsFasterThanUsers(row.growth, usersRatio)
  return (
    <span className={isFaster ? fasterLook : ''}>
      {growthFormat(row.growth)}
      {isFaster ? <span className="sr-only">, {fasterThanUsersText}</span> : null}
    </span>
  )
}

function GrowthBar({
  row,
  usersRatio,
  color,
}: Omit<GrowthProps, 'growthFormat'> & { color: string }) {
  const share =
    row.growth === null || usersRatio === null ? null : growthShare(row.growth, usersRatio)
  return <ShareBar share={share} color={color} className={barLook} />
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

function LibraryGrowthCell({
  row,
  usersRatio,
  growthFormat,
  color,
}: GrowthProps & { color: string }) {
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="min-w-0">
          <LibraryName technology={row.technology} />
        </span>
        <span>
          <GrowthText row={row} usersRatio={usersRatio} growthFormat={growthFormat} />
        </span>
      </div>
      <GrowthBar row={row} usersRatio={usersRatio} color={color} />
    </div>
  )
}

type EventLegendProps = {
  rows: readonly EventRow[]
  userCounts: readonly number[]
  usersRatio: number | null
  largestTimeText: string | null
}

function EventLegend({ rows, userCounts, usersRatio, largestTimeText }: EventLegendProps) {
  const first = userCounts[0]
  const last = userCounts.at(-1)
  return (
    <Legend>
      {first === undefined || last === undefined || usersRatio === null ? null : (
        <>
          <LegendItem mark={<LegendSample>×n</LegendSample>}>
            <ReadAs
              text={`growth: event time at ${usersText(last)} divided by event time at ${usersText(first)}`}
            >
              <Measured>t</Measured>
              <Subscript>{countText(last)}</Subscript> ÷ <Measured>t</Measured>
              <Subscript>{countText(first)}</Subscript>
            </ReadAs>
          </LegendItem>
          <LegendItem mark={<LegendMeter share={0.25} />}>
            <ReadAs
              text={`growth bar: growth divided by ${fixedRatioText(usersRatio)}, the growth of the users from ${countText(first)} to ${usersText(last)}`}
            >
              ×n ÷ {fixedRatioText(usersRatio)} ({userSpanText(userCounts)})
            </ReadAs>
          </LegendItem>
        </>
      )}
      {rows.some((row) => growsFasterThanUsers(row.growth, usersRatio)) ? (
        <LegendItem mark={<span className={fasterLook}>×</span>}>{fasterThanUsersText}</LegendItem>
      ) : null}
      {largestTimeText === null ? null : (
        <LegendItem className={tableOnlyLook} mark={<LegendMeter share={0.5} />}>
          <ReadAs text={`time bar: event time divided by the largest, ${largestTimeText}`}>
            ms ÷ {largestTimeText}
          </ReadAs>
        </LegendItem>
      )}
      <LegendItem className={cardsOnlyLook}>ms at {userSpanText(userCounts)}</LegendItem>
      <LegendItem>lower is better ↓</LegendItem>
    </Legend>
  )
}

type EventHowToReadProps = {
  userCounts: readonly number[]
  usersRatio: number | null
  keyMetricsUserCount: number | null
}

function EventHowToRead({ userCounts, usersRatio, keyMetricsUserCount }: EventHowToReadProps) {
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
        {countText(first)}, a ratio of medians like the growth views of{' '}
        {resultsSections.keyMetrics.title}, so it needs a reading at both ends.
        {ratioText === null || timesText === null ? null : (
          <>
            {' '}
            With {timesText} the users, {ratioText} would mean every user costs the same at any
            size; less means part of each event does not grow with the board. A growth above{' '}
            {ratioText}, a time that grows {fasterThanUsersText}, prints in bold and color.
          </>
        )}{' '}
        Growth compares a library only with itself, so a small one can still belong to a slow
        library; the times are the other columns.
      </p>
      <p>
        {ratioText === null ? (
          'On'
        ) : (
          <>
            The growth bars run from 0 to {ratioText}, so a full bar grows as fast as the users; on
          </>
        )}{' '}
        a narrow screen a card shows the growth and its bar, and the times at each user count follow
        it. Every library renders the same rows, so part of each time is React’s and the same in
        every library; only the differences between libraries are the library’s own. Lower is
        better.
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
  const howToRead = (
    <EventHowToRead
      userCounts={userCounts}
      usersRatio={usersRatio}
      keyMetricsUserCount={keyMetricsUserCount}
    />
  )
  const lead = (
    <>
      Main-thread time of <MethodLink to="event-time">one board event</MethodLink> in the first{' '}
      {secondsText(eventTimeWindowMs)} of the ramp, and how many times it grows;{' '}
      <MethodLink to="repeats">medians of the counted runs</MethodLink>.
    </>
  )
  if (!isEventTimeMeasured(sweep)) {
    return (
      <ResultsBlock title={<FactorTerm factor="eventTime" />} lead={lead}>
        <p className={noteLook}>Not measured in this pass.</p>
        {howToRead}
      </ResultsBlock>
    )
  }
  const rows = eventRowsOf(sweep, visibleTechnologies)
  const columns = eventColumnsOf(sweep)
  const largest = largestEventMsOf(sweep)
  const growthFormat = growthFormatOf(sweep)
  const notes = eventNotes(rows, userCounts, nameOf)
  const caption = `Event time growth per library, then the event time ${captionUsersText}, in ms`
  return (
    <ResultsBlock title={<FactorTerm factor="eventTime" />} lead={lead}>
      {rows.length === 0 ? null : (
        <>
          <EventLegend
            rows={rows}
            userCounts={userCounts}
            usersRatio={usersRatio}
            largestTimeText={largestEventTimeText(sweep, columns)}
          />
          <ScaleTable
            caption={caption}
            scales={userCounts}
            rows={rows}
            rowKey={({ technology }) => technology}
            rowTechnology={({ technology }) => technology}
            nameHeader={<GrowthColumnHeader userCounts={userCounts} />}
            nameWidthRem={wideNameColumnRem}
            columnHeader={usersText}
            nameCell={(row) => (
              <LibraryGrowthCell
                row={row}
                usersRatio={usersRatio}
                growthFormat={growthFormat}
                color={colorOf(row.technology)}
              />
            )}
            scaleCell={(row, userCount) => (
              <EventCell
                row={row}
                index={userCounts.indexOf(userCount)}
                columns={columns}
                largest={largest}
                color={colorOf(row.technology)}
              />
            )}
          />
          <ScaleCards
            caption={caption}
            rows={rows}
            rowKey={({ technology }) => technology}
            rowTechnology={({ technology }) => technology}
            name={({ technology }) => <LibraryName technology={technology} />}
            headline={(row) => (
              <>
                <span aria-hidden="true">
                  <GrowthText row={row} usersRatio={usersRatio} growthFormat={growthFormat} />
                </span>
                <span className="sr-only">
                  {eventRowSpeech(row, userCounts, columns, growthFormat, usersRatio)}
                </span>
              </>
            )}
            visual={(row) => (
              <GrowthBar row={row} usersRatio={usersRatio} color={colorOf(row.technology)} />
            )}
            body={(row) => (
              <div aria-hidden="true">
                <ArrowLine
                  parts={userCounts.map((userCount, index) => {
                    const time = row.times[index] ?? null
                    const column = columns(index)
                    return {
                      scale: userCount,
                      value:
                        time === null
                          ? null
                          : { number: column.number(time.median), unit: column.unit },
                    }
                  })}
                  missingText={noReadingText}
                  pointText={usersText}
                />
              </div>
            )}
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
