import { itemAt } from '../core/itemAt.ts'
import type { ResultsByScale } from '../results/passTypes.ts'
import type { CellStats } from './cellStats.ts'
import { summarizeCell } from './cellStats.ts'
import type { TechnologyOrder } from './scales.ts'
import { cellAt } from './scales.ts'
import type { HeadroomCell } from './scaleVerdicts.ts'
import { headroomAt } from './scaleVerdicts.ts'

export const userCountSweepScale = 1

export const minUserCountsToCompare = 2

export type UserCountResults = {
  userCount: number
  results: ResultsByScale
}

export type UserCountRow = {
  technology: string
  byUserCount: readonly (CellStats | null)[]
  headroomByUserCount: readonly (HeadroomCell | null)[]
}

export type UserCountSweep = {
  userCounts: readonly number[]
  rows: readonly UserCountRow[]
}

type SweepCell = {
  stats: CellStats | null
  headroom: HeadroomCell | null
}

function statsAt(results: ResultsByScale, scale: number, technology: string) {
  const cell = cellAt(results, scale, technology)
  return cell === null ? null : summarizeCell(cell)
}

function sweepCellAt(results: ResultsByScale, scale: number, technology: string): SweepCell {
  return {
    stats: statsAt(results, scale, technology),
    headroom: headroomAt(results, scale, technology),
  }
}

function hasCell({ stats, headroom }: SweepCell) {
  return stats !== null || headroom !== null
}

export function buildUserCountSweep(
  entries: readonly UserCountResults[],
  technologies: TechnologyOrder,
  scale = userCountSweepScale,
): UserCountSweep {
  const ordered = entries.toSorted((left, right) => left.userCount - right.userCount)
  const cellGrid = technologies.map((technology) =>
    ordered.map(({ results }) => sweepCellAt(results, scale, technology)),
  )
  const withCells = ordered.flatMap((_, index) =>
    cellGrid.some((cells) => hasCell(itemAt(cells, index))) ? [index] : [],
  )
  return {
    userCounts: withCells.map((index) => itemAt(ordered, index).userCount),
    rows: technologies.map((technology, row) => {
      const cells = itemAt(cellGrid, row)
      return {
        technology,
        byUserCount: withCells.map((index) => itemAt(cells, index).stats),
        headroomByUserCount: withCells.map((index) => itemAt(cells, index).headroom),
      }
    }),
  }
}

export function isSweepComparable(sweep: UserCountSweep) {
  return sweep.userCounts.length >= minUserCountsToCompare
}
