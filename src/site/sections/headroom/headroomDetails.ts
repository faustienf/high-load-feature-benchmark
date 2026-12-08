import type { ValueUnit } from '../../../analysis/formatValue.ts'
import { mismatchAtScale } from '../../../analysis/scaleMismatch.ts'
import type {
  HeadroomCell,
  ScaleIssues,
  ScaleMismatch,
  ScaleVerdict,
} from '../../../analysis/scaleVerdicts.ts'
import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import type { ResultsByScale } from '../../../results/passTypes.ts'
import { alignedColumn, alignedFormatter } from '../../format/alignedFormat.ts'
import type { AlignedColumn } from '../../format/alignedFormat.ts'
import { keyMetricColumns, keyMetrics } from '../keyMetrics/keyMetricDefinitions.ts'
import type { KeyMetric } from '../keyMetrics/keyMetricDefinitions.ts'
import { lostText } from '../../format/numberText.ts'
import { lostShareOfDelivered } from '../heatmap/deliveredShare.ts'
import { bandTexts } from './headroomBands.ts'

type Format = (value: number) => string

export type HeadroomPoint = {
  verdict: ScaleVerdict
  cell: HeadroomCell
  mismatch: ScaleMismatch | null
}

export type DetailRow = {
  id: string
  label: string
  value: string
  note?: string
}

export type ScaleColumns = (scale: number) => AlignedColumn

export type HeadroomFormats = {
  load: ScaleColumns
  latency: ScaleColumns
  delivered: ScaleColumns
  eventTime: ScaleColumns
  growth: Format
}

export type HeadroomRow = {
  verdict: ScaleVerdict
  points: readonly (HeadroomPoint | null)[]
}

function formatterOf(unit: ValueUnit): Format {
  return (value) => alignedFormatter([value], unit)(value)
}

export function isFallingBehind({ deliveredPercent }: HeadroomCell) {
  return lostShareOfDelivered(deliveredPercent) !== null
}

function saturationReason(cell: HeadroomCell) {
  if (cell.isTimedOut) return 'timed out'
  return isFallingBehind(cell) ? 'events lost' : 'no room left'
}

function bandRow(cell: HeadroomCell): DetailRow {
  const row = { id: 'band', label: 'Headroom' }
  if (cell.band === null) return { ...row, value: 'no load reading' }
  const { label, room } = bandTexts[cell.band]
  const value = cell.isBandUncertain ? `≈ ${label}` : label
  return { ...row, value, note: cell.band === 'saturated' ? saturationReason(cell) : room }
}

function loadText(cell: HeadroomCell, format: AlignedColumn) {
  const { endLoadPercent } = cell
  if (endLoadPercent === null) return null
  return format.spread(endLoadPercent.median, endLoadPercent.min, endLoadPercent.max)
}

export function loadSummary(
  cell: HeadroomCell,
  format: AlignedColumn = alignedColumn([cell.endLoadPercent], '%'),
) {
  const text = loadText(cell, format)
  if (text === null) return 'no reading'
  return text.range === null ? text.value : `${text.value} · runs ${text.range}`
}

function loadRow(cell: HeadroomCell, format: AlignedColumn): DetailRow {
  const row = { id: 'load', label: `Load, last ${endLoadWindowSeconds} s` }
  const text = loadText(cell, format)
  if (text === null) return { ...row, value: 'no reading' }
  const value = cell.endLoadRunCount === 1 ? `${text.value} · 1 run` : text.value
  return text.range === null ? { ...row, value } : { ...row, value, note: `runs ${text.range}` }
}

export function latencySummary(
  cell: HeadroomCell,
  format: AlignedColumn = alignedColumn([cell.uiLatencyP95Ms], 'ms'),
) {
  if (cell.uiLatencyP95Ms === null) return 'no reading'
  return `${isFallingBehind(cell) ? '≥ ' : ''}${format.value(cell.uiLatencyP95Ms)}`
}

export function lostShareText({ deliveredPercent }: HeadroomCell) {
  const lost = lostShareOfDelivered(deliveredPercent)
  return lost === null ? null : lostText(lost)
}

export function deliveredSummary(
  { deliveredPercent }: HeadroomCell,
  format: AlignedColumn = alignedColumn([deliveredPercent], '%'),
) {
  return deliveredPercent === null ? 'no reading' : format.value(deliveredPercent)
}

export function issuesAt(verdict: ScaleVerdict, scale: number): ScaleIssues | null {
  return verdict.issues.find((issues) => issues.scale === scale) ?? null
}

export function issueRows(issues: ScaleIssues | null): DetailRow[] {
  const rows: DetailRow[] = []
  if (issues !== null && issues.failedRuns > 0) {
    rows.push({
      id: 'timedOut',
      label: 'Timed out',
      value: `${issues.failedRuns} of ${issues.attempts} runs`,
    })
  }
  if (issues !== null && issues.hiddenRuns > 0) {
    rows.push({
      id: 'hidden',
      label: 'Hidden tab',
      value: `${issues.hiddenRuns} of ${issues.attempts} not counted`,
    })
  }
  return rows.length > 0 ? rows : [{ id: 'issues', label: 'Issues', value: 'none' }]
}

