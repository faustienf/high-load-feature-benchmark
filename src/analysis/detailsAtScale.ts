import type { ResultsByScale, RunDetails } from '../results/passTypes.ts'
import { pickDetailsRun } from './detailsRun.ts'
import type { TechnologyOrder } from './scales.ts'
import { cellAt, scalesOf } from './scales.ts'

export type TechnologyDetails = {
  technology: string
  details: RunDetails
}

function detailsOf(results: ResultsByScale, scale: number, technology: string) {
  const cell = cellAt(results, scale, technology)
  return cell === null ? null : (pickDetailsRun(cell)?.details ?? null)
}

export function detailsAtScale(
  results: ResultsByScale,
  scale: number,
  technologies: TechnologyOrder,
): TechnologyDetails[] {
  return technologies.flatMap((technology) => {
    const details = detailsOf(results, scale, technology)
    return details === null ? [] : [{ technology, details }]
  })
}

function scalesWithDetails(results: ResultsByScale, technologies: TechnologyOrder) {
  return scalesOf(results).filter(
    (scale) => detailsAtScale(results, scale, technologies).length > 0,
  )
}

export function largestDetailsScale(results: ResultsByScale, technologies: TechnologyOrder) {
  return scalesWithDetails(results, technologies).at(-1) ?? null
}

export function smallestDetailsScale(results: ResultsByScale, technologies: TechnologyOrder) {
  return scalesWithDetails(results, technologies).at(0) ?? null
}
