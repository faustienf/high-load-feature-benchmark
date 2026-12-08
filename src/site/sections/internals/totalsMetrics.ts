import type { ValueUnit } from '../../../analysis/formatValue.ts'
import { recomputeTotalsOf } from '../../../analysis/workPerEvent.ts'
import { millisecondsPerSecond } from '../../../core/scenario.ts'
import { alignedFormatter, formatFixed } from '../../format/alignedFormat.ts'
import { ratioFormatter } from '../../format/numberText.ts'
import type { DetailsColumn } from './internalsData.ts'
import type { TotalsMark } from './marks.ts'
import { markOfCounts } from './marks.ts'

export type { TotalsMark } from './marks.ts'

export type TotalsMetricId =
  | 'delivered'
  | 'mainThread'
  | 'boardEvent'
  | 'appEvent'
  | 'filterSort'
  | 'peakLoad'
  | 'mount'
  | 'heap'
  | 'derive'
  | 'renders'
  | 'wasted'
  | 'wastedShare'
  | 'recomputes'
  | 'recomputeRatio'
  | 'sideEffects'
  | 'latencyP50'
  | 'latencyP95'
  | 'maxLag'
  | 'finalUi'

type Format = (value: number) => string

export type TotalsMetric = {
  id: TotalsMetricId
  label: string
  note: string
  unit: ValueUnit
  isWholeNumber?: boolean
  read: (column: DetailsColumn) => number | null
  barShare?: (column: DetailsColumn) => number | null
  text?: (column: DetailsColumn, format: Format) => string
  mark?: (column: DetailsColumn) => TotalsMark | null
}

export type TotalsColumnSpec = {
  id: string
  header: readonly string[]
  label: string
  metrics: readonly TotalsMetricId[]
}

const percent = 100

function share(part: number, whole: number) {
  return whole === 0 ? null : part / whole
}

function diffsText(count: number) {
  if (count === 0) return 'matches'
  return count === 1 ? '1 diff' : `${count} diffs`
}

export function eventWindowSeconds(columns: readonly DetailsColumn[]) {
  const windows = columns.map(({ summary }) => summary.eventCost.windowMs)
  return Math.max(0, ...windows) / millisecondsPerSecond
}

