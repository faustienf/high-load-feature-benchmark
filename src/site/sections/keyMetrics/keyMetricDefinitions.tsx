import type { ReactNode } from 'react'
import type { CellStats } from '../../../analysis/cellStats.ts'
import { relativeToFirst } from '../../../analysis/relativeToFirst.ts'
import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import { fullDeliveryPercent } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import type { Spread } from '../../../analysis/spread.ts'
import type { StatsByScale, TechnologyStatsRow } from '../../../analysis/statsByScale.ts'
import type { ChartLook, ValueAxis } from '../../charts/chartTypes.ts'
import { MarkLineSample } from '../../charts/DotSample.tsx'
import { exactSpread } from '../../charts/spreadValues.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { listText } from '../../format/listText.ts'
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
import type { Direction } from '../metricCharts/directionNote.ts'
import type { ChartView, MetricChart } from '../metricCharts/MetricCharts.tsx'
import { isMeasuredAtAnyScale, pointsByScale } from '../metricCharts/scalePoints.ts'
import { AxisNote } from './AxisNote.tsx'
import { GrowthFormula } from './GrowthFormula.tsx'
import type { SpreadReader } from '../metricCharts/scalePoints.ts'

export type KeyMetric<Factor extends CurrentFactor = CurrentFactor> = {
  factor: Factor
  title: string
  axis: ValueAxis
  better: Direction
  read: SpreadReader
  howToRead: ReactNode
  look?: ChartLook
  growth?: GrowthText
}

type GrowthText = Pick<ChartView, 'title' | 'howToRead'>

const leastScalesForGrowth = 2

const growthParts = {
  note: <GrowthFormula />,
  axis: { kind: 'linear', unit: '×', minRange: 2 },
  look: { hasSpread: false, referenceLine: { value: 1, label: '×1' } },
  readoutNote: <GrowthFormula />,
} as const satisfies Pick<ChartView, 'note' | 'axis' | 'look' | 'readoutNote'>

const eventTimeWindow = secondsText(eventTimeWindowMs)

const growthMeaning = (
  <p>
    <Unbroken>
      ×n = <GrowthFormula />
    </Unbroken>
    : the median at a scale over the median at the first scale this library measured. A ratio of
    medians has no run range, so there are no rings.
  </p>
)

const comparesWithItself = (
  <p>Flat is not fast: a library is compared only with itself. The times are under ms.</p>
)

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
  growth: {
    title: 'Mount time growth',
    howToRead: (
      <>
        {growthMeaning}
        <ColumnsReading shape="flat">
          flat at ×1: the growing app adds nothing to the start.
        </ColumnsReading>
        <ColumnsReading shape="doubling">
          up to ×2: mounting takes twice as long; {sharedClimb}
        </ColumnsReading>
        {comparesWithItself}
      </>
    ),
  },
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
  growth: {
    title: 'Event time growth',
    howToRead: (
      <>
        {growthMeaning}
        <ColumnsReading shape="flat">
          flat at ×1: the growing app costs the board nothing; below ×1 an event got faster.
        </ColumnsReading>
        <ColumnsReading shape="doubling">
          up to ×2: every event takes twice as long, since the rest of the app slows it down.
        </ColumnsReading>
        {comparesWithItself}
      </>
    ),
  },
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
        small dots at the bottom are 0%: the library kept up with the stream, even if it fell behind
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

export function growthPoints(metric: KeyMetric, row: TechnologyStatsRow) {
  const medians = pointsByScale(row, metric.read).map((spread) => spread?.median ?? null)
  return relativeToFirst(medians).map(exactSpread)
}

function hasGrowth(metric: KeyMetric, grid: StatsByScale) {
  return grid.rows.some(
    (row) =>
      growthPoints(metric, row).filter((point) => point !== null).length >= leastScalesForGrowth,
  )
}

function growthViewOf(
  metric: KeyMetric,
  grid: StatsByScale,
  shownRows: readonly TechnologyStatsRow[],
  palette: Palette,
): ChartView | undefined {
  if (metric.growth === undefined || !hasGrowth(metric, grid)) return undefined
  return {
    ...growthParts,
    ...metric.growth,
    series: shownRows.map((row) => ({
      style: palette.of(row.technology),
      points: growthPoints(metric, row),
    })),
    passSeries: grid.rows.map((row) => ({ points: growthPoints(metric, row) })),
  }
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
    growth: growthViewOf(metric, grid, shownRows, palette),
  }
}

export function keyMetricsFor(grid: StatsByScale): KeyMetric[] {
  return shownFactors
    .map((factor) => keyMetrics[factor])
    .filter((metric) => isMeasuredAtAnyScale(grid, metric.read))
}

export function growthNotes(metrics: readonly KeyMetric[], grid: StatsByScale): string[] {
  const withGrowth = metrics.filter((metric) => metric.growth !== undefined)
  if (withGrowth.length === 0) return []
  if (grid.scales.length < leastScalesForGrowth) {
    const titles = listText(withGrowth.map((metric) => metric.title))
    const verb = withGrowth.length === 1 ? 'has' : 'have'
    return [
      `${titles} ${verb} no growth view: growth compares a library with its own first scale, and this scenario has one scale.`,
    ]
  }
  return withGrowth
    .filter((metric) => !hasGrowth(metric, grid))
    .map((metric) => `${metric.title} has no growth view: no library has a reading at two scales.`)
}
