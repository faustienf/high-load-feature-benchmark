import { defaultScenario, wholeSecondsOf } from '../core/scenario.ts'
import type { PassScenario, ResultsByScale, ScenarioResults } from './passTypes.ts'

const scenarioIdentity = [
  'durationMs',
  'startScoreRate',
  'endScoreRate',
  'userCount',
  'cpuSlowdown',
] as const satisfies ReadonlyArray<keyof PassScenario>

export function isSameScenario(left: PassScenario, right: PassScenario) {
  return scenarioIdentity.every((key) => left[key] === right[key])
}

export function hasDefaultLoad(scenario: PassScenario) {
  return (
    scenario.durationMs === defaultScenario.durationMs &&
    scenario.startScoreRate === defaultScenario.startScoreRate &&
    scenario.endScoreRate === defaultScenario.endScoreRate
  )
}

export function scenarioKeyOf(scenario: PassScenario) {
  const base = `users-${scenario.userCount}-cpu-${scenario.cpuSlowdown}`
  if (hasDefaultLoad(scenario)) return base
  const seconds = wholeSecondsOf(scenario.durationMs)
  return `${base}-${seconds}s-rate-${scenario.startScoreRate}-${scenario.endScoreRate}`
}

function hasAnyCell(results: ResultsByScale) {
  return Object.values(results).some((cells) => Object.keys(cells).length > 0)
}

export function findScenarioResults(
  list: readonly ScenarioResults[],
  scenario: PassScenario,
): ScenarioResults | null {
  return list.find((entry) => isSameScenario(entry.scenario, scenario)) ?? null
}

export function upsertScenarioResults(
  list: readonly ScenarioResults[],
  next: ScenarioResults,
): ScenarioResults[] {
  const keepsNext = hasAnyCell(next.resultsByScale)
  const isOtherScenario = (entry: ScenarioResults) => !isSameScenario(entry.scenario, next.scenario)
  if (list.every(isOtherScenario)) return keepsNext ? [...list, next] : [...list]
  return list.flatMap((entry) => {
    if (isOtherScenario(entry)) return [entry]
    return keepsNext ? [next] : []
  })
}
