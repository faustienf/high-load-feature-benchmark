import type { CellStats } from '../../../analysis/cellStats.ts'
import { relativeToFirst } from '../../../analysis/relativeToFirst.ts'
import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import { blockSeconds, fullDeliveryPercent } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import type { Spread } from '../../../analysis/spread.ts'
import type { StatsByScale, TechnologyStatsRow } from '../../../analysis/statsByScale.ts'
import type { LineChartLook, ValueAxis } from '../../charts/chartTypes.ts'
import { exactSpread } from '../../charts/spreadValues.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import { listText } from '../../format/listText.ts'
import { secondsText } from '../../methodology/facts/describe.ts'
import { eventTimeWindowMs } from '../../methodology/facts/harnessFacts.ts'
import type { Palette } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { factorMethods } from '../heatmap/factorDetails.ts'
import { directionNote } from '../metricCharts/directionNote.ts'
import {
  headroomHowToRead,
  headroomLimitLines,
  lostEventsRoomNote,
} from '../metricCharts/headroomLines.ts'
import type { Direction } from '../metricCharts/directionNote.ts'
import type { ChartView, MetricChart } from '../metricCharts/MetricCharts.tsx'
import { isMeasuredAtAnyScale, pointsByScale } from '../metricCharts/scalePoints.ts'
import { GrowthFormula } from './GrowthFormula.tsx'
import type { SpreadReader } from '../metricCharts/scalePoints.ts'

export type KeyMetric<Factor extends CurrentFactor = CurrentFactor> = {
  factor: Factor
  title: string
  axis: ValueAxis
  better: Direction
  read: SpreadReader
  howToRead: string
  look?: LineChartLook
  growth?: GrowthText
}

type GrowthText = Pick<ChartView, 'title' | 'howToRead'>

const leastScalesForGrowth = 2

const growthParts = {
  note: <GrowthFormula />,
  axis: { kind: 'linear', unit: '×', minRange: 2 },
  look: { hasWhiskers: false, referenceLine: { value: 1, label: '×1' } },
  readoutNote: <GrowthFormula />,
} as const satisfies Pick<ChartView, 'note' | 'axis' | 'look' | 'readoutNote'>

const eventTimeWindow = secondsText(eventTimeWindowMs)

const comparesWithItself =
  'A flat line can still belong to a slow library, because it compares a library only with itself; the times themselves are the other view.'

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
  howToRead:
    'Time to start the page before the first event: create the store, render the board and the rest of the app, and subscribe every component to its data. Part of the growth is shared by all libraries, since they render the same components, so compare slopes and the gaps between lines. Work a library defers to a later task is not counted. One reading per run.',
  growth: {
    title: 'Mount time growth',
    howToRead: `How many times longer the page takes to start than at the smallest scale this library measured. On the ×1 line the growing app adds nothing to the start; ×2 means mounting takes twice as long. Every library renders the same growing app, so part of the climb is shared: compare the lines with each other. ${comparesWithItself} Each point is a ratio of medians, so it has no run range.`,
  },
}

const filterSort: KeyMetric<'filterSort'> = {
  factor: 'filterSort',
  title: 'Filter & sort',
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  better: 'lower',
  read: (stats) => stats.filterSortEventTimeMs,
  howToRead:
    'Main-thread time for a filter or sort change: the board rebuilds its list, and users enter and leave the screen. These changes fall outside the Event time window, and every delivered change in the run counts. A line that climbs to the right means the rest of the app slows this work down as well. A line that stops means no filter or sort change was delivered at the next scales, so none could be timed: Lost events shows how far the library fell behind.',
}

const eventTime: KeyMetric<'eventTime'> = {
  factor: 'eventTime',
  title: 'Event time',
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  better: 'lower',
  read: (stats) => stats.boardEventTimeMs,
  howToRead: `Main-thread time for one board event, from the dispatch to the end of the React commit, averaged over the first ${eventTimeWindow} of the ramp. A flat line means the growing app leaves the board alone; a line that climbs to the right means every event pays for the rest of the app too. A line that stops means some of those events were never delivered at the next scales, so they could not be timed: Lost events shows how far the library fell behind.`,
  growth: {
    title: 'Event time growth',
    howToRead: `How many times longer one board event takes than at the smallest scale this library measured. On the ×1 line the growing app costs the board nothing; ×2 means every event takes twice as long, and below ×1 it got faster. A steeper climb means the rest of the app slows this library down more. ${comparesWithItself} It reads the same first ${eventTimeWindow} of the ramp as the times, and each point is a ratio of medians, so it has no run range.`,
  },
}

const uiLatency: KeyMetric<'uiLatency'> = {
  factor: 'uiLatency',
  title: 'UI latency p95',
  axis: { kind: 'log', unit: 'ms', minRange: 100 },
  better: 'lower',
  read: (stats) => stats.uiLatencyP95Ms,
  howToRead: `Time from the moment an event was due to the commit that puts it on screen; 95% of events arrive at least this fast. Past about 100 ms the delay is easy to notice. Events that were never delivered are not counted, so in a run that lost events the delay is even longer than this. The Score judges the slowest response in each ${blockSeconds}-second block of the details run instead; the ${resultsSections.heatmap.title} shows those.`,
}

const load: KeyMetric<'load'> = {
  factor: 'load',
  title: 'Main-thread load',
  axis: { kind: 'linear', unit: '%', minRange: 100 },
  better: 'lower',
  read: (stats) => stats.endLoadPercent,
  howToRead: `How much of each second the main thread spends on events over the last ${endLoadWindowSeconds} s of the ramp, when the stream is at its densest. The Score judges the mean load of each ${blockSeconds}-second block of the details run instead; the ${resultsSections.heatmap.title} shows those. ${headroomHowToRead}`,
  look: { limitLines: headroomLimitLines },
}

const lostEvents: KeyMetric<'lostEvents'> = {
  factor: 'lostEvents',
  title: 'Lost events',
  axis: { kind: 'linear', unit: '%', minRange: 100 },
  better: 'lower',
  read: lostEventsOf,
  howToRead:
    'The share of scheduled events that had not reached the store when the run was stopped, shortly after the schedule ended: 100% minus the delivered share. 0% means the library kept up with the stream, even if it fell behind for a while on the way; UI latency shows that delay. Above 0% the library never caught up, so its other numbers count only the events it did handle.',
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
    note: directionNote(metric.axis, metric.better),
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
