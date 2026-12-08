import { recordFromKeys } from '../core/recordFromKeys.ts'
import type { OptionalRunMetric, RunResult, ScaleCell } from '../results/passTypes.ts'
import { spreadOf } from './spread.ts'
import type { Spread } from './spread.ts'

export const heapTolerance = { minMb: 1, percentOfLargest: 10 } as const

const mismatchExampleLimit = 5

export type CellMismatch = {
  count: number
  runs: number
  examples: string[]
}

export type CellIssues = {
  attempts: number
  failedRuns: number
  hiddenRuns: number
}

const directlySpreadMetrics = [
  'boardEventTimeMs',
  'appEventTimeMs',
  'filterSortEventTimeMs',
  'endLoadPercent',
  'mountTimeMs',
  'deriveMs',
  'uiLatencyP95Ms',
] as const satisfies readonly Exclude<OptionalRunMetric, 'mountHeapMb'>[]

type DirectlySpreadMetric = (typeof directlySpreadMetrics)[number]

type MetricSpreads = Readonly<Record<DirectlySpreadMetric | 'mountHeapMb', Spread | null>>

type ReadingCounts = {
  runCount: number
  endLoadRunCount: number
  mountHeapMeasuredRuns: number
  mountHeapExcludedRuns: number
}

export type CellStats = MetricSpreads &
  ReadingCounts & {
    deliveredPercent: Spread
    mismatch: CellMismatch | null
  }

export function isCounted(run: RunResult) {
  return !run.wasHidden
}

function countedRuns(cell: ScaleCell) {
  return cell.runs.filter(isCounted)
}

function readingsOf(runs: readonly RunResult[], metric: OptionalRunMetric) {
  const readings: number[] = []
  for (const run of runs) {
    const reading = run[metric]
    if (reading !== null) readings.push(reading)
  }
  return readings
}

export function deliveredShare(run: RunResult) {
  return run.scheduled === 0 ? 0 : (run.delivered / run.scheduled) * 100
}

function heapToleranceMb(largestMb: number) {
  return Math.max(heapTolerance.minMb, (largestMb * heapTolerance.percentOfLargest) / 100)
}

export function trustedHeapReadings(readings: readonly number[]) {
  const positive = readings.filter((megabytes) => megabytes > 0)
  const largest = Math.max(...positive)
  const tolerance = heapToleranceMb(largest)
  return positive.filter((megabytes) => largest - megabytes <= tolerance)
}

export function isHeapReadingExcluded(cell: ScaleCell, heapMb: number | null) {
  if (heapMb === null) return false
  const readings = readingsOf(countedRuns(cell), 'mountHeapMb')
  return readings.length > 0 && !trustedHeapReadings(readings).includes(heapMb)
}

function mismatchOf(runs: readonly RunResult[]): CellMismatch | null {
  const mismatched = runs.filter((run) => run.mismatchCount > 0)
  if (mismatched.length === 0) return null
  const examples = mismatched.flatMap((run) => run.mismatches)
  return {
    count: Math.max(...mismatched.map((run) => run.mismatchCount)),
    runs: mismatched.length,
    examples: examples.slice(0, mismatchExampleLimit),
  }
}

export function cellIssues(cell: ScaleCell): CellIssues {
  const { runs, failedRuns } = cell
  return {
    attempts: runs.length + failedRuns,
    failedRuns,
    hiddenRuns: runs.length - countedRuns(cell).length,
  }
}

function metricSpreads(
  runs: readonly RunResult[],
  trustedHeapMb: readonly number[],
): MetricSpreads {
  const direct = recordFromKeys(directlySpreadMetrics, (metric) =>
    spreadOf(readingsOf(runs, metric)),
  )
  return { ...direct, mountHeapMb: spreadOf(trustedHeapMb) }
}

export function summarizeCell(cell: ScaleCell): CellStats | null {
  const runs = countedRuns(cell)
  const deliveredPercent = spreadOf(runs.map(deliveredShare))
  if (deliveredPercent === null) return null
  const heapReadings = readingsOf(runs, 'mountHeapMb')
  const trustedHeapMb = trustedHeapReadings(heapReadings)
  return {
    ...metricSpreads(runs, trustedHeapMb),
    runCount: runs.length,
    endLoadRunCount: readingsOf(runs, 'endLoadPercent').length,
    mountHeapMeasuredRuns: heapReadings.length,
    mountHeapExcludedRuns: heapReadings.length - trustedHeapMb.length,
    deliveredPercent,
    mismatch: mismatchOf(runs),
  }
}
