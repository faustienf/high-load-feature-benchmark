import { describe, expect, it } from 'vitest'
import passJson from '../../results/passes/legacy-poc/pass.json' with { type: 'json' }
import { loadPass } from './loadPass.ts'
import { scenarioKeyOf } from './scenarioList.ts'
import { findPlannedScenario, publishedScenarioSet } from './scenarioSet.ts'

describe('published scenario set', () => {
  it('lists the scenarios and scales of the published pass', () => {
    const pass = loadPass(passJson)
    expect(
      publishedScenarioSet.map(({ key, scenario, scales }) => ({ key, scenario, scales })),
    ).toEqual(
      pass.scenarios.map(({ scenario, resultsByScale }) => ({
        key: scenarioKeyOf(scenario),
        scenario,
        scales: Object.keys(resultsByScale).map(Number),
      })),
    )
  })

  it('finds a scenario by its key', () => {
    expect(findPlannedScenario('users-400-cpu-4')?.scenario.cpuSlowdown).toBe(4)
    expect(findPlannedScenario('users-400-cpu-2')).toBeUndefined()
  })
})
