import { byAscending } from '../core/byAscending.ts'

export type Spread = {
  median: number
  min: number
  max: number
}

function medianOfSorted(sorted: readonly number[]) {
  const upperIndex = Math.floor(sorted.length / 2)
  const upper = sorted[upperIndex] ?? Number.NaN
  if (sorted.length % 2 === 1) return upper
  const lower = sorted[upperIndex - 1] ?? upper
  return (lower + upper) / 2
}

export function spreadOf(values: readonly number[]): Spread | null {
  const median = medianOfSorted(values.toSorted(byAscending))
  const finite = values.filter(Number.isFinite)
  if (finite.length === 0 || !Number.isFinite(median)) return null
  return { median, min: Math.min(...finite), max: Math.max(...finite) }
}
