import { describe, expect, it } from 'vitest'
import type { StripCell, StripReading } from './dotStrip.ts'
import { sampleStripPathOf, stripLabelsOf, stripPathOf } from './dotStrip.ts'

function cell(point: number, percent: number | null, more: Partial<StripReading> = {}): StripCell {
  return {
    point,
    reading:
      percent === null
        ? null
        : { share: percent / 100, number: String(percent), unit: '%', ...more },
  }
}

function textsOf(cells: readonly StripCell[]) {
  return stripLabelsOf(cells).map(({ text }) => text)
}

describe('a dot strip', () => {
  it('runs from the lowest reading to the highest and marks the last point', () => {
    const cells = [cell(1, 20), cell(2, 10), cell(3, 50, { isLost: true })]
    expect(stripPathOf(cells)).toEqual({
      marks: [
        { point: 1, share: 0.2, isLast: false, isLost: false },
        { point: 2, share: 0.1, isLast: false, isLost: false },
        { point: 3, share: 0.5, isLast: true, isLost: true },
      ],
      lowestShare: 0.1,
      highestShare: 0.5,
    })
  })

  it('has no last mark when the last point has no reading, and no path without any', () => {
    const path = stripPathOf([cell(1, 10), cell(2, 20), cell(3, null)])
    expect(path?.marks.map(({ point, isLast }) => [point, isLast])).toEqual([
      [1, false],
      [2, false],
    ])
    expect(stripPathOf([cell(1, null), cell(2, null)])).toBeNull()
  })

  it('prints the unit once, on the label at the right', () => {
    expect(textsOf([cell(1, 10), cell(2, 10), cell(3, 50)])).toEqual(['10', '10', '50%'])
  })

  it('prints every unit when they differ', () => {
    const cells = [cell(1, 10, { unit: 'ms' }), cell(2, 90, { number: '1.2', unit: 's' })]
    expect(textsOf(cells)).toEqual(['10 ms', '1.2 s'])
  })

  it('names the points when a reading falls or is missing, in the order of the strip', () => {
    expect(textsOf([cell(100, 20), cell(400, 10), cell(1600, 50)])).toEqual([
      '400: 10',
      '100: 20',
      '1,600: 50%',
    ])
    expect(textsOf([cell(1, null), cell(2, 10), cell(3, 50)])).toEqual(['2: 10', '3: 50%'])
    expect(textsOf([cell(1, 10), cell(2, null), cell(3, 50)])).toEqual(['1: 10', '3: 50%'])
  })

  it('samples a path for a key with one mark per point', () => {
    const sharesOf = (points: readonly number[], growth: 'even' | 'faster') =>
      sampleStripPathOf(points, growth).marks.map(({ share }) => Number(share.toFixed(3)))
    expect(sharesOf([1, 2, 3, 4], 'even')).toEqual([0, 0.3, 0.6, 0.9])
    expect(sharesOf([100, 400, 1600], 'faster')).toEqual([0, 0.225, 0.9])
    expect(sharesOf([2], 'even')).toEqual([0.9])
    expect(sampleStripPathOf([1, 2], 'even').marks.map(({ isLast }) => isLast)).toEqual([
      false,
      true,
    ])
  })
})
