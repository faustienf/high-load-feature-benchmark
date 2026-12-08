import { describe, expect, it } from 'vitest'
import type { GridPosition } from './rovingGrid.ts'
import { firstFocusable, isGridKey, stepInGrid } from './rovingGrid.ts'

const size = { rows: 3, columns: 4 }

const holes = new Set(['0-0', '1-2', '2-1'])

function isFocusable({ row, column }: GridPosition) {
  return !holes.has(`${row}-${column}`)
}

describe('stepInGrid', () => {
  it('moves along a row and skips cells that cannot take focus', () => {
    expect(stepInGrid({ row: 1, column: 1 }, 'ArrowRight', size, isFocusable)).toEqual({
      row: 1,
      column: 3,
    })
    expect(stepInGrid({ row: 0, column: 1 }, 'ArrowLeft', size, isFocusable)).toEqual({
      row: 0,
      column: 1,
    })
  })

  it('moves across rows in the same column and stops at the edges', () => {
    expect(stepInGrid({ row: 0, column: 1 }, 'ArrowDown', size, isFocusable)).toEqual({
      row: 1,
      column: 1,
    })
    expect(stepInGrid({ row: 1, column: 1 }, 'ArrowDown', size, isFocusable)).toEqual({
      row: 1,
      column: 1,
    })
    expect(stepInGrid({ row: 2, column: 2 }, 'ArrowUp', size, isFocusable)).toEqual({
      row: 0,
      column: 2,
    })
  })

  it('jumps to the first and last cell of the row', () => {
    expect(stepInGrid({ row: 0, column: 2 }, 'Home', size, isFocusable)).toEqual({
      row: 0,
      column: 1,
    })
    expect(stepInGrid({ row: 1, column: 0 }, 'End', size, isFocusable)).toEqual({
      row: 1,
      column: 3,
    })
  })
})

describe('grid helpers', () => {
  it('finds the first cell that takes focus, row by row', () => {
    expect(firstFocusable(size, isFocusable)).toEqual({ row: 0, column: 1 })
    expect(firstFocusable(size, () => false)).toBeNull()
  })

  it('knows the keys it handles', () => {
    expect(['ArrowUp', 'End', 'Enter', 'Tab'].map(isGridKey)).toEqual([true, true, false, false])
  })
})
