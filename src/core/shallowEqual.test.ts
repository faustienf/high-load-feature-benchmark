import { describe, expect, it } from 'vitest'
import { shallowEqual, shallowEqualLists } from './shallowEqual.ts'

describe('shallowEqual', () => {
  const shared = { id: 1 }

  it('compares primitives with Object.is', () => {
    expect(shallowEqual(1, 1)).toBe(true)
    expect(shallowEqual(Number.NaN, Number.NaN)).toBe(true)
    expect(shallowEqual(0, -0)).toBe(false)
    expect(shallowEqual(null, null)).toBe(true)
    expect(shallowEqual(null, {})).toBe(false)
    expect(shallowEqual('1', 1)).toBe(false)
  })

  it('compares objects by their own values one level deep', () => {
    expect(shallowEqual({ a: 1, b: shared }, { b: shared, a: 1 })).toBe(true)
    expect(shallowEqual({ a: 1, b: { id: 1 } }, { a: 1, b: { id: 1 } })).toBe(false)
    expect(shallowEqual({ a: 1 }, { a: 1, b: undefined })).toBe(false)
  })

  it('needs the same own keys, so a missing key never equals one set to undefined', () => {
    expect(shallowEqual({ a: undefined }, { b: 1 })).toBe(false)
    expect(shallowEqual({ b: 1 }, { a: undefined })).toBe(false)
    expect(shallowEqual({ a: undefined }, { b: undefined })).toBe(false)
    expect(shallowEqual({ a: undefined }, { a: undefined })).toBe(true)
    expect(shallowEqual({ a: 1, b: undefined }, { a: 1, c: undefined })).toBe(false)
  })

  it('reads only own keys, never inherited ones', () => {
    const inherited: { a?: number } = Object.create({ a: 1 })
    expect(shallowEqual({ a: 1 }, inherited)).toBe(false)
    expect(shallowEqual(inherited, {})).toBe(true)
  })

  it('compares arrays item by item', () => {
    expect(shallowEqual([1, shared], [1, shared])).toBe(true)
    expect(shallowEqual([1, 2], [1, 2, 3])).toBe(false)
    expect(shallowEqual([shared], [{ id: 1 }])).toBe(false)
  })

  it('never matches an array with an object', () => {
    expect(shallowEqual([], {})).toBe(false)
    expect(shallowEqual({ 0: 'a' }, ['a'])).toBe(false)
  })
})

describe('shallowEqualLists', () => {
  it('needs the same length and shallow-equal items', () => {
    expect(shallowEqualLists([{ a: 1 }, 2], [{ a: 1 }, 2])).toBe(true)
    expect(shallowEqualLists([false], [true, []])).toBe(false)
  })
})
