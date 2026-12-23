import { describe, expect, it } from 'vitest'
import type { StripAxis } from './stripAxis.ts'
import { doublingAxisOf, linearAxisOf, stripAxisText } from './stripAxis.ts'

function guidesOf(axis: StripAxis) {
  return axis.guides.map(({ share, lines }) => [Number(share.toFixed(4)), lines.join(' ')])
}

describe('an axis that doubles', () => {
  it('starts and ends on the powers of two around the values', () => {
    const axis = doublingAxisOf([0.42, 11.4], 'ms')
    expect(stripAxisText(axis)).toBe('0.25 ┊ 0.5 ┊ 1 ┊ 2 ┊ 4 ┊ 8 ┊ 16 ms')
    expect(guidesOf(axis)).toEqual([
      [0.1667, '0.5'],
      [0.3333, '1'],
      [0.5, '2'],
      [0.6667, '4'],
      [0.8333, '8 ms'],
    ])
    expect([axis.shareOf(0.25), axis.shareOf(2), axis.shareOf(16)]).toEqual([0, 0.5, 1])
  })

  it('takes bigger steps over a wide range and keeps every value inside', () => {
    const axis = doublingAxisOf([0.1, 5000], 'ms')
    expect(axis.factorText).toBe('×8')
    expect(axis.guides.length).toBeLessThanOrEqual(7)
    expect(axis.shareOf(0.1)).toBeGreaterThanOrEqual(0)
    expect(axis.shareOf(5000)).toBeLessThan(1)
  })

  it('keeps a guide with the unit when the values fit in one doubling', () => {
    const axis = doublingAxisOf([0.54, 0.89], 'ms')
    expect(stripAxisText(axis)).toBe('0.5 ┊ 1 ┊ 2 ms')
    expect(guidesOf(axis)).toEqual([[0.5, '1 ms']])
  })

  it('has room for one value, a zero and none', () => {
    const one = doublingAxisOf([4], 'ms')
    expect(stripAxisText(one)).toBe('4 ┊ 8 ┊ 16 ms')
    expect(one.shareOf(4)).toBe(0)
    expect(one.shareOf(0)).toBe(0)
    expect(stripAxisText(doublingAxisOf([], 'ms'))).toBe('1 ┊ 2 ┊ 4 ms')
  })
})

describe('a linear axis', () => {
  it('ends on a round step at or over the largest value', () => {
    const axis = linearAxisOf([9.8, 77.2], 'MB')
    expect(stripAxisText(axis)).toBe('0 ┊ 20 ┊ 40 ┊ 60 ┊ 80 MB')
    expect(guidesOf(axis)).toEqual([
      [0.25, '20'],
      [0.5, '40'],
      [0.75, '60 MB'],
    ])
    expect(axis.shareOf(40)).toBe(0.5)
  })

  it('prints half steps as they are', () => {
    expect(stripAxisText(linearAxisOf([2.3], 'MB'))).toBe('0 ┊ 0.5 ┊ 1 ┊ 1.5 ┊ 2 ┊ 2.5 MB')
    expect(stripAxisText(linearAxisOf([1.2], 'MB'))).toBe('0 ┊ 0.5 ┊ 1 ┊ 1.5 MB')
    expect(stripAxisText(linearAxisOf([4100], 'MB'))).toContain('1,000 ┊ 2,000')
  })

  it.each([0.7, 1.2, 2.3, 3, 9.9, 10, 48, 100, 101, 1234])(
    'keeps %d inside with few lines',
    (top) => {
      const axis = linearAxisOf([top], 'MB')
      expect(axis.shareOf(top)).toBeGreaterThan(0.5)
      expect(axis.shareOf(top)).toBeLessThanOrEqual(1)
      expect(axis.guides.length).toBeLessThanOrEqual(4)
    },
  )

  it('has an axis without values', () => {
    expect(stripAxisText(linearAxisOf([], 'MB'))).toBe('0 ┊ 1 MB')
  })
})
