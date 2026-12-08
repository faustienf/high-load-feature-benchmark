import type { Scenario } from './types.ts'

export const millisecondsPerSecond = 1000

export function wholeSecondsOf(durationMs: number) {
  return Math.floor(durationMs / millisecondsPerSecond)
}

const defaultSeconds = 30

export const defaultScenario: Readonly<Scenario> = {
  warmupMs: millisecondsPerSecond,
  durationMs: defaultSeconds * millisecondsPerSecond,
  userCount: 400,
  startScoreRate: 50,
  endScoreRate: 500,
  scale: 1,
  cpuSlowdown: 1,
}

export const maxScale = 4
export const scales = Array.from({ length: maxScale }, (_, index) => index + 1)
export const maxCpuSlowdown = 20
export const maxUserCount = 6400
export const maxSeconds = 300
export const maxScoreRate = 5000
export const defaultRepeats = 3
export const maxRepeats = 5

export const scenarioParamNames = {
  users: 'users',
  scale: 'scale',
  seconds: 'seconds',
  rate: 'rate',
  cpu: 'cpu',
} as const

const repeatsParamName = 'repeats'

function readLastValue(params: URLSearchParams, name: string) {
  return params.getAll(name).at(-1)
}

function readPositiveInteger(params: URLSearchParams, name: string, fallback: number) {
  const rounded = Math.round(Number(readLastValue(params, name)))
  return Number.isFinite(rounded) && rounded > 0 ? rounded : fallback
}

export function readScenario(params: URLSearchParams): Scenario {
  const names = scenarioParamNames
  const seconds = readPositiveInteger(params, names.seconds, defaultSeconds)
  const scale = readPositiveInteger(params, names.scale, defaultScenario.scale)
  const cpuSlowdown = readPositiveInteger(params, names.cpu, defaultScenario.cpuSlowdown)

  return {
    ...defaultScenario,
    durationMs: seconds * millisecondsPerSecond,
    endScoreRate: readPositiveInteger(params, names.rate, defaultScenario.endScoreRate),
    userCount: readPositiveInteger(params, names.users, defaultScenario.userCount),
    scale: Math.min(maxScale, scale),
    cpuSlowdown: Math.min(maxCpuSlowdown, cpuSlowdown),
  }
}

export function readRepeats(params: URLSearchParams) {
  return Math.min(maxRepeats, readPositiveInteger(params, repeatsParamName, defaultRepeats))
}

export function toScenarioParams(scenario: Scenario): URLSearchParams {
  const names = scenarioParamNames
  return new URLSearchParams([
    [names.users, String(scenario.userCount)],
    [names.scale, String(scenario.scale)],
    [names.seconds, String(scenario.durationMs / millisecondsPerSecond)],
    [names.rate, String(scenario.endScoreRate)],
    [names.cpu, String(scenario.cpuSlowdown)],
  ])
}
