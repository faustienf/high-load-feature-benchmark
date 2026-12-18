import { describe, expect, it } from 'vitest'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import type { UserCountSweep } from '../../../analysis/userCountSweep.ts'
import { buildUserCountSweep } from '../../../analysis/userCountSweep.ts'
import { buildPalette } from '../../palette/palette.ts'
import {
  hasAnyCell,
  noFinishedRunNotes,
  noRunsNotes,
  shownRowsOf,
  sweepGridOf,
} from './userCountGrid.ts'

const palette = buildPalette(technologies)
const nameOf = (technology: string) => palette.of(technology).label

const sweep = buildUserCountSweep(
  [100, 400, 1600].map((userCount) => ({
    userCount,
    results: passScenarioLike({ userCount, cpuSlowdown: 1 }).resultsByScale,
  })),
  technologies,
)

function sweepTimedOutAt(technology: string, timedOutUserCounts: readonly number[]) {
  return buildUserCountSweep(
    [100, 400, 1600].map((userCount) => {
      const results = passScenarioLike({ userCount, cpuSlowdown: 1 }).resultsByScale
      if (!timedOutUserCounts.includes(userCount)) return { userCount, results }
      const timedOut = { ...results['1'], [technology]: { runs: [], failedRuns: 3 } }
      return { userCount, results: { ...results, 1: timedOut } }
    }),
    technologies,
  )
}

function withoutCells(
  technology: string,
  indexes: readonly number[],
  from: UserCountSweep = sweep,
): UserCountSweep {
  return {
    ...from,
    rows: from.rows.map((row) =>
      row.technology !== technology
        ? row
        : {
            ...row,
            byUserCount: row.byUserCount.map((stats, index) =>
              indexes.includes(index) ? null : stats,
            ),
            headroomByUserCount: row.headroomByUserCount.map((headroom, index) =>
              indexes.includes(index) ? null : headroom,
            ),
          },
    ),
  }
}

describe('user count grid', () => {
  it('reads the sweep as a grid with user counts for scales', () => {
    const grid = sweepGridOf(sweep)
    expect(grid.scales).toEqual([100, 400, 1600])
    expect(grid.rows.map(({ technology }) => technology)).toEqual([...technologies])
    expect(grid.rows[0]?.byScale).toBe(sweep.rows[0]?.byUserCount)
  })

  it('shows the visible libraries with a cell, in pass order', () => {
    const visible = ['zustand', 'reatom']
    expect(shownRowsOf(sweep, visible).map(({ technology }) => technology)).toEqual(
      technologies.filter((technology) => visible.includes(technology)),
    )
    const empty = withoutCells('reatom', [0, 1, 2])
    expect(shownRowsOf(empty, visible).map(({ technology }) => technology)).toEqual(['zustand'])
  })

  it('names the user counts a visible library has no runs at', () => {
    expect(noRunsNotes(sweep, technologies, nameOf)).toEqual([])
    const missing = withoutCells('reatom', [2])
    expect(noRunsNotes(missing, technologies, nameOf)).toEqual([
      'Reatom has no runs at 1,600\u00a0users.',
    ])
    expect(noRunsNotes(missing, ['zustand'], nameOf)).toEqual([])
    const empty = withoutCells('reatom', [0, 1, 2])
    expect(empty.rows.some((row) => row.technology === 'reatom' && hasAnyCell(row))).toBe(false)
    expect(noRunsNotes(empty, technologies, nameOf)).toEqual([
      'Reatom has no runs at these user counts.',
    ])
  })

  it('names a visible library whose every run timed out', () => {
    expect(noFinishedRunNotes(sweep, technologies, nameOf)).toEqual([])
    const everywhere = sweepTimedOutAt('zustand', [100, 400, 1600])
    const zustand = everywhere.rows.find((row) => row.technology === 'zustand')
    expect(zustand?.byUserCount).toEqual([null, null, null])
    expect(zustand?.headroomByUserCount.map((headroom) => headroom?.isTimedOut)).toEqual([
      true,
      true,
      true,
    ])
    expect(shownRowsOf(everywhere, ['zustand']).map(({ technology }) => technology)).toEqual([
      'zustand',
    ])
    expect(noRunsNotes(everywhere, technologies, nameOf)).toEqual([])
    expect(noFinishedRunNotes(everywhere, technologies, nameOf)).toEqual([
      'Zustand timed out at every user count: no event time or memory reading.',
    ])
    expect(noFinishedRunNotes(everywhere, ['reatom'], nameOf)).toEqual([])
    const partly = withoutCells('zustand', [0], sweepTimedOutAt('zustand', [400, 1600]))
    expect(noRunsNotes(partly, technologies, nameOf)).toEqual([
      'Zustand has no runs at 100\u00a0users.',
    ])
    expect(noFinishedRunNotes(partly, technologies, nameOf)).toEqual([
      'Zustand timed out at 400 and 1,600\u00a0users: no event time or memory reading.',
    ])
    expect(noFinishedRunNotes(sweepTimedOutAt('zustand', [1600]), technologies, nameOf)).toEqual([])
  })
})
