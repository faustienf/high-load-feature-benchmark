import { pickDetailsRun } from '../../../analysis/detailsRun.ts'
import { lostEventsPercentOf } from '../../../analysis/scoreboard.ts'
import { defaultScenario } from '../../../core/scenario.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import { eventsPerSecondOf } from '../facts/scheduleFacts.ts'

export type Backlog = {
  scheduled: readonly number[]
  delivered: readonly number[]
  run: { delivered: number; scheduled: number }
  deliveredShare: number
  medianLostPercent: number | null
}

function cumulative(values: readonly number[]) {
  let sum = 0
  return values.map((value) => {
    sum += value
    return sum
  })
}

export function backlogOf(data: ScenarioData, technology: string, scale: number): Backlog | null {
  const cell = data.results[String(scale)]?.[technology]
  if (cell === undefined) return null
  const run = pickDetailsRun(cell)
  const samples = run?.details?.samples
  if (run === null || samples === undefined) return null
  const schedule = eventsPerSecondOf({ ...defaultScenario, ...data.scenario, scale })
  const scheduled = cumulative(samples.map((_, second) => schedule[second]?.total ?? 0))
  const sampled = cumulative(samples.map((sample) => sample.events))
  const lastSecond = samples.length - 1
  const deliveredBy = (second: number, count: number) =>
    Math.min(second === lastSecond ? run.delivered : count, scheduled[second] ?? count)
  const row = data.scoreboard.rows.find((candidate) => candidate.technology === technology)
  const stats = row?.cells[data.scoreboard.scales.indexOf(scale)]?.stats ?? null
  return {
    scheduled,
    delivered: sampled.map((count, second) => deliveredBy(second, count)),
    run: { delivered: run.delivered, scheduled: run.scheduled },
    deliveredShare: run.scheduled === 0 ? 0 : run.delivered / run.scheduled,
    medianLostPercent: lostEventsPercentOf(stats),
  }
}
