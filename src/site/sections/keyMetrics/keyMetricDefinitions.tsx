import type { ReactNode } from 'react'
import type { CellStats } from '../../../analysis/cellStats.ts'
import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import { fullDeliveryPercent } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import type { Spread } from '../../../analysis/spread.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import type { ChartLook, ValueAxis } from '../../charts/chartTypes.ts'
import { MarkLineSample } from '../../charts/DotSample.tsx'
import { shownFactors } from '../../data/factorOrder.ts'
import { secondsText } from '../../methodology/facts/describe.ts'
import { eventTimeWindowMs } from '../../methodology/facts/harnessFacts.ts'
import type { Palette } from '../../palette/palette.ts'
import { Unbroken } from '../blocks/Unbroken.tsx'
import { factorMethods } from '../heatmap/factorDetails.ts'
import { FactorSymbol } from '../heatmap/FactorSymbol.tsx'
import { noticeableDelayText } from '../internals/longestWait.ts'
import { ColumnsReading } from '../metricCharts/ColumnsReading.tsx'
import {
  headroomLimitLines,
  headroomLineReading,
  headroomLinesLimit,
  largestRoomFormula,
  lostEventsRoomNote,
} from '../metricCharts/headroomLines.ts'
import { tableNote } from '../metricCharts/directionNote.ts'
import type { Direction } from '../metricCharts/directionNote.ts'
import type { MetricChart } from '../metricCharts/MetricCharts.tsx'
import { isMeasuredAtAnyScale, pointsByScale } from '../metricCharts/scalePoints.ts'
import { AxisNote } from './AxisNote.tsx'
import type { SpreadReader } from '../metricCharts/scalePoints.ts'

export type KeyMetric<Factor extends CurrentFactor = CurrentFactor> = {
  factor: Factor
  title: string
  axis: ValueAxis
  better: Direction
  read: SpreadReader
  howToRead: ReactNode
  look?: ChartLook
}

const eventTimeWindow = secondsText(eventTimeWindowMs)

const seeLostEvents = 'Lost events shows how far the library fell behind.'

const sharedClimb =
  'every library renders the same growing app, so part of the climb is shared: compare the groups with each other.'

function lostEventsOf({ deliveredPercent }: CellStats): Spread {
  return {
    median: fullDeliveryPercent - deliveredPercent.median,
    min: fullDeliveryPercent - deliveredPercent.max,
    max: fullDeliveryPercent - deliveredPercent.min,
  }
}

const mountTime: KeyMetric<'mountTime'> = {
  factor: 'mountTime',
  title: 'Mount time',
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  better: 'lower',
  read: (stats) => stats.mountTimeMs,
  howToRead: (
    <>
      <p>
        <FactorSymbol factor="mountTime" /> = create the store + render the board and the app +
        subscribe the components, before the first event. One reading per run; work a library puts
        off to a later task is not counted.
      </p>
      <ColumnsReading shape="climbing">climbing: {sharedClimb}</ColumnsReading>
    </>
  ),
}

const filterSort: KeyMetric<'filterSort'> = {
  factor: 'filterSort',
  title: 'Filter & sort',
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  better: 'lower',
  read: (stats) => stats.filterSortEventTimeMs,
  howToRead: (
    <>
      <p>
        <FactorSymbol factor="filterSort" /> = main-thread time of one filter or sort change: the
        board rebuilds its list, and users enter and leave the screen. Every delivered change of the
        run counts; all of them fall outside the Event time window.
      </p>
      <ColumnsReading shape="climbing">
        climbing: the rest of the app slows this work down too.
      </ColumnsReading>
      <ColumnsReading shape="missing">
        no column: no change was delivered at that scale, so none could be timed. {seeLostEvents}
      </ColumnsReading>
    </>
  ),
}

const eventTime: KeyMetric<'eventTime'> = {
  factor: 'eventTime',
  title: 'Event time',
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  better: 'lower',
  read: (stats) => stats.boardEventTimeMs,
  howToRead: (
    <>
      <p>
        <FactorSymbol factor="eventTime" /> = main-thread time of one board event, from the dispatch
        to the end of the React commit: the mean of the first {eventTimeWindow} of the ramp.
      </p>
      <ColumnsReading shape="flat">flat: the growing app leaves the board alone.</ColumnsReading>
      <ColumnsReading shape="climbing">
        climbing: every event pays for the rest of the app too.
      </ColumnsReading>
      <ColumnsReading shape="missing">
        no column: some of these events were never delivered at that scale, so they could not be
        timed. {seeLostEvents}
      </ColumnsReading>
    </>
  ),
}

