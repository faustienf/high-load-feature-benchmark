import { describe, expect, it } from 'vitest'
import type { StripCell, StripReading } from './dotStrip.ts'
import {
  sampleStripBlocksOf,
  sampleStripPathOf,
  stripBlocksOf,
  stripLabelsOf,
  stripPathOf,
} from './dotStrip.ts'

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

  it('stacks one block per reading from 0, the next where the last one ends', () => {
    expect(stripBlocksOf([cell(1, 20), cell(2, 30), cell(3, 50)])).toEqual([
      { point: 1, startShare: 0, endShare: 0.2 },
      { point: 2, startShare: 0.2, endShare: 0.3 },
      { point: 3, startShare: 0.3, endShare: 0.5 },
    ])
    expect(stripBlocksOf([cell(1, 20), cell(2, null), cell(3, 50)])).toEqual([
      { point: 1, startShare: 0, endShare: 0.2 },
      { point: 3, startShare: 0.2, endShare: 0.5 },
    ])
  })

  it('has no blocks for a value that falls, because a block cannot shrink', () => {
    expect(stripBlocksOf([cell(1, 40), cell(2, 38), cell(3, 50)])).toBeNull()
  })

  it('samples a path for a key with one mark per point', () => {
    const { marks } = sampleStripPathOf([100, 400, 1600])
    expect(marks.map(({ share }) => Number(share.toFixed(3)))).toEqual([0, 0.225, 0.9])
    expect(marks.map(({ isLast }) => isLast)).toEqual([false, false, true])
  })

  it('samples equal blocks for a key, with one empty column between them', () => {
    const { dotCount, blocks } = sampleStripBlocksOf([1, 2, 3, 4])
    expect(dotCount).toBe(15)
    const columnOf = (share: number) => Math.floor(share * dotCount)
    const spans = blocks.map(({ startShare, endShare }, index) => [
      index === 0 ? 0 : columnOf(startShare) + 2,
      columnOf(endShare),
    ])
    expect(spans).toEqual([
      [0, 2],
      [4, 6],
      [8, 10],
      [12, 14],
    ])
    expect(sampleStripBlocksOf([2]).dotCount).toBe(3)
  })
})
