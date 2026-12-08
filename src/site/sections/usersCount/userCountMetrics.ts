import type { CellStats } from '../../../analysis/cellStats.ts'
import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import type { Spread } from '../../../analysis/spread.ts'
import type { UserCountGrowth, UserCountRow } from '../../../analysis/userCountSweep.ts'
import { growthPer100Users } from '../../../analysis/userCountSweep.ts'
import type { ValueAxis } from '../../charts/chartTypes.ts'
import { secondsText } from '../../methodology/facts/describe.ts'
import { eventTimeWindowMs } from '../../methodology/facts/harnessFacts.ts'
import type { Palette } from '../../palette/palette.ts'
import type { MethodTarget } from '../MethodLink.tsx'
import { directionNote } from '../metricCharts/directionNote.ts'
import type { MetricChart } from '../metricCharts/MetricCharts.tsx'

export type UserCountMetricId = 'event' | 'load' | 'mount' | 'heap' | 'derive'

export type UserCountMetric = {
  id: UserCountMetricId
  tab: string
  title: string
  axis: ValueAxis
  read: (stats: CellStats) => Spread | null
  howToRead: string
  method: MethodTarget
}

export type GrowthUnit = 'ms' | 'MB'

export type GrowthMetric = {
  id: UserCountMetricId
  tab: string
  title: string
  unit: GrowthUnit
  read: (stats: CellStats) => Spread | null
}

const eventTime: UserCountMetric = {
  id: 'event',
  tab: 'Event',
  title: 'Time per board event',
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  read: (stats) => stats.boardEventTimeMs,
  method: 'event-time',
  howToRead: `Main-thread time for one board update in the first ${secondsText(eventTimeWindowMs)} of the ramp, when every user still has a row on screen. Each step to the right has four times as many users and the scale is logarithmic, so a line that climbs as steeply as the user count means every row costs the same; a flatter line grows slower than the board.`,
}

const endLoad: UserCountMetric = {
  id: 'load',
  tab: 'Load',
  title: 'Load at the end of the ramp',
  axis: { kind: 'linear', unit: '%', minRange: 100 },
  read: (stats) => stats.endLoadPercent,
  method: 'main-thread-load',
  howToRead: `How much of each second the main thread spends on events over the last ${endLoadWindowSeconds} s of the ramp, the same reading as in Headroom. Lower leaves more room; 100% means the library cannot keep up. By then a filter hides part of the board, so fewer rows are on screen than in Time per board event.`,
}

const mountTime: UserCountMetric = {
  id: 'mount',
  tab: 'Mount',
  title: 'Mount time',
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  read: (stats) => stats.mountTimeMs,
  method: 'mount-time',
  howToRead:
    'Time to start the page before the first event: create the store, render the board and subscribe every row to its data. Rendering the rows grows with the users for every library alike; what differs is the work each library sets up per user, such as one atom or store per user. Logarithmic scale.',
}

const retainedHeap: UserCountMetric = {
  id: 'heap',
  tab: 'Heap',
  title: 'Retained heap after mount',
  axis: { kind: 'linear', unit: 'MB', minRange: 1 },
  read: (stats) => stats.mountHeapMb,
  method: 'retained-heap',
  howToRead:
    'How much the JS heap grew while the page started, read after a forced garbage collection before and after. It grows with the number of atoms, stores and subscriptions a library keeps per user, so a lower and flatter line uses less memory. Readings that look like a failed measurement are left out of the median and the range.',
}

const deriveTime: UserCountMetric = {
  id: 'derive',
  tab: 'Derive',
  title: 'Derive time per run',
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  read: (stats) => stats.deriveMs,
  method: 'derive-time',
  howToRead:
    'Total time a run spent computing derived values. Filtering, sorting and sums over the board grow with the users for every library, and extra recomputes repeat that work. A library that delivered fewer events also computed less, so its total reads low. Logarithmic scale.',
}

export const userCountMetrics: readonly UserCountMetric[] = [
  eventTime,
  endLoad,
  mountTime,
  retainedHeap,
  deriveTime,
]

export const growthMetrics: readonly GrowthMetric[] = [
  { id: 'event', tab: 'Event', title: 'Time per board event', unit: 'ms', read: eventTime.read },
  { id: 'mount', tab: 'Mount', title: 'Mount time', unit: 'ms', read: mountTime.read },
  { id: 'heap', tab: 'Heap', title: 'Retained heap', unit: 'MB', read: retainedHeap.read },
]

function hasReading(row: UserCountRow, read: (stats: CellStats) => Spread | null) {
  return row.byUserCount.some((stats) => stats !== null && read(stats) !== null)
}

export function measuredUserCountMetrics(rows: readonly UserCountRow[]) {
  return userCountMetrics.filter((metric) => rows.some((row) => hasReading(row, metric.read)))
}

export function unmeasuredUserCountMetrics(rows: readonly UserCountRow[]) {
  return userCountMetrics.filter((metric) => !rows.some((row) => hasReading(row, metric.read)))
}

export function pointsOf(row: UserCountRow, read: (stats: CellStats) => Spread | null) {
  return row.byUserCount.map((stats) => (stats === null ? null : read(stats)))
}

export function growthOf(
  userCounts: readonly number[],
  row: UserCountRow,
  metric: GrowthMetric,
): UserCountGrowth | null {
  return growthPer100Users(userCounts, row.byUserCount, metric.read)
}

export function growthMetricsWithSlope(
  userCounts: readonly number[],
  rows: readonly UserCountRow[],
) {
  return growthMetrics.filter((metric) =>
    rows.some((row) => growthOf(userCounts, row, metric) !== null),
  )
}

export function userCountChartOf(
  metric: UserCountMetric,
  rows: readonly UserCountRow[],
  passRows: readonly UserCountRow[],
  palette: Palette,
): MetricChart<UserCountMetricId> {
  return {
    ...metric,
    note: directionNote(metric.axis),
    series: rows.map((row) => ({
      style: palette.of(row.technology),
      points: pointsOf(row, metric.read),
    })),
    passSeries: passRows.map((row) => ({ points: pointsOf(row, metric.read) })),
  }
}
