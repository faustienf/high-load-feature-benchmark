import { describe, expect, it } from 'vitest'
import {
  atUserCountsText,
  namedUserCountsText,
  userCountsText,
  userPathText,
  userSpanText,
  usersText,
} from './userCountText.ts'

const nbsp = '\u00a0'

const sweepCounts = [100, 400, 1600]

describe('user count texts', () => {
  it('keeps a count and "users" together', () => {
    expect(usersText(1600)).toBe(`1,600${nbsp}users`)
  })

  it('lists user counts in prose', () => {
    expect(userCountsText(sweepCounts)).toBe('100, 400 and 1,600')
    expect(namedUserCountsText([1600, 400], sweepCounts)).toBe(`400 and 1,600${nbsp}users`)
  })

  it('names where something holds, or every user count', () => {
    expect(atUserCountsText([1600], sweepCounts)).toBe(`at 1,600${nbsp}users`)
    expect(atUserCountsText([400, 1600], sweepCounts)).toBe(`at 400 and 1,600${nbsp}users`)
    expect(atUserCountsText(sweepCounts, sweepCounts)).toBe('at every user count')
  })

  it('walks through every user count', () => {
    expect(userPathText(sweepCounts)).toBe(`100${nbsp}→${nbsp}400${nbsp}→${nbsp}1,600${nbsp}users`)
  })

  it('spans the first to the last user count', () => {
    expect(userSpanText(sweepCounts)).toBe(`100${nbsp}→${nbsp}1,600${nbsp}users`)
    expect(userSpanText([400])).toBe(`400${nbsp}users`)
    expect(userSpanText([])).toBe('')
  })
})