const uiLatency: KeyMetric<'uiLatency'> = {
  factor: 'uiLatency',
  title: 'UI latency p95',
  axis: { kind: 'log', unit: 'ms', minRange: 100 },
  better: 'lower',
  read: (stats) => stats.uiLatencyP95Ms,
  howToRead: (
    <>
      <p>
        <FactorSymbol factor="uiLatency" /> = commit − due: from the moment an event was due to the
        commit that puts it on screen. p95: 95% of events are at least this fast. From about{' '}
        <Unbroken>{noticeableDelayText}</Unbroken> the delay is easy to notice.
      </p>
      <p>
        Events that were never delivered are not counted, so in a run that lost events the delay is
        even longer.
      </p>
    </>
  ),
}

const load: KeyMetric<'load'> = {
  factor: 'load',
  title: 'Main-thread load',
  axis: { kind: 'linear', unit: '%', minRange: 100 },
  better: 'lower',
  read: (stats) => stats.endLoadPercent,
  howToRead: (
    <>
      <p>
        <FactorSymbol factor="load" /> = ms spent on events ÷ <Unbroken>1,000 ms</Unbroken>, the
        mean of the last <Unbroken>{endLoadWindowSeconds} s</Unbroken> of the ramp, when the stream
        is at its densest.
      </p>
      <p>
        <Unbroken>
          <MarkLineSample /> <strong>{headroomLimitLines.lines[0]?.label}</strong>:
        </Unbroken>{' '}
        <Unbroken>{largestRoomFormula}</Unbroken>. {headroomLineReading}
      </p>
      <p>{headroomLinesLimit}</p>
    </>
  ),
  look: { limitLines: headroomLimitLines },
}

const lostEvents: KeyMetric<'lostEvents'> = {
  factor: 'lostEvents',
  title: 'Lost events',
  axis: { kind: 'linear', unit: '%', minRange: 100 },
  better: 'lower',
  read: lostEventsOf,
  howToRead: (
    <>
      <p>
        <FactorSymbol factor="lostEvents" /> = 100% − delivered: the share of scheduled events that
        had not reached the store when the run was stopped, shortly after the schedule ended.
      </p>
      <ColumnsReading shape="zero">
        small dots at the bottom are 0%: the library kept up with the stream, even if events waited
        on the way; UI latency shows that delay.
      </ColumnsReading>
      <ColumnsReading shape="climbing">
        above 0% it never caught up, so its other numbers count only the events it handled.
      </ColumnsReading>
    </>
  ),
}

export const keyMetrics: { readonly [Factor in CurrentFactor]: KeyMetric<Factor> } = {
  mountTime,
  filterSort,
  eventTime,
  uiLatency,
  load,
  lostEvents,
}

export function keyMetricChart(
  metric: KeyMetric,
  grid: StatsByScale,
  shown: readonly string[],
  palette: Palette,
): MetricChart<CurrentFactor> {
  const shownRows = grid.rows.filter((row) => shown.includes(row.technology))
  return {
    ...metric,
    id: metric.factor,
    tab: metric.title,
    method: factorMethods[metric.factor],
    note: <AxisNote axis={metric.axis} better={metric.better} look={metric.look} />,
    tableNote: tableNote(metric.better),
    series: shownRows.map((row) => ({
      style: palette.of(row.technology),
      points: pointsByScale(row, metric.read),
    })),
    passSeries: grid.rows.map((row) => ({ points: pointsByScale(row, metric.read) })),
    footnote:
      metric.factor === 'load'
        ? lostEventsRoomNote(
            shownRows.map((row) => ({ technology: row.technology, cells: row.byScale })),
            palette,
          )
        : null,
  }
}

export function keyMetricsFor(grid: StatsByScale): KeyMetric[] {
  return shownFactors
    .map((factor) => keyMetrics[factor])
    .filter((metric) => isMeasuredAtAnyScale(grid, metric.read))
}
