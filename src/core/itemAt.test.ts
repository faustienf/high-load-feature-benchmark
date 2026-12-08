import { describe, expect, it } from 'vitest'
import { itemAt } from './itemAt.ts'

describe('itemAt', () => {
  it('returns the item or throws for a missing index', () => {
    expect(itemAt([4, 5], 1)).toBe(5)
    expect(() => itemAt([4, 5], 2)).toThrow(RangeError)
    expect(() => itemAt([4, 5], -1)).toThrow(RangeError)
  })
})
