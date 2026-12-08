import { describe, expect, it } from 'vitest'
import {
  checkPositiveInteger,
  isParamError,
  readExactChoice,
  readRunId,
  readRunOrder,
} from './params.ts'

const modes = ['lab', 'count'] as const

describe('exact choice parameters', () => {
  it('falls back when the parameter is absent', () => {
    expect(readExactChoice(new URLSearchParams(), 'mode', modes, 'lab')).toBe('lab')
  })

  it('takes the last value when it is one of the choices', () => {
    expect(readExactChoice(new URLSearchParams('mode=lab&mode=count'), 'mode', modes, 'lab')).toBe(
      'count',
    )
  })

  it('rejects anything that is not exactly a choice', () => {
    for (const search of ['mode=Count', 'mode=count%20', 'mode=', 'mode=count&mode=x']) {
      const result = readExactChoice(new URLSearchParams(search), 'mode', modes, 'lab')
      expect(isParamError(result), search).toBe(true)
    }
  })

  it('names the parameter and the allowed values in the error', () => {
    expect(readExactChoice(new URLSearchParams('mode=x'), 'mode', modes, 'lab')).toEqual({
      param: 'mode',
      message: 'mode must be one of lab, count, got "x"',
    })
  })
})

describe('positive integer parameters', () => {
  it('accepts an absent parameter and a positive whole number up to the limit', () => {
    expect(checkPositiveInteger(new URLSearchParams(), 'scale', 4)).toBeNull()
    expect(checkPositiveInteger(new URLSearchParams('scale=9&scale=4'), 'scale', 4)).toBeNull()
    expect(checkPositiveInteger(new URLSearchParams('users=1600'), 'users')).toBeNull()
  })

  it('rejects anything that is not exactly a positive whole number', () => {
    for (const value of ['abc', '0', '-1', '1.5', '2e3', '08', ' 4', '4 ', '', '0x10']) {
      const search = new URLSearchParams({ users: value })
      expect(checkPositiveInteger(search, 'users'), JSON.stringify(value)).toMatchObject({
        param: 'users',
      })
    }
    const unsafe = new URLSearchParams({ users: '9'.repeat(17) })
    expect(checkPositiveInteger(unsafe, 'users')).toMatchObject({ param: 'users' })
  })

  it('rejects a value above the limit and names the range', () => {
    expect(checkPositiveInteger(new URLSearchParams('scale=5'), 'scale', 4)).toEqual({
      param: 'scale',
      message: 'scale must be a whole number from 1 to 4, got "5"',
    })
    expect(checkPositiveInteger(new URLSearchParams('seconds=0'), 'seconds')).toEqual({
      param: 'seconds',
      message: 'seconds must be a whole number of at least 1, got "0"',
    })
  })
})

describe('run order', () => {
  it('reads forward and reverse exactly', () => {
    expect(readRunOrder(new URLSearchParams())).toBe('forward')
    expect(readRunOrder(new URLSearchParams('order=reverse'))).toBe('reverse')
    expect(readRunOrder(new URLSearchParams('order=reverse&order=forward'))).toBe('forward')
    expect(isParamError(readRunOrder(new URLSearchParams('order=reversed')))).toBe(true)
  })
})

describe('run id', () => {
  it('keeps a safe last value and falls back to local otherwise', () => {
    expect(readRunId(new URLSearchParams())).toBe('local')
    expect(readRunId(new URLSearchParams('runId=a-1&runId=B-2'))).toBe('B-2')
    expect(readRunId(new URLSearchParams('runId=has space'))).toBe('local')
    expect(readRunId(new URLSearchParams(`runId=${'x'.repeat(65)}`))).toBe('local')
    expect(readRunId(new URLSearchParams(`runId=${'x'.repeat(64)}`))).toBe('x'.repeat(64))
  })
})
