import type { CellsByTechnology, ResultsByScale, ScaleCell } from '../results/passTypes.ts'
import { pickDetailsRun } from './detailsRun.ts'
import type { TechnologyOrder } from './scales.ts'
import { cellAt, scalesOf } from './scales.ts'

function keepOnlyDetailsRun(cell: ScaleCell): ScaleCell {
  const detailsRun = pickDetailsRun(cell)
  return {
    runs: cell.runs.map((run) => ({ ...run, details: run === detailsRun ? run.details : null })),
    failedRuns: cell.failedRuns,
  }
}

function normalizedCellsAt(
  results: ResultsByScale,
  scale: number,
  technologies: TechnologyOrder,
): CellsByTechnology | null {
  const entries = technologies.flatMap((technology) => {
    const cell = cellAt(results, scale, technology)
    return cell === null ? [] : [[technology, keepOnlyDetailsRun(cell)] as const]
  })
  return entries.length === 0 ? null : Object.fromEntries(entries)
}

export function normalizeResultsByScale(
  results: ResultsByScale,
  technologies: TechnologyOrder,
): ResultsByScale {
  const entries = scalesOf(results).flatMap((scale) => {
    const cells = normalizedCellsAt(results, scale, technologies)
    return cells === null ? [] : [[String(scale), cells] as const]
  })
  return Object.fromEntries(entries)
}

export function haveSameResults(
  left: ResultsByScale,
  right: ResultsByScale,
  technologies: TechnologyOrder,
) {
  const normalizedJson = (results: ResultsByScale) =>
    JSON.stringify(normalizeResultsByScale(results, technologies))
  return normalizedJson(left) === normalizedJson(right)
}