export function mismatchSummary(mismatch: ScaleMismatch | null) {
  return mismatch === null ? 'none' : `${mismatch.runs} of ${mismatch.total} runs`
}

function oneColumn(column: AlignedColumn): ScaleColumns {
  return () => column
}

function verdictTimesColumn({ firstEventTimeMs, lastEventTimeMs }: ScaleVerdict) {
  return oneColumn(alignedColumn([firstEventTimeMs, lastEventTimeMs], 'ms'))
}

function timeOrDash(value: number | null, format: AlignedColumn) {
  return value === null ? '—' : format.value(value)
}

export function eventTimeSummary(
  verdict: ScaleVerdict,
  formats: ScaleColumns = verdictTimesColumn(verdict),
) {
  const { firstScale, lastScale, firstEventTimeMs, lastEventTimeMs } = verdict
  const last = timeOrDash(lastEventTimeMs, formats(lastScale))
  if (isSingleScale(verdict)) return last
  if (firstEventTimeMs === null && lastEventTimeMs === null) return 'no reading'
  return `${timeOrDash(firstEventTimeMs, formats(firstScale))} → ${last}`
}

export function isSingleScale({ firstScale, lastScale }: ScaleVerdict) {
  return firstScale === lastScale
}

export function scaleSpanText(verdict: ScaleVerdict) {
  return isSingleScale(verdict)
    ? `scale ${verdict.lastScale} only`
    : `scale ${verdict.firstScale} → ${verdict.lastScale}`
}

export function growthSummary(verdict: ScaleVerdict, format: Format = formatterOf('×')) {
  return verdict.growth === null ? '—' : `${format(verdict.growth)} · ${scaleSpanText(verdict)}`
}

function scaleColumnsOf(metric: KeyMetric, grid: StatsByScale) {
  const columns = keyMetricColumns(metric, grid)
  return (scale: number) => columns(grid.scales.indexOf(scale))
}

export function headroomFormats(
  passVerdicts: readonly ScaleVerdict[],
  grid: StatsByScale,
): HeadroomFormats {
  return {
    load: scaleColumnsOf(keyMetrics.load, grid),
    latency: scaleColumnsOf(keyMetrics.latency, grid),
    delivered: scaleColumnsOf(keyMetrics.delivered, grid),
    eventTime: scaleColumnsOf(keyMetrics.event, grid),
    growth: alignedFormatter(
      passVerdicts.map((verdict) => verdict.growth),
      '×',
    ),
  }
}

function pointFormats({ verdict, cell }: HeadroomPoint): HeadroomFormats {
  return {
    load: oneColumn(alignedColumn([cell.endLoadPercent], '%')),
    latency: oneColumn(alignedColumn([cell.uiLatencyP95Ms], 'ms')),
    delivered: oneColumn(alignedColumn([cell.deliveredPercent], '%')),
    eventTime: verdictTimesColumn(verdict),
    growth: formatterOf('×'),
  }
}

export function readoutRows(
  point: HeadroomPoint,
  formats: HeadroomFormats = pointFormats(point),
): DetailRow[] {
  const { verdict, cell, mismatch } = point
  const eventTime = eventTimeSummary(verdict, formats.eventTime)
  return [
    bandRow(cell),
    loadRow(cell, formats.load(cell.scale)),
    {
      id: 'latency',
      label: 'UI latency p95',
      value: latencySummary(cell, formats.latency(cell.scale)),
    },
    {
      id: 'delivered',
      label: 'Delivered',
      value: deliveredSummary(cell, formats.delivered(cell.scale)),
    },
    ...issueRows(issuesAt(verdict, cell.scale)),
    { id: 'mismatch', label: 'UI mismatch', value: mismatchSummary(mismatch) },
    {
      id: 'eventTime',
      label: 'Event time',
      value: isSingleScale(verdict) ? `${eventTime} · ${scaleSpanText(verdict)}` : eventTime,
    },
    { id: 'growth', label: 'Growth', value: growthSummary(verdict, formats.growth) },
  ]
}

export function cellDomId(idPrefix: string, position: { row: number; column: number }) {
  return `${idPrefix}-headroom-${position.row}-${position.column}`
}

function lineCountOf(rows: readonly DetailRow[]) {
  return rows.reduce((total, row) => total + (row.note === undefined ? 1 : 2), 0)
}

export function readoutLineCount(rowLists: readonly (readonly DetailRow[])[]) {
  const titleLines = 2
  return titleLines + Math.max(0, ...rowLists.map(lineCountOf))
}

export function spokenRows(rows: readonly DetailRow[]) {
  return rows
    .map(({ label, value, note }) => `${label} ${value}${note === undefined ? '' : ` · ${note}`}`)
    .join('; ')
}

export function headroomRows(
  verdicts: readonly ScaleVerdict[],
  scales: readonly number[],
  results: ResultsByScale,
): HeadroomRow[] {
  return verdicts.map((verdict) => ({
    verdict,
    points: scales.map((scale) => {
      const cell = verdict.headroom.find((each) => each.scale === scale)
      if (cell === undefined) return null
      return { verdict, cell, mismatch: mismatchAtScale(results, scale, verdict.technology) }
    }),
  }))
}
