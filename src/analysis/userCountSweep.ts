import { itemAt } from '../core/itemAt.ts'
import type { ResultsByScale } from '../results/passTypes.ts'
import type { CellStats } from './cellStats.ts'
import { summarizeCell } from './cellStats.ts'
import type { TechnologyOrder } from './scales.ts'
import { cellAt } from './scales.ts'
import type { Spread } from './spread.ts'
import type { UserCountPoint, UserCountSlope } from './userCountSlope.ts'
import { slopeAcrossUserCounts } from './userCountSlope.ts'

export const userCountSweepScale = 1

export const minUserCountsToCompare = 2

export type UserCountResults = {
  userCount: number
  results: ResultsByScale
}

export type UserCountRow = {
  technology: string
  byUserCount: readonly (CellStats | null)[]
}

export type UserCountSweep = {
  userCounts: readonly number[]
  rows: readonly UserCountRow[]
}

export type UserCountGrowth = UserCountSlope & {
  firstMedian: number
  lastMedian: number
}

function statsAt(results: ResultsByScale, scale: number, technology: string) {
  const cell = cellAt(results, scale, technology)
  return cell === null ? null : summarizeCell(cell)
}

export function buildUserCountSweep(
  entries: readonly UserCountResults[],
  technologies: TechnologyOrder,
  scale = userCountSweepScale,
): UserCountSweep {
  const ordered = entries.toSorted((left, right) => left.userCount - right.userCount)
  const statsGrid = technologies.map((technology) =>
    ordered.map(({ results }) => statsAt(results, scale, technology)),
  )
  const measured = ordered.flatMap((_, index) =>
    statsGrid.some((byUserCount) => byUserCount[index] !== null) ? [index] : [],
  )
  return {
    userCounts: measured.map((index) => itemAt(ordered, index).userCount),
    rows: technologies.map((technology, row) => ({
      technology,
      byUserCount: measured.map((index) => itemAt(statsGrid, row)[index] ?? null),
    })),
  }
}

export function isSweepComparable(sweep: UserCountSweep) {
  return sweep.userCounts.length >= minUserCountsToCompare
}

function pointsOf(
  userCounts: readonly number[],
  byUserCount: readonly (CellStats | null)[],
  read: (stats: CellStats) => Spread | null,
): UserCountPoint[] {
  return userCounts.map((userCount, index) => {
    const stats = byUserCount[index] ?? null
    return { userCount, spread: stats === null ? null : read(stats) }
  })
}

function medianAt(points: readonly UserCountPoint[], userCount: number) {
  return points.find((point) => point.userCount === userCount)?.spread?.median ?? null
}

export function growthPer100Users(
  userCounts: readonly number[],
  byUserCount: readonly (CellStats | null)[],
  read: (stats: CellStats) => Spread | null,
): UserCountGrowth | null {
  const points = pointsOf(userCounts, byUserCount, read)
  const slope = slopeAcrossUserCounts(points)
  if (slope === null) return null
  const firstMedian = medianAt(points, slope.firstUserCount)
  const lastMedian = medianAt(points, slope.lastUserCount)
  if (firstMedian === null || lastMedian === null) return null
  return { ...slope, firstMedian, lastMedian }
}
