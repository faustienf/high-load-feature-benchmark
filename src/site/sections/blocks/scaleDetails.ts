import { detailsAtScale } from '../../../analysis/detailsAtScale.ts'
import { cellAt } from '../../../analysis/scales.ts'
import type { ResultsByScale, RunSummary } from '../../../results/passTypes.ts'

export type DetailsColumn = {
  technology: string
  summary: RunSummary
}

export type ScaleColumns = {
  scale: number
  columns: DetailsColumn[]
}

export type ScaleRun = {
  scale: number
  summary: RunSummary | null
}

export type ScaleSummary = {
  scale: number
  summary: RunSummary
}

export function detailsColumnsAt(
  results: ResultsByScale,
  scale: number,
  technologies: readonly string[],
): DetailsColumn[] {
  return detailsAtScale(results, scale, technologies).map(({ technology, details }) => ({
    technology,
    summary: details.summary,
  }))
}

export function detailsByScale(
  results: ResultsByScale,
  scales: readonly number[],
  technologies: readonly string[],
): ScaleColumns[] {
  return scales.flatMap((scale) => {
    const columns = detailsColumnsAt(results, scale, technologies)
    return columns.length === 0 ? [] : [{ scale, columns }]
  })
}

export function isLostRun(summary: RunSummary) {
  return summary.delivery.delivered < summary.delivery.scheduled
}

export function deliveredEveryEvent({ summary }: DetailsColumn) {
  return !isLostRun(summary)
}

export function summaryAt(byScale: readonly ScaleColumns[], scale: number, technology: string) {
  const columns = byScale.find((entry) => entry.scale === scale)?.columns ?? []
  return columns.find((column) => column.technology === technology)?.summary ?? null
}

export function runsOf(
  byScale: readonly ScaleColumns[],
  scales: readonly number[],
  technology: string,
): ScaleRun[] {
  return scales.map((scale) => ({ scale, summary: summaryAt(byScale, scale, technology) }))
}

export function summariesOf(runs: readonly ScaleRun[]): ScaleSummary[] {
  return runs.flatMap(({ scale, summary }) => (summary === null ? [] : [{ scale, summary }]))
}

export function technologiesIn(byScale: readonly ScaleColumns[]) {
  return [...new Set(byScale.flatMap(({ columns }) => columns.map(({ technology }) => technology)))]
}

export function technologiesWithDetails(
  byScale: readonly ScaleColumns[],
  technologies: readonly string[],
) {
  const withDetails = new Set(technologiesIn(byScale))
  return technologies.filter((technology) => withDetails.has(technology))
}

export function everySummaryOf(byScale: readonly ScaleColumns[]): RunSummary[] {
  return byScale.flatMap(({ columns }) => columns.map(({ summary }) => summary))
}

export function everyColumnOf(byScale: readonly ScaleColumns[]): DetailsColumn[] {
  return byScale.flatMap(({ columns }) => columns)
}

export function hasRunsAt(results: ResultsByScale, scale: number, technology: string) {
  return (cellAt(results, scale, technology)?.runs.length ?? 0) > 0
}
