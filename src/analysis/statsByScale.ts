import type { ResultsByScale } from '../results/passTypes.ts'
import type { CellStats } from './cellStats.ts'
import { summarizeCell } from './cellStats.ts'
import type { TechnologyOrder } from './scales.ts'
import { cellAt, scalesOf } from './scales.ts'

export type TechnologyStatsRow = {
  technology: string
  byScale: readonly (CellStats | null)[]
}

export type StatsByScale = {
  scales: readonly number[]
  rows: readonly TechnologyStatsRow[]
}

function statsAt(results: ResultsByScale, scale: number, technology: string) {
  const cell = cellAt(results, scale, technology)
  return cell === null ? null : summarizeCell(cell)
}

export function buildStatsByScale(
  results: ResultsByScale,
  technologies: TechnologyOrder,
): StatsByScale {
  const scales = scalesOf(results)
  return {
    scales,
    rows: technologies.map((technology) => ({
      technology,
      byScale: scales.map((scale) => statsAt(results, scale, technology)),
    })),
  }
}
