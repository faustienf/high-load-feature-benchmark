import { describe, expect, it } from 'vitest'
import countsGolden from '../../test/golden/counts.json' with { type: 'json' }
import { expectCommits, sumCommits } from './expectedCommits.ts'
import type { CommitCounts } from './expectedCommits.ts'
import { millisecondsPerSecond, readScenario, scenarioParamNames } from './scenario.ts'
import { createSchedule } from './schedule.ts'
import { componentKinds } from './types.ts'
import type { ComponentKind } from './types.ts'

type CountedRun = {
  delivered: number
  totals: { mounts: number; renders: number }
  renders: Readonly<Record<ComponentKind, CommitCounts & { wastedRenders: number }>>
}

type CellsByTechnology = Readonly<Record<string, { counted: readonly CountedRun[] } | undefined>>

type CountsGolden = {
  scenarios: readonly {
    scenario: { userCount: number; durationMs: number; endScoreRate: number; cpuSlowdown: number }
    countsByScale: Readonly<Record<string, CellsByTechnology | undefined>>
  }[]
}

const golden: CountsGolden = countsGolden

type CountedCell = {
  label: string
  params: URLSearchParams
  scale: number
  runs: CountedRun[]
}

function countedCells(): CountedCell[] {
  return golden.scenarios.flatMap(({ scenario, countsByScale }) =>
    Object.entries(countsByScale).flatMap(([scaleText, cellsByTechnology]) => {
      const runs = Object.values(cellsByTechnology ?? {}).flatMap(
        (cell) => cell?.counted.slice(0, 1) ?? [],
      )
      if (runs.length === 0) return []
      const names = scenarioParamNames
      const params = new URLSearchParams([
        [names.users, String(scenario.userCount)],
        [names.scale, scaleText],
        [names.seconds, String(scenario.durationMs / millisecondsPerSecond)],
        [names.rate, String(scenario.endScoreRate)],
        [names.cpu, String(scenario.cpuSlowdown)],
      ])
      const label = `${scenario.userCount} users, scale ${scaleText}, cpu ${scenario.cpuSlowdown}`
      return [{ label, params, scale: Number(scaleText), runs }]
    }),
  )
}

const cells = countedCells()

describe('expected commits against the counted golden runs', () => {
  it('covers every counted cell', () => {
    expect(cells.map(({ label }) => label)).toEqual([
      '400 users, scale 1, cpu 1',
      '400 users, scale 2, cpu 1',
      '400 users, scale 3, cpu 1',
      '400 users, scale 4, cpu 1',
      '100 users, scale 1, cpu 1',
      '1600 users, scale 1, cpu 1',
    ])
  })

  it.each(cells.map((cell) => [cell.label, cell] as const))(
    '%s: renders and mounts per kind and in total',
    (_, { params, scale, runs }) => {
      const schedule = createSchedule(readScenario(params))
      const expected = expectCommits(schedule, scale)
      for (const run of runs) {
        expect(run.delivered).toBe(schedule.events.length)
        for (const kind of componentKinds) {
          const { renders, mounts, wastedRenders } = run.renders[kind]
          expect({ kind, renders, mounts, wastedRenders }).toEqual({
            kind,
            ...expected[kind],
            wastedRenders: 0,
          })
        }
        expect(sumCommits(expected)).toEqual({
          mounts: run.totals.mounts,
          renders: run.totals.renders,
        })
      }
    },
  )

  it('counts only the delivered prefix when given one', () => {
    const schedule = createSchedule(
      readScenario(new URLSearchParams({ users: '60', seconds: '8' })),
    )
    const all = sumCommits(expectCommits(schedule, 1))
    const half = sumCommits(expectCommits(schedule, 1, schedule.events.length / 2))
    expect(sumCommits(expectCommits(schedule, 1, 0))).toEqual({ mounts: 0, renders: 0 })
    expect(half.renders).toBeGreaterThan(0)
    expect(half.renders).toBeLessThan(all.renders)
  })
})
