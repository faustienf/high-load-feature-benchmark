import { describe, expect, it } from 'vitest'
import type { ResultsByScale } from '../results/passTypes.ts'
import type { CellStats } from './cellStats.ts'
import { analysisGolden, passScenarioLike, technologies } from './testing/goldenCases.ts'
import {
  buildUserCountSweep,
  growthPer100Users,
  isSweepComparable,
  userCountSweepScale,
} from './userCountSweep.ts'
import type { UserCountResults } from './userCountSweep.ts'

const { userCounts, byTechnology, scale } = analysisGolden.userCountSlopes

const sweepEntries: UserCountResults[] = userCounts.map((userCount) => ({
  userCount,
  results: passScenarioLike({ userCount, cpuSlowdown: 1 }).resultsByScale,
}))

const readBoardTime = (stats: CellStats) => stats.boardEventTimeMs

function rowOf(technology: string, entries: readonly UserCountResults[] = sweepEntries) {
  const sweep = buildUserCountSweep(entries, technologies)
  const row = sweep.rows.find((candidate) => candidate.technology === technology)
  if (row === undefined) throw new Error(`no row for ${technology}`)
  return { sweep, row }
}

function withoutScaleOne(results: ResultsByScale): ResultsByScale {
  return Object.fromEntries(Object.entries(results).filter(([key]) => key !== '1'))
}

describe('user count sweep', () => {
  it('reads the published sweep at the scale the original compared', () => {
    expect(userCountSweepScale).toBe(scale)
    const sweep = buildUserCountSweep(sweepEntries.toReversed(), technologies)
    expect(sweep.userCounts).toEqual([100, 400, 1600])
    expect(sweep.rows.map((row) => row.technology)).toEqual([...technologies])
    expect(isSweepComparable(sweep)).toBe(true)
  })

  it('gives the original slope per 100 users and the medians at both ends', () => {
    const { sweep, row } = rowOf('reatom')
    const growth = growthPer100Users(sweep.userCounts, row.byUserCount, readBoardTime)
    expect(growth).toEqual({
      ...byTechnology.reatom?.boardEventTimeMs,
      firstMedian: 0.43,
      lastMedian: 2.09,
    })
  })

  it('drops user counts without a single measured cell and stops comparing below two', () => {
    const [fewest, middle, most] = sweepEntries
    if (fewest === undefined || middle === undefined || most === undefined) throw new Error()
    const empty = { ...most, results: withoutScaleOne(most.results) }
    const sweep = buildUserCountSweep([fewest, middle, empty], technologies)
    expect(sweep.userCounts).toEqual([100, 400])
    expect(isSweepComparable(buildUserCountSweep([middle, empty], technologies))).toBe(false)
  })

  it('has no growth for a library measured at one user count only', () => {
    const [fewest, middle] = sweepEntries
    if (fewest === undefined || middle === undefined) throw new Error()
    const { reatom: _dropped, ...otherCells } = fewest.results['1'] ?? {}
    const entries = [{ ...fewest, results: { ...fewest.results, 1: otherCells } }, middle]
    const { sweep, row } = rowOf('reatom', entries)
    expect(row.byUserCount[0]).toBeNull()
    expect(growthPer100Users(sweep.userCounts, row.byUserCount, readBoardTime)).toBeNull()
    const redux = rowOf('redux', entries).row
    expect(growthPer100Users(sweep.userCounts, redux.byUserCount, readBoardTime)).not.toBeNull()
  })
})
