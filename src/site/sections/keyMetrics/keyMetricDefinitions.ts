import type { CellStats } from '../../../analysis/cellStats.ts'
import { headroomLoadLimits } from '../../../analysis/headroom.ts'
import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import type { Spread } from '../../../analysis/spread.ts'
import type { StatsByScale, TechnologyStatsRow } from '../../../analysis/statsByScale.ts'
import { chartColumns } from '../../charts/chartColumns.ts'
import type { ChartColumns } from '../../charts/chartColumns.ts'
import type { ValueAxis } from '../../charts/chartTypes.ts'
import type { Palette } from '../../palette/palette.ts'
import type { MethodTarget } from '../MethodLink.tsx'
import { directionNote } from '../metricCharts/directionNote.ts'
import type { Direction } from '../metricCharts/directionNote.ts'
import type { MetricChart } from '../metricCharts/MetricCharts.tsx'

export type KeyMetricId = 'delivered' | 'event' | 'load' | 'latency' | 'mount'

export type KeyMetric = {
  id: KeyMetricId
  tab: string
  title: string
  axis: ValueAxis
  better: Direction
  isWide: boolean
  read: (stats: CellStats) => Spread | null
  howToRead: string
  method: MethodTarget
}

const delivered: KeyMetric = {
  id: 'delivered',
  tab: 'Delivered',
  title: 'Events delivered',
  axis: { kind: 'linear', unit: '%', minRange: 100 },
  better: 'higher',
  isWide: true,
  read: (stats) => stats.deliveredPercent,
  method: 'delivered-share',
  howToRead:
    'The share of all scheduled events that reached the store before the run ended. 100% means the library kept up with the stream, even if it fell behind for a while on the way; UI latency shows that lag. Below 100% the library never caught up and the run was stopped, so its other metrics only count the events it did handle.',
}

const eventTime: KeyMetric = {
  id: 'event',
  tab: 'Event',
  title: 'Event time',
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  better: 'lower',
  isWide: false,
  read: (stats) => stats.boardEventTimeMs,
  method: 'event-time',
  howToRead:
    'Main-thread time for one board update, from the dispatch to the end of the React commit, averaged over the first seconds of the ramp. A flat line means the growing app leaves the board alone; a line that climbs to the right means every event pays for the rest of the app too.',
}

const load: KeyMetric = {
  id: 'load',
  tab: 'Load',
  title: 'Main-thread load',
  axis: { kind: 'linear', unit: '%', minRange: 100 },
  better: 'lower',
  isWide: false,
  read: (stats) => stats.endLoadPercent,
  method: 'main-thread-load',
  howToRead: `How much of each second the main thread spends on events over the last ${endLoadWindowSeconds} s of the ramp, when the stream is at its densest. Lower leaves more room for everything else. From about ${headroomLoadLimits.minimal}% there is no room left: events wait in a queue and UI latency grows.`,
}

const latency: KeyMetric = {
  id: 'latency',
  tab: 'Latency',
  title: 'UI latency p95',
  axis: { kind: 'log', unit: 'ms', minRange: 100 },
  better: 'lower',
  isWide: false,
  read: (stats) => stats.uiLatencyP95Ms,
  method: 'ui-latency',
  howToRead:
    'Time from the moment an event was due to the commit that puts it on screen; 95% of updates arrive at least this fast. Past about 100 ms the delay is easy to notice. Events that were never delivered are not counted, so a run below 100% delivered lags even more than this.',
}

const mountTime: KeyMetric = {
  id: 'mount',
  tab: 'Mount',
  title: 'Mount time',
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  better: 'lower',
  isWide: false,
  read: (stats) => stats.mountTimeMs,
  method: 'mount-time',
  howToRead:
    'Time to start the page before the first event: create the store, render the board and the rest of the app, and subscribe every component to its data. Part of the growth is shared by all libraries, since they render the same components, so compare slopes and the gaps between lines. Work a library defers to a later task is not counted. One reading per run.',
}

const everyScaleMetric: readonly KeyMetric[] = [eventTime, load, latency, mountTime]

export const keyMetrics: Readonly<Record<KeyMetricId, KeyMetric>> = {
  delivered,
  event: eventTime,
  load,
  latency,
  mount: mountTime,
}

export function keyMetricPoints(metric: KeyMetric, row: TechnologyStatsRow) {
  return row.byScale.map((stats) => (stats === null ? null : metric.read(stats)))
}

export function keyMetricChart(
  metric: KeyMetric,
  grid: StatsByScale,
  shown: readonly string[],
  palette: Palette,
): MetricChart<KeyMetricId> {
  return {
    ...metric,
    note: directionNote(metric.axis, metric.better),
    series: grid.rows
      .filter((row) => shown.includes(row.technology))
      .map((row) => ({ style: palette.of(row.technology), points: keyMetricPoints(metric, row) })),
    passSeries: grid.rows.map((row) => ({ points: keyMetricPoints(metric, row) })),
  }
}

export function keyMetricColumns(metric: KeyMetric, grid: StatsByScale): ChartColumns {
  return chartColumns(
    grid.rows.map((row) => ({ points: keyMetricPoints(metric, row) })),
    metric.axis.unit,
    grid.scales.length,
  )
}

function isMeasured(metric: KeyMetric, grid: StatsByScale) {
  return grid.rows.some((row) =>
    row.byScale.some((stats) => stats !== null && metric.read(stats) !== null),
  )
}

export function keyMetricsFor(cpuSlowdown: number, grid: StatsByScale): KeyMetric[] {
  const candidates = cpuSlowdown > 1 ? [delivered, ...everyScaleMetric] : everyScaleMetric
  return candidates.filter((metric) => isMeasured(metric, grid))
}
