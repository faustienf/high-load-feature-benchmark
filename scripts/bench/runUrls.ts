import { defaultScenario, toScenarioParams } from '../../src/core/scenario.ts'
import type { RunMode } from '../../src/harness/protocol.ts'
import type { RunTicket } from '../../src/results/runQueue.ts'

const gateCell = { users: defaultScenario.userCount, scale: defaultScenario.scale }

export function runUrlOf(origin: string, ticket: RunTicket, mode: RunMode) {
  const params = toScenarioParams({ ...defaultScenario, ...ticket.scenario, scale: ticket.scale })
  params.set('tech', ticket.technology)
  params.set('mode', mode)
  params.set('runId', ticket.runId)
  return `${origin}/run/?${params.toString()}`
}

export function gateUrlOf(origin: string, technology: string, isRealtimeOnly: boolean) {
  const params = new URLSearchParams({
    tech: technology,
    mode: 'count',
    pace: isRealtimeOnly ? 'realtime' : 'drain',
    users: String(gateCell.users),
    scale: String(gateCell.scale),
    runId: `gate-${technology}`,
  })
  return `${origin}/run/?${params.toString()}`
}
