import type { PassScenario } from './passTypes.ts'
import { isSameScenario, scenarioKeyOf } from './scenarioList.ts'
import type { PlannedScenario } from './scenarioSet.ts'

export type PlayedScenario = PassScenario & { scale: number }

export type RunTicket = {
  key: string
  scenario: PassScenario
  scale: number
  technology: string
  repeat: number
  runId: string
}

const longestRunId = 64
const pageLoadSlackMs = 30_000
const runSlackMs = 20_000

function isEven(repeat: number) {
  return repeat % 2 === 0
}

export function runQueueOf(
  plan: readonly PlannedScenario[],
  technologies: readonly string[],
  repeats: number,
): RunTicket[] {
  const cells = plan.flatMap(({ key, scenario, scales }) =>
    Array.from({ length: repeats }, (_, index) => index + 1).flatMap((repeat) => {
      const forward = scales.flatMap((scale) =>
        technologies.map((technology) => ({ key, scenario, scale, technology, repeat })),
      )
      return isEven(repeat) ? forward.toReversed() : forward
    }),
  )
  return cells.map((cell, index) => ({
    ...cell,
    runId: `${index + 1}-${cell.technology}-s${cell.scale}-r${cell.repeat}`.slice(0, longestRunId),
  }))
}

export function runTimeoutMsOf(ticket: Pick<RunTicket, 'scenario'>) {
  const slowdown = Math.max(1, ticket.scenario.cpuSlowdown)
  return (ticket.scenario.durationMs + runSlackMs) * slowdown + pageLoadSlackMs
}

export function playedScenarioProblemOf(
  ticket: Pick<RunTicket, 'scenario' | 'scale'>,
  played: PlayedScenario | null,
) {
  if (played === null) return 'the runner page sent done before ready, so its scenario is unknown'
  if (isSameScenario(played, ticket.scenario) && played.scale === ticket.scale) return null
  return `the runner page played ${scenarioKeyOf(played)} at scale ${played.scale}, not ${scenarioKeyOf(ticket.scenario)} at scale ${ticket.scale}`
}