export function totalsMetricsFor(windowSeconds: number): readonly TotalsMetric[] {
  const firstSeconds = `first ${windowSeconds} s`
  return [
    {
      id: 'delivered',
      label: 'Events delivered',
      note: 'Events that reached the store before the run ended. Delivering all of them is best.',
      unit: 'count',
      read: ({ summary }) => summary.delivery.delivered,
      barShare: ({ summary }) => share(summary.delivery.delivered, summary.delivery.scheduled),
      text: ({ summary }, format) => {
        const { delivered, scheduled } = summary.delivery
        return delivered < scheduled
          ? `${format(delivered)} of ${format(scheduled)}`
          : format(delivered)
      },
      mark: ({ summary }) =>
        summary.delivery.delivered < summary.delivery.scheduled ? 'under' : null,
    },
    {
      id: 'mainThread',
      label: 'Main thread per event',
      note: 'Main-thread time per delivered event over the whole run. Lower is better.',
      unit: 'ms',
      read: ({ summary }) => summary.mainThread.eventTimeMs,
    },
    {
      id: 'boardEvent',
      label: `Board event, ${firstSeconds}`,
      note: `Time per board event in the ${firstSeconds}, before the load builds up. Lower is better.`,
      unit: 'ms',
      read: ({ summary }) => summary.eventCost.boardEventTimeMs,
    },
    {
      id: 'appEvent',
      label: `App event, ${firstSeconds}`,
      note: `Time per event of the app around the board in the ${firstSeconds}. Lower is better.`,
      unit: 'ms',
      read: ({ summary }) => summary.eventCost.appEventTimeMs,
    },
    {
      id: 'filterSort',
      label: 'Filter or sort event',
      note: 'Time per filter or sort change. Lower is better.',
      unit: 'ms',
      read: ({ summary }) => summary.eventCost.filterSortEventTimeMs,
    },
    {
      id: 'peakLoad',
      label: 'Peak load',
      note: 'Main-thread load in the busiest second. Lower is better.',
      unit: '%',
      read: ({ summary }) => summary.mainThread.peakLoadPercent,
      barShare: ({ summary }) => summary.mainThread.peakLoadPercent / percent,
    },
    {
      id: 'mount',
      label: 'Mount time',
      note: 'Time to mount the board inside the app. Lower is better.',
      unit: 'ms',
      read: ({ summary }) => summary.mount?.timeMs ?? null,
    },
    {
      id: 'heap',
      label: 'Retained heap',
      note: 'Memory still held after mount, read after a forced garbage collection. Lower is better.',
      unit: 'MB',
      read: ({ summary }) => summary.mount?.heapMb ?? null,
      mark: ({ isHeapExcluded }) => (isHeapExcluded ? 'excluded' : null),
    },
    {
      id: 'derive',
      label: 'Derive time',
      note: 'Time spent computing derived values during the run. Lower is better.',
      unit: 'ms',
      read: ({ summary }) => summary.deriveMs,
    },
    {
      id: 'renders',
      label: 'Renders',
      note: 'Commits of tracked components during the run. Fewer is better.',
      unit: 'count',
      read: ({ summary }) => summary.totals.renders,
    },
    {
      id: 'wasted',
      label: 'Wasted renders',
      note: 'Renders that committed the same view as before. 0 is best.',
      unit: 'count',
      read: ({ summary }) => summary.totals.wastedRenders,
      mark: ({ summary }) => (summary.totals.wastedRenders > 0 ? 'over' : null),
    },
    {
      id: 'wastedShare',
      label: 'Wasted share',
      note: 'Wasted renders as a share of all renders. 0% is best.',
      unit: '%',
      read: ({ summary }) => {
        const { renders, wastedRenders } = summary.totals
        return renders === 0 ? null : (wastedRenders / renders) * percent
      },
      barShare: ({ summary }) => share(summary.totals.wastedRenders, summary.totals.renders),
    },
    {
      id: 'recomputes',
      label: 'Recomputes',
      note: 'Calls of derived-value functions during the run. A diagnostic, not part of the Score.',
      unit: 'count',
      read: ({ summary }) => summary.totals.recomputes,
    },
    {
      id: 'recomputeRatio',
      label: 'Recomputes × reference',
      note: 'Recomputes divided by the ones the data changes needed; ×1 means no extra work. Work per event explains the rest.',
      unit: '×',
      read: ({ summary }) => recomputeTotalsOf(summary).ratio,
      mark: ({ summary }) => markOfCounts(recomputeTotalsOf(summary)),
    },
    {
      id: 'sideEffects',
      label: 'Side effects',
      note: 'Side effect runs against the runs the delivered events needed. Equal is best.',
      unit: 'count',
      read: ({ summary }) => summary.sideEffects.actual,
      text: ({ summary }, format) =>
        `${format(summary.sideEffects.actual)} of ${format(summary.sideEffects.reference)}`,
      mark: ({ summary }) => markOfCounts(summary.sideEffects),
    },
    {
      id: 'latencyP50',
      label: 'UI latency p50',
      note: 'Median delay from an unread event to the badge showing it. Lower is better.',
      unit: 'ms',
      isWholeNumber: true,
      read: ({ summary }) => summary.uiLatencyMs?.p50 ?? null,
    },
    {
      id: 'latencyP95',
      label: 'UI latency p95',
      note: 'The same delay at the 95th percentile. Lower is better.',
      unit: 'ms',
      isWholeNumber: true,
      read: ({ summary }) => summary.uiLatencyMs?.p95 ?? null,
    },
    {
      id: 'maxLag',
      label: 'Max lag',
      note: 'Longest wait between the planned time of an event and its delivery. Lower is better.',
      unit: 'ms',
      isWholeNumber: true,
      read: ({ summary }) => summary.maxLagMs,
    },
    {
      id: 'finalUi',
      label: 'Final UI',
      note: 'Places where the views on screen differed from the views the state expects. 0 is best.',
      unit: 'count',
      read: ({ summary }) => summary.mismatchCount,
      text: ({ summary }) => diffsText(summary.mismatchCount),
      mark: ({ summary }) => (summary.mismatchCount === 0 ? 'matches' : 'diffs'),
    },
  ]
}

