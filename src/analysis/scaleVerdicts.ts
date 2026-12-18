import type { ResultsByScale, ScaleCell } from '../results/passTypes.ts'
import type { CellIssues, CellMismatch, CellStats } from './cellStats.ts'
import { cellIssues, summarizeCell } from './cellStats.ts'
import type { HeadroomBand } from './headroom.ts'
import { headroomBand } from './headroom.ts'
import type { TechnologyOrder } from './scales.ts'
import { cellAt, scalesOf } from './scales.ts'

export type HeadroomCell = Pick<CellStats, 'endLoadPercent' | 'endLoadRunCount'> & {
  scale: number
  isTimedOut: boolean
  band: HeadroomBand | null
  isBandUncertain: boolean
  deliveredPercent: number | null
  uiLatencyP95Ms: number | null
}

export type ScaleMismatch = CellMismatch & { scale: number; total: number }

export type ScaleIssues = CellIssues & { scale: number }

type ScaleSpan = { firstScale: number; lastScale: number }

type EventTimeGrowth = {
  firstEventTimeMs: number | null
  lastEventTimeMs: number | null
  growth: number | null
}

export type ScaleVerdict = ScaleSpan &
  EventTimeGrowth & {
    technology: string
    headroom: HeadroomCell[]
    mismatch: ScaleMismatch | null
    issues: ScaleIssues[]
  }

type ScaleEntry = { scale: number; stats: CellStats | null }

type MeasuredEntry = { scale: number; stats: CellStats }

type Endpoints<Item> = { first: Item; last: Item }

function endpointsOf<Item>(items: readonly Item[]): Endpoints<Item> | null {
  const first = items.at(0)
  const last = items.at(-1)
  return first === undefined || last === undefined ? null : { first, last }
}

type ScaledCell = { scale: number; cell: ScaleCell }

function cellsOf(results: ResultsByScale, technology: string, scales: readonly number[]) {
  return scales.flatMap((scale): ScaledCell[] => {
    const cell = cellAt(results, scale, technology)
    return cell === null ? [] : [{ scale, cell }]
  })
}

function entryOf({ scale, cell }: ScaledCell): ScaleEntry[] {
  const stats = summarizeCell(cell)
  return stats !== null || cell.failedRuns > 0 ? [{ scale, stats }] : []
}

function isMeasured(entry: ScaleEntry): entry is MeasuredEntry {
  return entry.stats !== null
}

const noReadings = {
  endLoadPercent: null,
  endLoadRunCount: 0,
  deliveredPercent: null,
  uiLatencyP95Ms: null,
} as const satisfies Partial<HeadroomCell>

function timedOutHeadroom(scale: number): HeadroomCell {
  return { scale, isTimedOut: true, isBandUncertain: false, band: 'saturated', ...noReadings }
}

function measuredHeadroom({ scale, stats }: MeasuredEntry): HeadroomCell {
  const { endLoadPercent, endLoadRunCount, deliveredPercent } = stats
  const optimistic = headroomBand(endLoadPercent?.min ?? null, deliveredPercent.max)
  const pessimistic = headroomBand(endLoadPercent?.max ?? null, deliveredPercent.min)
  return {
    scale,
    isTimedOut: false,
    band: headroomBand(endLoadPercent?.median ?? null, deliveredPercent.median),
    isBandUncertain: optimistic !== pessimistic,
    endLoadPercent,
    endLoadRunCount,
    deliveredPercent: deliveredPercent.median,
    uiLatencyP95Ms: stats.uiLatencyP95Ms?.median ?? null,
  }
}

function headroomOf(entry: ScaleEntry) {
  return isMeasured(entry) ? measuredHeadroom(entry) : timedOutHeadroom(entry.scale)
}

export function headroomAt(
  results: ResultsByScale,
  scale: number,
  technology: string,
): HeadroomCell | null {
  const cell = cellAt(results, scale, technology)
  if (cell === null) return null
  const [entry] = entryOf({ scale, cell })
  return entry === undefined ? null : headroomOf(entry)
}

function boardMedianOf(entry: MeasuredEntry | undefined) {
  return entry?.stats.boardEventTimeMs?.median ?? null
}

function eventTimeGrowthOf(measured: readonly MeasuredEntry[]): EventTimeGrowth {
  const ends = endpointsOf(measured)
  const firstEventTimeMs = boardMedianOf(ends?.first)
  const lastEventTimeMs = boardMedianOf(ends?.last)
  const canGrow = measured.length >= 2 && firstEventTimeMs !== null && firstEventTimeMs !== 0
  const growth = canGrow && lastEventTimeMs !== null ? lastEventTimeMs / firstEventTimeMs : null
  return { firstEventTimeMs, lastEventTimeMs, growth }
}

function firstMismatch(measured: readonly MeasuredEntry[]): ScaleMismatch | null {
  for (const { scale, stats } of measured) {
    if (stats.mismatch !== null) return { ...stats.mismatch, scale, total: stats.runCount }
  }
  return null
}

function issuesOf({ scale, cell }: ScaledCell): ScaleIssues[] {
  const issues = cellIssues(cell)
  return issues.failedRuns > 0 || issues.hiddenRuns > 0 ? [{ ...issues, scale }] : []
}

function verdictOf(
  results: ResultsByScale,
  technology: string,
  scales: readonly number[],
): ScaleVerdict | null {
  const cells = cellsOf(results, technology, scales)
  const entries = cells.flatMap(entryOf)
  const measured = entries.filter(isMeasured)
  const span = endpointsOf(measured) ?? endpointsOf(entries)
  if (span === null) return null
  return {
    technology,
    firstScale: span.first.scale,
    lastScale: span.last.scale,
    ...eventTimeGrowthOf(measured),
    headroom: entries.map(headroomOf),
    mismatch: firstMismatch(measured),
    issues: cells.flatMap(issuesOf),
  }
}

export function buildScaleVerdicts(
  results: ResultsByScale,
  technologies: TechnologyOrder,
): ScaleVerdict[] {
  const scales = scalesOf(results)
  return technologies.flatMap((technology) => verdictOf(results, technology, scales) ?? [])
}
