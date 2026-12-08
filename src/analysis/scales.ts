import { byAscending } from '../core/byAscending.ts'
import type { ResultsByScale, ScaleCell } from '../results/passTypes.ts'

export type TechnologyOrder = readonly string[]

export function scalesOf(results: ResultsByScale) {
  return Object.keys(results).map(Number).sort(byAscending)
}

export function cellAt(
  results: ResultsByScale,
  scale: number,
  technology: string,
): ScaleCell | null {
  const cells = results[scale]
  if (cells === undefined || !Object.hasOwn(cells, technology)) return null
  return cells[technology] ?? null
}
