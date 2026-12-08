import { describe, expect, it } from 'vitest'
import type { OptionalRunMetric } from '../results/passTypes.ts'
import { summarizeCell } from './cellStats.ts'
import { analysisGolden, passScenarioLike, technologies } from './testing/goldenCases.ts'
import { cellAt } from './scales.ts'
import { slopeAcrossUserCounts } from './userCountSlope.ts'

type SpreadMetric = OptionalRunMetric | 'deliveredPercent'

const { scale, cpuSlowdown, userCounts, byTechnology } = analysisGolden.userCountSlopes

const slopesOf = (technology: string) => {
  const stats = userCounts.map((userCount) => {
    const { resultsByScale } = passScenarioLike({ userCount, cpuSlowdown })
    const cell = cellAt(resultsByScale, scale, technology)
    return { userCount, stats: cell === null ? null : summarizeCell(cell) }
  })
  const metrics = Object.keys(byTechnology[technology] ?? {}) as SpreadMetric[]
  return Object.fromEntries(
    metrics.map((metric) => [
      metric,
      slopeAcrossUserCounts(
        stats.map(({ userCount, stats: cell }) => ({ userCount, spread: cell?.[metric] ?? null })),
      ),
    ]),
  )
}

describe('growth per 100 users', () => {
  it('matches the original slope of every metric from 100 to 1600 users', () => {
    expect(
      Object.fromEntries(technologies.map((technology) => [technology, slopesOf(technology)])),
    ).toEqual(byTechnology)
  })

  it('needs two different user counts', () => {
    const spread = { median: 1, min: 1, max: 1 }
    expect(slopeAcrossUserCounts([{ userCount: 400, spread }])).toBeNull()
    expect(
      slopeAcrossUserCounts([
        { userCount: 100, spread: null },
        { userCount: 400, spread },
        { userCount: 1600, spread: null },
      ]),
    ).toBeNull()
  })
})
