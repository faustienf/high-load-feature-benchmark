import { defaultScenario, toScenarioParams, wholeSecondsOf } from '../../core/scenario.ts'
import { runQueueOf } from '../../results/runQueue.ts'
import type { RunTicket } from '../../results/runQueue.ts'
import { publishedScenarioSet } from '../../results/scenarioSet.ts'
import type { PlannedScenario } from '../../results/scenarioSet.ts'
import { countText } from '../format/numberText.ts'

export const runPageCpuSlowdown = 1

export const runPageScenarios: readonly PlannedScenario[] = publishedScenarioSet.filter(
  ({ scenario }) => scenario.cpuSlowdown === runPageCpuSlowdown,
)

const secondsPerMinute = 60

export function findRunPageScenario(key: string): PlannedScenario | undefined {
  return runPageScenarios.find((planned) => planned.key === key)
}

export function runPageQueueOf(
  planned: PlannedScenario,
  technologies: readonly string[],
  repeats: number,
): RunTicket[] {
  return runQueueOf([planned], technologies, repeats)
}

export function runCountOf(planned: PlannedScenario, technologies: number, repeats: number) {
  return planned.scales.length * technologies * repeats
}

export function leastMinutesOf(planned: PlannedScenario, runCount: number) {
  return Math.ceil((runCount * wholeSecondsOf(planned.scenario.durationMs)) / secondsPerMinute)
}

function scaleText(scales: readonly number[]) {
  const first = scales[0]
  const last = scales.at(-1)
  if (first === undefined || last === undefined) return 'no scales'
  return first === last ? `scale ${first}` : `scales ${first}–${last}`
}

export function runPageScenarioTitle({ scenario }: PlannedScenario) {
  return `${countText(scenario.userCount)} users`
}

export function runPageScenarioDetail(planned: PlannedScenario) {
  return `${scaleText(planned.scales)} · ${wholeSecondsOf(planned.scenario.durationMs)} s per run`
}

export type RunFrameLook = 'measured' | 'highlighted'

export function runnerUrlOf(base: string, ticket: RunTicket, look: RunFrameLook = 'measured') {
  const params = toScenarioParams({ ...defaultScenario, ...ticket.scenario, scale: ticket.scale })
  params.set('tech', ticket.technology)
  if (look === 'highlighted') {
    params.set('mode', 'manual')
    params.set('autostart', '1')
    params.set('highlight', '1')
  } else {
    params.set('mode', 'embed')
  }
  params.set('runId', ticket.runId)
  return `${base}runner/?${params.toString()}`
}
