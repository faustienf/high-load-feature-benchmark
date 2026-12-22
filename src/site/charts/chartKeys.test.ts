import { describe, expect, it } from 'vitest'
import { indexAfterKey } from './chartKeys.ts'

describe('indexAfterKey', () => {
  it('moves one point with the arrow keys and stops at the ends', () => {
    expect(indexAfterKey('ArrowLeft', 2, 4)).toBe(1)
    expect(indexAfterKey('ArrowRight', 3, 4)).toBe(3)
    expect(indexAfterKey('ArrowLeft', 0, 4)).toBe(0)
    expect(indexAfterKey('Home', 2, 4)).toBe(0)
    expect(indexAfterKey('End', 0, 4)).toBe(3)
  })

  it('ignores other keys and empty charts', () => {
    expect(indexAfterKey('Enter', 1, 4)).toBeNull()
    expect(indexAfterKey('ArrowRight', 0, 0)).toBeNull()
  })
})
