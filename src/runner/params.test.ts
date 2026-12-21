import { describe, expect, it } from 'vitest'
import {
  defaultScenario,
  maxCpuSlowdown,
  maxScale,
  maxScoreRate,
  maxSeconds,
  maxUserCount,
} from '../core/scenario.ts'
import { readRunnerPageParams } from './params.ts'

function paramsOf(search: string) {
  const result = readRunnerPageParams(search)
  if ('error' in result) throw new Error(`unexpected error: ${result.error.message}`)
  return result.params
}

function errorOf(search: string) {
  const result = readRunnerPageParams(search)
  if (!('error' in result)) throw new Error(`expected an error for ${search}`)
  return result.error
}

describe('runner page params', () => {
  it('defaults to a manual realtime run with highlighting and the default scenario', () => {
    expect(paramsOf('?tech=reference')).toEqual({
      technology: 'reference',
      mode: 'manual',
      pacing: 'realtime',
      hasDeadline: true,
      runId: 'local',
      highlight: true,
      autostart: false,
      scenario: defaultScenario,
    })
  })

  it('reads every known param and takes the last value of a repeated one', () => {
    const params = paramsOf(
      '?tech=other&tech=reference&mode=count&pace=drain&runId=a-1&users=100&scale=2&seconds=8&rate=100&cpu=4&order=reverse',
    )
    expect(params).toMatchObject({
      technology: 'reference',
      mode: 'count',
      pacing: 'drain',
      hasDeadline: false,
      runId: 'a-1',
      highlight: false,
      autostart: true,
    })
    expect(params.scenario).toMatchObject({
      userCount: 100,
      scale: 2,
      durationMs: 8000,
      endScoreRate: 100,
      cpuSlowdown: 4,
    })
  })

  it('autostarts and never highlights in measured modes', () => {
    for (const mode of ['top', 'embed', 'count']) {
      expect(paramsOf(`?tech=reference&mode=${mode}&highlight=1`)).toMatchObject({
        mode,
        highlight: false,
        autostart: true,
      })
    }
  })

  it('keeps the deadline everywhere except count mode', () => {
    expect(paramsOf('?tech=reference&mode=top').hasDeadline).toBe(true)
    expect(paramsOf('?tech=reference&mode=count').hasDeadline).toBe(false)
  })

  it('reads the manual switches', () => {
    expect(paramsOf('?tech=reference&highlight=0&autostart=1')).toMatchObject({
      highlight: false,
      autostart: true,
    })
  })

  it('ignores unknown names and falls back to local for a bad run id', () => {
    expect(paramsOf('?tech=reference&color=blue&runId=has%20space').runId).toBe('local')
  })

  it('rejects a missing technology', () => {
    expect(errorOf('').param).toBe('tech')
    expect(errorOf('?tech=').param).toBe('tech')
  })

  it.each([
    ['mode', '?tech=reference&mode=fast'],
    ['pace', '?tech=reference&mode=count&pace=slow'],
    ['highlight', '?tech=reference&highlight=yes'],
    ['autostart', '?tech=reference&autostart=true'],
    ['order', '?tech=reference&order=backwards'],
  ])('rejects a bad %s value', (param, search) => {
    expect(errorOf(search).param).toBe(param)
  })

  it.each([
    ['users', 'abc'],
    ['users', '0'],
    ['scale', '9'],
    ['scale', '1.5'],
    ['seconds', '0'],
    ['seconds', '-5'],
    ['rate', '2e2'],
    ['cpu', '21'],
    ['cpu', ''],
    ['users', '6401'],
    ['users', '40000000'],
    ['seconds', '301'],
    ['rate', '5001'],
  ])('rejects %s=%s instead of measuring another scenario', (param, value) => {
    expect(errorOf(`?tech=reference&mode=top&${param}=${value}`).param).toBe(param)
  })

  it('names the upper limit in the message', () => {
    expect(errorOf('?tech=reference&users=6401').message).toBe(
      'users must be a whole number from 1 to 6400, got "6401"',
    )
  })

  it('takes the scenario limits themselves', () => {
    expect(paramsOf('?tech=reference&scale=4&cpu=20&users=1&seconds=1&rate=1').scenario).toEqual({
      ...defaultScenario,
      scale: 4,
      cpuSlowdown: 20,
      userCount: 1,
      durationMs: 1000,
      endScoreRate: 1,
    })
    const largest = `?tech=reference&users=${maxUserCount}&scale=${maxScale}&seconds=${maxSeconds}&rate=${maxScoreRate}&cpu=${maxCpuSlowdown}`
    expect(paramsOf(largest).scenario).toEqual({
      ...defaultScenario,
      userCount: 6400,
      scale: 4,
      durationMs: 300_000,
      endScoreRate: 5000,
      cpuSlowdown: 20,
    })
  })

  it('allows drain pacing only in count mode', () => {
    expect(errorOf('?tech=reference&mode=top&pace=drain')).toMatchObject({ param: 'pace' })
    expect(errorOf('?tech=reference&pace=drain')).toMatchObject({ param: 'pace' })
    expect(paramsOf('?tech=reference&mode=count&pace=drain').pacing).toBe('drain')
  })
})
