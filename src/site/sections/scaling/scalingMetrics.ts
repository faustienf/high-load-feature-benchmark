import type { CellStats } from '../../../analysis/cellStats.ts'
import { relativeToFirst } from '../../../analysis/relativeToFirst.ts'
import type { Spread } from '../../../analysis/spread.ts'
import type { StatsByScale, TechnologyStatsRow } from '../../../analysis/statsByScale.ts'
import type { LineChartLook, ValueAxis } from '../../charts/chartTypes.ts'
import { exactSpread } from '../../charts/spreadValues.ts'
import type { Palette } from '../../palette/palette.ts'
import type { MethodTarget } from '../MethodLink.tsx'
import type { MetricChart } from '../metricCharts/MetricCharts.tsx'
import { directionNote } from '../metricCharts/directionNote.ts'

export type ScalingMetricId = 'growth' | 'filter' | 'delivered' | 'heap' | 'derive'

type Points = (Spread | null)[]

export type ScalingMetric = {
  id: ScalingMetricId
  tab: string
  title: string
  note: string
  axis: ValueAxis
  look?: LineChartLook
  readoutNote?: string
  pointsOf: (row: TechnologyStatsRow) => Points
  howToRead: string
  method: MethodTarget
}

const leastScalesForGrowth = 2

function spreadsOf(row: TechnologyStatsRow, read: (stats: CellStats) => Spread | null): Points {
  return row.byScale.map((stats) => (stats === null ? null : read(stats)))
}

export function eventTimeGrowthOf(row: TechnologyStatsRow): Points {
  const medians = row.byScale.map((stats) => stats?.boardEventTimeMs?.median ?? null)
  return relativeToFirst(medians).map(exactSpread)
}

const growth: ScalingMetric = {
  id: 'growth',
  tab: 'Growth',
  title: 'Event time growth',
  note: '× the first scale · flatter is better',
  axis: { kind: 'linear', unit: '×', minRange: 2 },
  look: { hasWhiskers: false, referenceLine: { value: 1, label: '×1' } },
  readoutNote: 'median ratio',
  pointsOf: eventTimeGrowthOf,
  method: 'event-time',
  howToRead:
    'How many times longer one board event takes than at the smallest scale this library measured. On the ×1 line the growing app costs the board nothing; ×2 means every event takes twice as long, and below ×1 it got faster. A steeper climb means the rest of the app slows this library down more. It reads the same first seconds of the ramp as Event time in Key metrics, and each point is a ratio of medians, so it has no run range.',
}

const filterSort: ScalingMetric = {
  id: 'filter',
  tab: 'Filter',
  title: 'Filter or sort event',
  note: directionNote({ kind: 'log', unit: 'ms', minRange: 1 }),
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  pointsOf: (row) => spreadsOf(row, (stats) => stats.filterSortEventTimeMs),
  method: 'event-time',
  howToRead:
    'Main-thread time for one change of the filter or the sort order: the board rebuilds its list, and users enter and leave the screen. These events fall outside the Event time window, and every delivered change in the run counts. A line that climbs to the right means the rest of the app slows this work down as well.',
}

const delivered: ScalingMetric = {
  id: 'delivered',
  tab: 'Delivered',
  title: 'Events delivered',
  note: directionNote({ kind: 'linear', unit: '%', minRange: 100 }, 'higher'),
  axis: { kind: 'linear', unit: '%', minRange: 100 },
  pointsOf: (row) => spreadsOf(row, (stats) => stats.deliveredPercent),
  method: 'delivered-share',
  howToRead:
    'The share of scheduled events that reached the store before the run was stopped. 100% means the library kept up, even if it lagged for a while; UI latency in Key metrics shows that lag. Below 100% it never caught up and the run was stopped shortly after the schedule ended, so its other numbers only count the events it handled.',
}

