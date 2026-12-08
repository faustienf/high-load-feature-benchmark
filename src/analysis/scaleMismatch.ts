import type { ResultsByScale } from '../results/passTypes.ts'
import { summarizeCell } from './cellStats.ts'
import type { ScaleMismatch } from './scaleVerdicts.ts'
import { cellAt } from './scales.ts'

export function mismatchAtScale(
  results: ResultsByScale,
  scale: number,
  technology: string,
): ScaleMismatch | null {
  const cell = cellAt(results, scale, technology)
  const stats = cell === null ? null : summarizeCell(cell)
  if (stats === null || stats.mismatch === null) return null
  return { ...stats.mismatch, scale, total: stats.runCount }
}
