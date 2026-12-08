import { isHeapReadingExcluded } from '../../../analysis/cellStats.ts'
import { detailsAtScale } from '../../../analysis/detailsAtScale.ts'
import { cellAt } from '../../../analysis/scales.ts'
import type { ResultsByScale, RunSummary } from '../../../results/passTypes.ts'

export type DetailsColumn = {
  technology: string
  summary: RunSummary
  isHeapExcluded: boolean
}

export function scalesWithDetails(
  results: ResultsByScale,
  scales: readonly number[],
  technologies: readonly string[],
): number[] {
  return scales.filter((scale) => detailsAtScale(results, scale, technologies).length > 0)
}

export function effectiveScale(options: readonly number[], requested: number | null) {
  if (requested !== null && options.includes(requested)) return requested
  return options[0] ?? null
}

export function detailsColumnsAt(
  results: ResultsByScale,
  scale: number,
  technologies: readonly string[],
): DetailsColumn[] {
  return detailsAtScale(results, scale, technologies).map(({ technology, details }) => {
    const cell = cellAt(results, scale, technology)
    const heapMb = details.summary.mount?.heapMb ?? null
    return {
      technology,
      summary: details.summary,
      isHeapExcluded: cell !== null && isHeapReadingExcluded(cell, heapMb),
    }
  })
}

export function sharedValue(values: readonly number[]): number | null {
  const [first] = values
  return first !== undefined && values.every((value) => value === first) ? first : null
}
