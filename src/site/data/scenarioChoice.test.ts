import { expect, test } from 'vitest'
import { defaultScenario } from '../../core/scenario.ts'
import type { PassScenario } from '../../results/passTypes.ts'
import type { ScenarioEntry } from './publishedData.ts'
import { scenarioKeyOf } from './publishPasses.ts'
import { cpuOptionsOf, mainScenarioAt, userCountEntriesOf } from './scenarioChoice.ts'

function entry(overrides: Partial<PassScenario>, scales = [1, 2, 3, 4]): ScenarioEntry {
  const { durationMs, startScoreRate, endScoreRate, userCount, cpuSlowdown } = defaultScenario
  const base = { durationMs, startScoreRate, endScoreRate, userCount, cpuSlowdown }
  const scenario = { ...base, ...overrides }
  const key = scenarioKeyOf(scenario)
  return { key, scenario, savedAt: '2026-12-01T00:00:00Z', scales, runsPerCell: 3, file: key }
}

const entries = [
  entry({}),
  entry({ userCount: 100 }, [1]),
  entry({ userCount: 1600 }, [1]),
  entry({ cpuSlowdown: 4 }),
]

test('the CPU options come from the main user count', () => {
  expect(cpuOptionsOf(entries)).toEqual([1, 4])
  expect(cpuOptionsOf([entry({ userCount: 100, cpuSlowdown: 6 })])).toEqual([6])
})

test('the main scenario is the default load at the chosen CPU', () => {
  expect(mainScenarioAt(entries, 4)?.key).toBe('users-400-cpu-4')
  expect(mainScenarioAt(entries, 1)?.key).toBe('users-400-cpu-1')
  expect(mainScenarioAt(entries, 2)).toBeNull()
})

test('the user count sweep takes one scenario per user count at CPU ×1, fewest users first', () => {
  const sweep = userCountEntriesOf([
    ...entries,
    entry({ userCount: 100 }, [1, 2]),
    entry({ userCount: 800, endScoreRate: 900 }, [1]),
  ])
  expect(sweep.map((each) => [each.key, each.scales.length])).toEqual([
    ['users-100-cpu-1', 2],
    ['users-400-cpu-1', 4],
    ['users-1600-cpu-1', 1],
  ])
  expect(userCountEntriesOf(entries, 4).map((each) => each.key)).toEqual(['users-400-cpu-4'])
  expect(userCountEntriesOf(entries, 2)).toEqual([])
})
