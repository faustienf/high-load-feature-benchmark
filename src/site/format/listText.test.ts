import { describe, expect, it } from 'vitest'
import { listParts, listText } from './listText.ts'

describe('listText', () => {
  it('joins with commas and a last and, without a serial comma', () => {
    expect(listText([])).toBe('')
    expect(listText(['a'])).toBe('a')
    expect(listText(['a', 'b'])).toBe('a and b')
    expect(listText(['a', 'b', 'c'])).toBe('a, b and c')
  })

  it('keeps each item next to the separator that follows it', () => {
    expect(listParts([1, 2, 3]).map(({ separator }) => separator)).toEqual([', ', ' and ', ''])
  })
})
