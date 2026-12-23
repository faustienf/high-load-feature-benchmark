import { describe, expect, it } from 'vitest'
import { columnAt, dotGridOf, dotRowsOf, groupLayoutOf, rowAt, valueOnAxis } from './dotLayout.ts'

const points = 4
const log = { min: 1, max: 100, ticks: [] }

describe('groupLayoutOf', () => {
  it.each([
    [240, 7],
    [460, 7],
    [460, 8],
    [700, 7],
    [460, 2],
    [460, 1],
    [240, 10],
  ])('fits %i px and %i libraries without touching groups', (width, groups) => {
    const { slot, dotsPerPoint, columns } = groupLayoutOf(width, groups, points)
    expect(slot - dotsPerPoint * points).toBeGreaterThanOrEqual(2)
    expect((groups - 1) * slot + dotsPerPoint * points).toBeLessThanOrEqual(columns)
    expect(dotGridOf(width, 264, columns).pitch).toBeLessThanOrEqual(7.7)
  })
})

describe('one library', () => {
  it.each([230, 288, 475, 600])('fills a plot of %i px', (width) => {
    const { dotsPerPoint, columns } = groupLayoutOf(width, 1, points)
    expect(dotsPerPoint * points).toBe(columns)
  })
})

describe('dotGridOf', () => {
  it('keeps the plot height whatever the width, with dots that stay round', () => {
    for (const width of [384, 407, 454, 476, 490]) {
      const grid = dotGridOf(width, 264, groupLayoutOf(width, 7, points).columns)
      expect(grid.height).toBe(264)
      expect(grid.rowPitch * grid.rows).toBeCloseTo(264)
      expect(grid.rowPitch / grid.pitch).toBeGreaterThan(0.98)
      expect(grid.rowPitch / grid.pitch).toBeLessThan(1.02)
    }
  })
})

describe('dotRowsOf', () => {
  it('rounds to whole rows and keeps one dot for the smallest value', () => {
    expect(dotRowsOf(10, 'log', log, 40)).toBe(20)
    expect(dotRowsOf(1.01, 'log', log, 40)).toBe(1)
    expect(dotRowsOf(1000, 'log', log, 40)).toBe(40)
  })

  it('has no row for zero', () => {
    expect(dotRowsOf(0, 'linear', { min: 0, max: 100, ticks: [] }, 40)).toBe(0)
  })
})

describe('rowAt', () => {
  it('finds the dot row under the pointer and stays inside the plot', () => {
    const grid = dotGridOf(100, 100, 10)
    expect(rowAt(0, grid)).toBe(10)
    expect(rowAt(9.9, grid)).toBe(10)
    expect(rowAt(10, grid)).toBe(9)
    expect(rowAt(99.9, grid)).toBe(1)
    expect(rowAt(-40, grid)).toBe(10)
    expect(rowAt(120, grid)).toBe(1)
  })
})

describe('valueOnAxis', () => {
  it.each(['log', 'linear'] as const)('gives a value the %s axis draws in the same row', (kind) => {
    const rows = 41
    for (let row = 1; row <= rows; row += 1) {
      expect(dotRowsOf(valueOnAxis(row / rows, kind, log), kind, log, rows)).toBe(row)
    }
  })
})

describe('columnAt', () => {
  it('finds the library and the point of the column under the pointer', () => {
    const layout = groupLayoutOf(460, 7, points)
    const pitch = 460 / layout.columns
    for (const group of [0, 3, 6]) {
      for (let point = 0; point < points; point += 1) {
        const offset = (group * layout.slot + (point + 0.5) * layout.dotsPerPoint) * pitch
        expect(columnAt(offset, 460, layout, points)).toEqual({ group, index: point })
      }
    }
  })

  it('splits the gap between two groups and gives the edges to the outer scales', () => {
    const layout = groupLayoutOf(460, 7, points)
    const pitch = 460 / layout.columns
    const gapStart = points * layout.dotsPerPoint
    const gapDots = layout.slot - gapStart
    expect(columnAt((gapStart + gapDots * 0.25) * pitch, 460, layout, points)).toEqual({
      group: 0,
      index: points - 1,
    })
    expect(columnAt((gapStart + gapDots * 0.75) * pitch, 460, layout, points)).toEqual({
      group: 1,
      index: 0,
    })
    expect(columnAt(0, 460, layout, points)).toEqual({ group: 0, index: 0 })
    expect(columnAt(459, 460, layout, points)).toEqual({ group: 6, index: points - 1 })
  })

  it('gives the empty field after the last group to its last scale', () => {
    const layout = { groups: 7, slot: 7, dotsPerPoint: 1, columns: 52 }
    expect(columnAt(51.5, 52, layout, points)).toEqual({ group: 6, index: points - 1 })
  })
})