const heap: ScalingMetric = {
  id: 'heap',
  tab: 'Heap',
  title: 'Retained heap after mount',
  note: directionNote({ kind: 'linear', unit: 'MB', minRange: 1 }),
  axis: { kind: 'linear', unit: 'MB', minRange: 1 },
  pointsOf: (row) => spreadsOf(row, (stats) => stats.mountHeapMb),
  method: 'retained-heap',
  howToRead:
    'How much the JS heap grew while the page started: its size after mount minus its size before, both taken after a forced garbage collection. Lower keeps less in memory. A failed reading comes out too low, sometimes below zero, so readings at zero or below, and readings well under the largest one at the same point, are left out of the median and the range.',
}

const derive: ScalingMetric = {
  id: 'derive',
  tab: 'Derive',
  title: 'Derive time per run',
  note: directionNote({ kind: 'log', unit: 'ms', minRange: 1 }),
  axis: { kind: 'log', unit: 'ms', minRange: 1 },
  pointsOf: (row) => spreadsOf(row, (stats) => stats.deriveMs),
  method: 'derive-time',
  howToRead:
    'Main-thread time the whole run spent computing derived values, such as the filtered list, the totals and the top list: the recomputes from Internals, turned into time. A higher line means more computation, wasted work included. It is an estimate, because the browser timer rounds to 0.1 ms, and a library that did not deliver every event computed less, so its total reads low.',
}

function hasPoints(metric: ScalingMetric, grid: StatsByScale, least = 1) {
  return grid.rows.some(
    (row) => metric.pointsOf(row).filter((point) => point !== null).length >= least,
  )
}

export function scalingMetricsFor(grid: StatsByScale): ScalingMetric[] {
  return [
    ...(hasPoints(growth, grid, leastScalesForGrowth) ? [growth] : []),
    ...[filterSort, delivered, heap, derive].filter((metric) => hasPoints(metric, grid)),
  ]
}

function cellsOf(grid: StatsByScale, technologies?: readonly string[]) {
  return grid.rows
    .filter((row) => technologies === undefined || technologies.includes(row.technology))
    .flatMap((row) => row.byScale.filter((stats): stats is CellStats => stats !== null))
}

export function unmeasuredNotes(grid: StatsByScale): string[] {
  const cells = cellsOf(grid)
  const notes: string[] = []
  if (!hasPoints(heap, grid)) {
    const hasHeapReadings = cells.some((stats) => stats.mountHeapMeasuredRuns > 0)
    notes.push(
      hasHeapReadings
        ? 'Retained heap is not shown: every memory reading was zero or below, which means the measurement failed.'
        : 'Retained heap was not measured: the browser gave no memory readings. Chrome provides them when started with --js-flags=--expose-gc and --enable-precise-memory-info.',
    )
  }
  if (!hasPoints(derive, grid)) notes.push('Derive time was not recorded in these runs.')
  return notes
}

export function heapExclusionNote(grid: StatsByScale, technologies: readonly string[]) {
  const cells = cellsOf(grid, technologies)
  const excluded = cells.reduce((sum, stats) => sum + stats.mountHeapExcludedRuns, 0)
  const measured = cells.reduce((sum, stats) => sum + stats.mountHeapMeasuredRuns, 0)
  if (excluded === 0) return null
  return `Left out as failed readings: ${excluded} of ${measured}.`
}

export function scalingCharts(
  grid: StatsByScale,
  visibleTechnologies: readonly string[],
  palette: Palette,
): MetricChart<ScalingMetricId>[] {
  const visibleRows = grid.rows.filter((row) => visibleTechnologies.includes(row.technology))
  const heapNote = heapExclusionNote(grid, visibleTechnologies)
  return scalingMetricsFor(grid).map((metric: ScalingMetric): MetricChart<ScalingMetricId> => ({
    ...metric,
    series: visibleRows.map((row) => ({
      style: palette.of(row.technology),
      points: metric.pointsOf(row),
    })),
    passSeries: grid.rows.map((row) => ({ points: metric.pointsOf(row) })),
    footnote: metric.id === 'heap' ? heapNote : null,
  }))
}
