import { defaultScenario, scales as everyScale } from '../core/scenario.ts'
import type { PassScenario } from './passTypes.ts'
import { scenarioKeyOf } from './scenarioList.ts'

export type PlannedScenario = {
  key: string
  scenario: PassScenario
  scales: readonly number[]
}

function plannedScenario(
  userCount: number,
  cpuSlowdown: number,
  scales: readonly number[],
): PlannedScenario {
  const scenario: PassScenario = {
    durationMs: defaultScenario.durationMs,
    startScoreRate: defaultScenario.startScoreRate,
    endScoreRate: defaultScenario.endScoreRate,
    userCount,
    cpuSlowdown,
  }
  return { key: scenarioKeyOf(scenario), scenario, scales }
}

const firstScaleOnly = [defaultScenario.scale]

export const publishedScenarioSet: readonly PlannedScenario[] = [
  plannedScenario(defaultScenario.userCount, 1, everyScale),
  plannedScenario(100, 1, firstScaleOnly),
  plannedScenario(1600, 1, firstScaleOnly),
  plannedScenario(defaultScenario.userCount, 4, everyScale),
]

export function findPlannedScenario(key: string): PlannedScenario | undefined {
  return publishedScenarioSet.find((planned) => planned.key === key)
}
