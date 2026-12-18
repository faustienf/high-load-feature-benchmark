import { describe, expect, it } from 'vitest'
import type { ResultsByScale } from '../results/passTypes.ts'
import { buildScaleVerdicts } from './scaleVerdicts.ts'
import { analysisGolden, passScenarioLike, technologies } from './testing/goldenCases.ts'
import { buildUserCountSweep, isSweepComparable, userCountSweepScale } from './userCountSweep.ts'
import type { UserCountResults } from './userCountSweep.ts'

const { userCounts, scale } = analysisGolden.userCountSlopes

const sweepEntries: UserCountResults[] = userCounts.map((userCount) => ({
  userCount,
  results: passScenarioLike({ userCount, cpuSlowdown: 1 }).resultsByScale,
}))

function withoutScaleOne(results: ResultsByScale): ResultsByScale {
  return Object.fromEntries(Object.entries(results).filter(([key]) => key !== '1'))
}

function timedOutAtScaleOne(results: ResultsByScale): ResultsByScale {
  const timedOut = Object.fromEntries(
    technologies.map((technology) => [technology, { runs: [], failedRuns: 3 }]),
  )
  return { ...results, 1: timedOut }
}

describe('user count sweep', () => {
  it('reads the published sweep at the scale the original compared', () => {
    expect(userCountSweepScale).toBe(scale)
    const sweep = buildUserCountSweep(sweepEntries.toReversed(), technologies)
    expect(sweep.userCounts).toEqual([100, 400, 1600])
    expect(sweep.rows.map((row) => row.technology)).toEqual([...technologies])
    expect(isSweepComparable(sweep)).toBe(true)
  })

  it('gives every cell the headroom of the golden scale verdicts at the sweep scale', () => {
    const sweep = buildUserCountSweep(sweepEntries, technologies)
    for (const row of sweep.rows) {
      sweep.userCounts.forEach((userCount, index) => {
        const entry = sweepEntries.find((candidate) => candidate.userCount === userCount)
        if (entry === undefined) throw new Error(`no entry for ${userCount} users`)
        const [verdict] = buildScaleVerdicts(entry.results, [row.technology])
        const expected = verdict?.headroom.find((cell) => cell.scale === userCountSweepScale)
        expect(row.headroomByUserCount[index]).toEqual(expected ?? null)
      })
    }
  })

  it('keeps a user count whose every run timed out, as timed-out headroom without stats', () => {
    const [fewest, middle, most] = sweepEntries
    if (fewest === undefined || middle === undefined || most === undefined) throw new Error()
    const timedOut = { ...most, results: timedOutAtScaleOne(most.results) }
    const sweep = buildUserCountSweep([fewest, middle, timedOut], technologies)
    expect(sweep.userCounts).toEqual([100, 400, 1600])
    for (const row of sweep.rows) {
      expect(row.byUserCount[2]).toBeNull()
      expect(row.headroomByUserCount[2]).toMatchObject({ isTimedOut: true, band: 'saturated' })
    }
  })

  it('drops user counts without a single measured cell and stops comparing below two', () => {
    const [fewest, middle, most] = sweepEntries
    if (fewest === undefined || middle === undefined || most === undefined) throw new Error()
    const empty = { ...most, results: withoutScaleOne(most.results) }
    const sweep = buildUserCountSweep([fewest, middle, empty], technologies)
    expect(sweep.userCounts).toEqual([100, 400])
    expect(isSweepComparable(buildUserCountSweep([middle, empty], technologies))).toBe(false)
  })

  it('leaves a library without a cell at one user count empty there', () => {
    const [fewest, middle] = sweepEntries
    if (fewest === undefined || middle === undefined) throw new Error()
    const { reatom: _dropped, ...otherCells } = fewest.results['1'] ?? {}
    const entries = [{ ...fewest, results: { ...fewest.results, 1: otherCells } }, middle]
    const reatom = buildUserCountSweep(entries, technologies).rows.find(
      (row) => row.technology === 'reatom',
    )
    expect(reatom?.byUserCount[0]).toBeNull()
    expect(reatom?.headroomByUserCount[0]).toBeNull()
    expect(reatom?.byUserCount[1]).not.toBeNull()
  })
})
