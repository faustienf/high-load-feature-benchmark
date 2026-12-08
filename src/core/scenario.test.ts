import { describe, expect, it } from 'vitest'
import { defaultScenario, readRepeats, readScenario, toScenarioParams } from './scenario.ts'

function read(query: string) {
  return readScenario(new URLSearchParams(query))
}

describe('readScenario', () => {
  it('falls back to the defaults without params', () => {
    expect(read('')).toEqual(defaultScenario)
  })

  it('reads users, scale, seconds, rate and cpu', () => {
    expect(read('users=1600&scale=3&seconds=10&rate=200&cpu=4')).toEqual({
      ...defaultScenario,
      userCount: 1600,
      scale: 3,
      durationMs: 10_000,
      endScoreRate: 200,
      cpuSlowdown: 4,
    })
  })

  it('rounds fractional values to the nearest integer', () => {
    expect(read('users=99.5&scale=2.6').userCount).toBe(100)
    expect(read('scale=2.6').scale).toBe(3)
  })

  it.each(['0', '-3', 'abc', '', 'Infinity', '0.4'])(
    'ignores %j and keeps the default',
    (value) => {
      expect(read(`users=${value}&scale=${value}`)).toEqual(defaultScenario)
    },
  )

  it('caps the scale at 4 and the cpu slowdown at 20', () => {
    expect(read('scale=9&cpu=50')).toMatchObject({ scale: 4, cpuSlowdown: 20 })
  })

  it('uses the last value of a repeated param', () => {
    expect(read('users=100&users=1600').userCount).toBe(1600)
  })

  it('keeps the score ramp start and the warmup fixed', () => {
    expect(read('rate=20')).toMatchObject({ startScoreRate: 50, endScoreRate: 20, warmupMs: 1000 })
  })
})

describe('readRepeats', () => {
  it('defaults to 3 and caps at 5', () => {
    expect(readRepeats(new URLSearchParams())).toBe(3)
    expect(readRepeats(new URLSearchParams('repeats=2'))).toBe(2)
    expect(readRepeats(new URLSearchParams('repeats=12'))).toBe(5)
  })
})

describe('toScenarioParams', () => {
  it('writes params that read back into the same scenario', () => {
    const scenario = read('users=100&scale=2&seconds=12&rate=300&cpu=4')
    expect(readScenario(toScenarioParams(scenario))).toEqual(scenario)
  })
})
