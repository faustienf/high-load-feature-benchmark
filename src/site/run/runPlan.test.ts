import { describe, expect, it } from 'vitest'
import { readRunnerPageParams } from '../../runner/params.ts'
import {
  findRunPageScenario,
  runPageQueueOf,
  runnerUrlOf,
  runPageScenarioDetail,
  runPageScenarioTitle,
  runPageScenarios,
  leastMinutesOf,
  runCountOf,
} from './runPlan.ts'

function plannedAt(key: string) {
  const planned = findRunPageScenario(key)
  if (planned === undefined) throw new Error(`no Run page scenario ${key}`)
  return planned
}

describe('Run page plan', () => {
  it('offers the published scenarios at CPU ×1 only', () => {
    expect(runPageScenarios.map(({ key }) => key)).toEqual([
      'users-400-cpu-1',
      'users-100-cpu-1',
      'users-1600-cpu-1',
    ])
    expect(findRunPageScenario('users-400-cpu-4')).toBeUndefined()
    expect(runPageScenarioTitle(plannedAt('users-1600-cpu-1'))).toBe('1,600 users')
    expect(runPageScenarioDetail(plannedAt('users-400-cpu-1'))).toBe('scales 1–4 · 30 s per run')
    expect(runPageScenarioDetail(plannedAt('users-100-cpu-1'))).toBe('scale 1 · 30 s per run')
  })

  it('runs even repeats in reverse order and counts the runs and least minutes', () => {
    const planned = plannedAt('users-100-cpu-1')
    const queue = runPageQueueOf(planned, ['reatom', 'zustand'], 2)
    expect(queue.map(({ technology, repeat }) => `${technology}-${repeat}`)).toEqual([
      'reatom-1',
      'zustand-1',
      'zustand-2',
      'reatom-2',
    ])
    expect(runCountOf(planned, 2, 2)).toBe(queue.length)
    expect(runCountOf(plannedAt('users-400-cpu-1'), 8, 3)).toBe(96)
    expect(leastMinutesOf(planned, 4)).toBe(2)
    expect(leastMinutesOf(planned, 3)).toBe(2)
  })

  it('builds an embed run URL that the runner page reads back as the same run', () => {
    const [ticket] = runPageQueueOf(plannedAt('users-400-cpu-1'), ['reatom'], 1).slice(-1)
    if (ticket === undefined) throw new Error('the queue is empty')
    const url = new URL(runnerUrlOf('/base/', ticket), 'http://127.0.0.1')
    expect(url.pathname).toBe('/base/runner/')
    const read = readRunnerPageParams(url.search)
    if (!('params' in read)) throw new Error(read.error.message)
    expect(read.params).toMatchObject({
      technology: 'reatom',
      mode: 'embed',
      runId: ticket.runId,
      highlight: false,
      autostart: true,
      hasDeadline: true,
    })
    expect(read.params.scenario).toMatchObject({ ...ticket.scenario, scale: 4 })
  })

  it('builds a highlighted run URL that plays the same run by itself with render flashes', () => {
    const [ticket] = runPageQueueOf(plannedAt('users-400-cpu-1'), ['reatom'], 1).slice(-1)
    if (ticket === undefined) throw new Error('the queue is empty')
    const url = new URL(runnerUrlOf('/base/', ticket, 'highlighted'), 'http://127.0.0.1')
    const read = readRunnerPageParams(url.search)
    if (!('params' in read)) throw new Error(read.error.message)
    expect(read.params).toMatchObject({
      technology: 'reatom',
      mode: 'manual',
      runId: ticket.runId,
      highlight: true,
      autostart: true,
      hasDeadline: true,
    })
    expect(read.params.scenario).toMatchObject({ ...ticket.scenario, scale: 4 })
  })
})
