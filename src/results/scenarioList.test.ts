import { describe, expect, it } from 'vitest'
import type { PassScenario, ScenarioResults } from './passTypes.ts'
import { findScenarioResults, isSameScenario, upsertScenarioResults } from './scenarioList.ts'

const scenario = (overrides: Partial<PassScenario> = {}): PassScenario => ({
  durationMs: 30_000,
  startScoreRate: 50,
  endScoreRate: 500,
  userCount: 400,
  cpuSlowdown: 1,
  ...overrides,
})

const filledCell = { runs: [], failedRuns: 1 }

const entry = (
  overrides: Partial<PassScenario>,
  savedAt: string,
  isEmpty = false,
): ScenarioResults => ({
  scenario: scenario(overrides),
  savedAt,
  resultsByScale: isEmpty ? { '1': {} } : { '1': { reatom: filledCell } },
})

describe('isSameScenario', () => {
  it('compares every scenario parameter, the CPU slowdown included', () => {
    expect(isSameScenario(scenario(), scenario())).toBe(true)
    expect(isSameScenario(scenario(), scenario({ cpuSlowdown: 4 }))).toBe(false)
    expect(isSameScenario(scenario(), scenario({ userCount: 100 }))).toBe(false)
  })
})

describe('upsertScenarioResults', () => {
  const slow = entry({ cpuSlowdown: 4 }, '2026-12-02T17:52:21.903Z')
  const base = entry({}, '2026-12-01T21:36:33.170Z')

  it('replaces the entry of the same scenario in place', () => {
    const next = entry({}, '2026-12-05T10:00:00.000Z')
    expect(upsertScenarioResults([base, slow], next)).toEqual([next, slow])
  })

  it('appends a new scenario', () => {
    expect(upsertScenarioResults([base], slow)).toEqual([base, slow])
  })

  it('removes the scenario when its new results are empty', () => {
    expect(
      upsertScenarioResults([base, slow], entry({}, '2026-12-05T10:00:00.000Z', true)),
    ).toEqual([slow])
    expect(
      upsertScenarioResults([base], entry({ userCount: 100 }, '2026-12-05T10:00:00.000Z', true)),
    ).toEqual([base])
  })

  it('finds results by scenario', () => {
    expect(findScenarioResults([base, slow], scenario({ cpuSlowdown: 4 }))).toBe(slow)
    expect(findScenarioResults([base], scenario({ userCount: 1600 }))).toBeNull()
  })
})
