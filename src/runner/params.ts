import {
  maxCpuSlowdown,
  maxScale,
  maxScoreRate,
  maxSeconds,
  maxUserCount,
  readScenario,
  scenarioParamNames,
} from '../core/scenario.ts'
import type { Scenario } from '../core/types.ts'
import {
  checkPositiveInteger,
  isParamError,
  readExactChoice,
  readRunId,
  readRunOrder,
} from '../harness/params.ts'
import type { ParamError } from '../harness/params.ts'
import { runModes } from '../harness/protocol.ts'
import type { RunMode } from '../harness/protocol.ts'
import type { RunPacing } from '../harness/runner/createRunner.ts'

export type RunnerPageParams = {
  technology: string
  mode: RunMode
  pacing: RunPacing
  hasDeadline: boolean
  runId: string
  highlight: boolean
  autostart: boolean
  scenario: Scenario
}

const pacings = ['realtime', 'drain'] as const satisfies readonly RunPacing[]
const switchValues = ['0', '1'] as const

export const runParamNames = {
  technology: 'tech',
  mode: 'mode',
  pacing: 'pace',
  highlight: 'highlight',
  autostart: 'autostart',
} as const

const scenarioLimits: readonly (readonly [name: string, max: number])[] = [
  [scenarioParamNames.users, maxUserCount],
  [scenarioParamNames.scale, maxScale],
  [scenarioParamNames.seconds, maxSeconds],
  [scenarioParamNames.rate, maxScoreRate],
  [scenarioParamNames.cpu, maxCpuSlowdown],
]

function readExactScenario(params: URLSearchParams): Scenario | ParamError {
  for (const [name, max] of scenarioLimits) {
    const error = checkPositiveInteger(params, name, max)
    if (error !== null) return error
  }
  return readScenario(params)
}

function readTechnology(params: URLSearchParams): string | ParamError {
  const technology = params.getAll(runParamNames.technology).at(-1)
  if (technology === undefined || technology === '') {
    return {
      param: runParamNames.technology,
      message: 'tech is required, for example ?tech=reference',
    }
  }
  return technology
}

function readSwitch(params: URLSearchParams, name: string, fallback: '0' | '1') {
  const value = readExactChoice(params, name, switchValues, fallback)
  return isParamError(value) ? value : value === '1'
}

export function readRunnerPageParams(
  search: string,
): { params: RunnerPageParams } | { error: ParamError } {
  const query = new URLSearchParams(search)
  const technology = readTechnology(query)
  if (isParamError(technology)) return { error: technology }
  const mode = readExactChoice(query, runParamNames.mode, runModes, 'manual')
  if (isParamError(mode)) return { error: mode }
  const pacing = readExactChoice(query, runParamNames.pacing, pacings, 'realtime')
  if (isParamError(pacing)) return { error: pacing }
  if (pacing === 'drain' && mode !== 'count') {
    const message = `pace=drain works only with mode=count, got mode=${mode}`
    return { error: { param: runParamNames.pacing, message } }
  }
  const highlight = readSwitch(query, runParamNames.highlight, '1')
  if (isParamError(highlight)) return { error: highlight }
  const autostart = readSwitch(query, runParamNames.autostart, '0')
  if (isParamError(autostart)) return { error: autostart }
  const order = readRunOrder(query)
  if (isParamError(order)) return { error: order }
  const scenario = readExactScenario(query)
  if (isParamError(scenario)) return { error: scenario }
  const isManual = mode === 'manual'
  return {
    params: {
      technology,
      mode,
      pacing,
      hasDeadline: mode !== 'count',
      runId: readRunId(query),
      highlight: isManual && highlight,
      autostart: !isManual || autostart,
      scenario,
    },
  }
}

export function readEnvelopeHints(search: string): {
  technology: string
  mode: RunMode
  runId: string
} {
  const query = new URLSearchParams(search)
  const mode = readExactChoice(query, runParamNames.mode, runModes, 'manual')
  return {
    technology: query.getAll(runParamNames.technology).at(-1) ?? '',
    mode: isParamError(mode) ? 'manual' : mode,
    runId: readRunId(query),
  }
}