export function totalsColumnsFor(windowSeconds: number): readonly TotalsColumnSpec[] {
  const firstSeconds = `first ${windowSeconds} s`
  return [
    {
      id: 'delivered',
      header: ['Events', 'delivered'],
      label: 'Events delivered',
      metrics: ['delivered'],
    },
    {
      id: 'mainThread',
      header: ['Main thread', 'per event'],
      label: 'Main thread per event',
      metrics: ['mainThread'],
    },
    {
      id: 'boardApp',
      header: ['Board · app event', firstSeconds],
      label: `Board · app event, ${firstSeconds}`,
      metrics: ['boardEvent', 'appEvent'],
    },
    {
      id: 'filterSort',
      header: ['Filter or sort', 'event'],
      label: 'Filter or sort event',
      metrics: ['filterSort'],
    },
    { id: 'peakLoad', header: ['Peak', 'load'], label: 'Peak load', metrics: ['peakLoad'] },
    { id: 'mount', header: ['Mount', 'time'], label: 'Mount time', metrics: ['mount'] },
    { id: 'heap', header: ['Retained', 'heap'], label: 'Retained heap', metrics: ['heap'] },
    { id: 'derive', header: ['Derive', 'time'], label: 'Derive time', metrics: ['derive'] },
    { id: 'renders', header: ['Renders'], label: 'Renders', metrics: ['renders'] },
    { id: 'wasted', header: ['Wasted', 'renders'], label: 'Wasted renders', metrics: ['wasted'] },
    {
      id: 'wastedShare',
      header: ['Wasted', 'share'],
      label: 'Wasted share',
      metrics: ['wastedShare'],
    },
    { id: 'recomputes', header: ['Recomputes'], label: 'Recomputes', metrics: ['recomputes'] },
    {
      id: 'recomputeRatio',
      header: ['Recomputes', '× reference'],
      label: 'Recomputes × reference',
      metrics: ['recomputeRatio'],
    },
    {
      id: 'sideEffects',
      header: ['Side effects', 'run of needed'],
      label: 'Side effects, run of needed',
      metrics: ['sideEffects'],
    },
    {
      id: 'latency',
      header: ['UI latency', 'p50 · p95'],
      label: 'UI latency p50 · p95',
      metrics: ['latencyP50', 'latencyP95'],
    },
    { id: 'maxLag', header: ['Max', 'lag'], label: 'Max lag', metrics: ['maxLag'] },
    { id: 'finalUi', header: ['Final', 'UI'], label: 'Final UI', metrics: ['finalUi'] },
  ]
}

export type TotalsReading = {
  value: number | null
  text: string
  mark: TotalsMark | null
}

export type TotalsReader = (metric: TotalsMetric, column: DetailsColumn) => TotalsReading

const missingText = '—'

const markOrder: readonly TotalsMark[] = ['over', 'under', 'excluded', 'diffs']

export function marksShown(
  metrics: readonly TotalsMetric[],
  columns: readonly DetailsColumn[],
  reader: TotalsReader,
) {
  const shown = new Set(
    metrics.flatMap((metric) => columns.flatMap((column) => reader(metric, column).mark ?? [])),
  )
  return markOrder.filter((mark) => shown.has(mark))
}

function formatterOf(metric: TotalsMetric, passColumns: readonly DetailsColumn[]): Format {
  if (metric.isWholeNumber === true) return (value) => formatFixed(value, metric.unit, 0)
  const values = passColumns.map((column) => metric.read(column))
  return metric.unit === '×' ? ratioFormatter(values) : alignedFormatter(values, metric.unit)
}

export function totalsReaderFor(
  metrics: readonly TotalsMetric[],
  passColumns: readonly DetailsColumn[],
): TotalsReader {
  const formats = new Map(metrics.map((metric) => [metric.id, formatterOf(metric, passColumns)]))
  return (metric, column) => {
    const value = metric.read(column)
    const format = formats.get(metric.id) ?? String
    const mark = metric.mark?.(column) ?? null
    if (value === null) return { value, text: missingText, mark }
    return { value, text: metric.text?.(column, format) ?? format(value), mark }
  }
}

export function metricsByIdOf(metrics: readonly TotalsMetric[]): ReadonlyMap<string, TotalsMetric> {
  return new Map(metrics.map((metric) => [metric.id, metric]))
}

export function barShareOf(
  metric: TotalsMetric,
  column: DetailsColumn,
  columns: readonly DetailsColumn[],
) {
  const value = metric.read(column)
  if (value === null) return null
  const own = metric.barShare?.(column)
  if (own !== undefined) return own === null ? null : Math.min(Math.max(own, 0), 1)
  const largest = Math.max(0, ...columns.map((other) => metric.read(other) ?? 0))
  return largest === 0 ? 0 : value / largest
}

export function totalsView(passColumns: readonly DetailsColumn[]) {
  const windowSeconds = eventWindowSeconds(passColumns)
  const metrics = totalsMetricsFor(windowSeconds)
  return {
    metrics,
    specs: totalsColumnsFor(windowSeconds),
    reader: totalsReaderFor(metrics, passColumns),
  }
}
