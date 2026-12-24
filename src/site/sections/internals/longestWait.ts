import { millisecondsPerSecond } from '../../../core/scenario.ts'
import type { RunSummary } from '../../../results/passTypes.ts'
import type { AlignedColumn } from '../../format/alignedFormat.ts'
import { alignedColumn, formatFixed } from '../../format/alignedFormat.ts'
import { countText } from '../../format/numberText.ts'
import type { DetailsColumn, ScaleColumns, ScaleRun } from '../blocks/scaleDetails.ts'
import { isLostRun, runsOf, summariesOf, technologiesWithDetails } from '../blocks/scaleDetails.ts'
import type { NameOf } from '../blocks/blockText.ts'

export const noticeableDelayMs = 100

export const waitAxis = { lowestMs: 1, highestMs: 100_000 } as const

const decade = 10

const axisDecades = Math.log10(waitAxis.highestMs / waitAxis.lowestMs)

export const waitGridlinesMs = Array.from(
  { length: Math.max(0, Math.ceil(axisDecades) - 1) },
  (_, index) => waitAxis.lowestMs * decade ** (index + 1),
).filter((ms) => ms < waitAxis.highestMs)

export const noticeableDelayText = formatFixed(noticeableDelayMs, 'ms', 0)

export function axisMsText(ms: number) {
  return ms < millisecondsPerSecond
    ? `${countText(ms)} ms`
    : `${countText(ms / millisecondsPerSecond)} s`
}

function rulerText(ms: number) {
  const isUnitKnown = ms > waitAxis.lowestMs && ms < millisecondsPerSecond
  return isUnitKnown ? countText(ms) : axisMsText(ms)
}

export const waitAxisEndsText = {
  lowest: axisMsText(waitAxis.lowestMs),
  highest: axisMsText(waitAxis.highestMs),
} as const

export const decadeLinesMs = waitGridlinesMs.filter((ms) => ms !== noticeableDelayMs)

export const decadeLinesText = decadeLinesMs.map(axisMsText).join(', ')

export function waitPosition(ms: number) {
  const position = Math.log10(Math.max(ms, waitAxis.lowestMs) / waitAxis.lowestMs) / axisDecades
  return Math.min(1, Math.max(0, position))
}

export const waitRulerLabels = [waitAxis.lowestMs, ...waitGridlinesMs].map((ms) => ({
  ms,
  text: rulerText(ms),
}))

export function isBeyondWaitAxis(ms: number) {
  return ms < waitAxis.lowestMs || ms >= waitAxis.highestMs
}

export function isNoticeableWait(ms: number) {
  return ms >= noticeableDelayMs
}

export type WaitStatus = 'under' | 'stalled' | 'behind'

export type ProblemRun = {
  status: WaitStatus
  scales: number[]
}

export function waitStatusOf(summary: RunSummary): WaitStatus {
  if (isLostRun(summary)) return 'behind'
  return isNoticeableWait(summary.maxLagMs) ? 'stalled' : 'under'
}

export const waitStatusText: Readonly<Record<WaitStatus, string>> = {
  under: `under ${noticeableDelayText}`,
  stalled: 'stalled',
  behind: 'fell behind',
}

export function longestWaitColumn(measuredColumns: readonly DetailsColumn[]): AlignedColumn {
  return alignedColumn(
    measuredColumns.map(({ summary }) => summary.maxLagMs),
    'ms',
  )
}

export function hasLostRun(columns: readonly DetailsColumn[]) {
  return columns.some(({ summary }) => isLostRun(summary))
}

export function beyondAxisNotes(
  shown: readonly ScaleColumns[],
  nameOf: NameOf,
  column: AlignedColumn,
): string[] {
  const isMultiScale = shown.length > 1
  return shown.flatMap(({ scale, columns }) =>
    columns
      .filter(({ summary }) => isBeyondWaitAxis(summary.maxLagMs))
      .map(
        ({ technology, summary }) =>
          `${nameOf(technology)} waited ${column.value(summary.maxLagMs)}${isMultiScale ? ` at scale ${scale}` : ''}, past the axis: its mark sits at the edge.`,
      ),
  )
}

export type WaitRow = {
  technology: string
  runs: readonly ScaleRun[]
}

export function waitRowsOf(
  shown: readonly ScaleColumns[],
  scales: readonly number[],
  technologies: readonly string[],
): WaitRow[] {
  return technologiesWithDetails(shown, technologies).map((technology) => ({
    technology,
    runs: runsOf(shown, scales, technology),
  }))
}

type ScaleWait = {
  technology: string
  scale: number
  waitMs: number
  status: WaitStatus
}

function scaleWaitsOf({ technology, runs }: WaitRow): ScaleWait[] {
  return summariesOf(runs).map(({ scale, summary }) => ({
    technology,
    scale,
    waitMs: summary.maxLagMs,
    status: waitStatusOf(summary),
  }))
}

function longestOf(waits: readonly ScaleWait[]) {
  return waits.reduce<ScaleWait | null>(
    (longest, wait) => (longest === null || wait.waitMs > longest.waitMs ? wait : longest),
    null,
  )
}

export function longestWaitOf(row: WaitRow) {
  return longestOf(scaleWaitsOf(row))
}

export function problemRunsOf(row: WaitRow): ProblemRun[] {
  const problems: ProblemRun[] = []
  for (const { scale, status } of scaleWaitsOf(row)) {
    if (status === 'under') continue
    const known = problems.find((problem) => problem.status === status)
    if (known === undefined) problems.push({ status, scales: [scale] })
    else known.scales.push(scale)
  }
  return problems
}

export function hasStalledRun(rows: readonly WaitRow[]) {
  return rows.some((row) => scaleWaitsOf(row).some(({ status }) => status === 'stalled'))
}

export function hasLongestWaitOfDeliveredRun(rows: readonly WaitRow[]) {
  return rows.some((row) => {
    const longest = longestWaitOf(row)
    return longest !== null && longest.status !== 'behind'
  })
}

export function isProblemEverywhere(row: WaitRow, problems: readonly ProblemRun[]) {
  const [only] = problems
  return problems.length === 1 && only?.scales.length === summariesOf(row.runs).length
}

export function waitTextCh(columns: readonly DetailsColumn[], column: AlignedColumn) {
  return Math.max(0, ...columns.map(({ summary }) => column.value(summary.maxLagMs).length))
}

export function sharedProblemOf(rows: readonly WaitRow[]): WaitStatus | null {
  if (rows.length < 2) return null
  const statuses = rows.map((row) => {
    const problems = problemRunsOf(row)
    const [only] = problems
    return only !== undefined && isProblemEverywhere(row, problems) ? only.status : null
  })
  const [first] = statuses
  return first !== undefined && first !== null && statuses.every((status) => status === first)
    ? first
    : null
}
