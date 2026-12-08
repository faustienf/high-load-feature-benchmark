import { describe, expect, it } from 'vitest'
import { relativeToFirst } from './relativeToFirst.ts'

describe('relativeToFirst', () => {
  it('divides every value by the first one', () => {
    expect(relativeToFirst([2, 3, 5])).toEqual([1, 1.5, 2.5])
  })

  it('takes the first positive value as the base and keeps the gaps', () => {
    expect(relativeToFirst([null, 0, 4, null, 6])).toEqual([null, 0, 1, null, 1.5])
  })

  it('has nothing to compare against when no value is positive', () => {
    expect(relativeToFirst([null, 0, -1])).toEqual([null, null, null])
  })
})
