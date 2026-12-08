import { describe, expect, it } from 'vitest'
import type { HeatmapShape } from './heatmapSelection.ts'
import { revealOffset } from './heatmapRequest.ts'
import { resolveAddress, stepAddress } from './heatmapSelection.ts'

const shape: HeatmapShape = {
  technologies: ['reatom', 'jotai', 'zustand'],
  scales: [1, 2, 3, 4],
  blockCount: 10,
}

const noRequest = { technology: null, scale: null, blockIndex: null }

describe('resolving the selected block', () => {
  it('starts on the last block of the first library at the fallback scale', () => {
    expect(resolveAddress(noRequest, shape, 4)).toEqual({
      technology: 'reatom',
      scale: 4,
      blockIndex: 9,
    })
  })

  it('keeps a request that fits and clamps the block', () => {
    expect(resolveAddress({ technology: 'zustand', scale: 2, blockIndex: 42 }, shape, 4)).toEqual({
      technology: 'zustand',
      scale: 2,
      blockIndex: 9,
    })
  })

  it('falls back when the library is hidden or the scale has no rows', () => {
    expect(resolveAddress({ technology: 'redux', scale: 7, blockIndex: 3 }, shape, 4)).toEqual({
      technology: 'reatom',
      scale: 4,
      blockIndex: 3,
    })
  })

  it('has nothing to select without rows', () => {
    expect(resolveAddress(noRequest, { ...shape, technologies: [] }, 4)).toBeNull()
  })
})

describe('moving with the keys', () => {
  const start = { technology: 'jotai', scale: 2, blockIndex: 9 }

  it('crosses into the next scale when every scale is on screen', () => {
    expect(stepAddress(start, 'ArrowRight', shape)).toEqual({ ...start, scale: 3, blockIndex: 0 })
    expect(stepAddress({ ...start, blockIndex: 0 }, 'ArrowLeft', shape)).toEqual({
      ...start,
      scale: 1,
      blockIndex: 9,
    })
  })

  it('stays inside the one strip a phone shows', () => {
    const phone = { ...shape, scales: [2] }
    expect(stepAddress(start, 'ArrowRight', phone)).toEqual(start)
    expect(stepAddress(start, 'Home', phone)).toEqual({ ...start, blockIndex: 0 })
  })

  it('moves between libraries and stops at the edges', () => {
    expect(stepAddress(start, 'ArrowUp', shape)).toEqual({ ...start, technology: 'reatom' })
    expect(stepAddress({ ...start, technology: 'zustand' }, 'ArrowDown', shape)).toEqual({
      ...start,
      technology: 'zustand',
    })
  })

  it('jumps to the ends of the row', () => {
    expect(stepAddress(start, 'Home', shape)).toEqual({ ...start, scale: 1, blockIndex: 0 })
    expect(stepAddress(start, 'End', shape)).toEqual({ ...start, scale: 4, blockIndex: 9 })
  })
})

describe('revealing the selection', () => {
  const insetTop = 72
  const viewportHeight = 740

  it('centres the selected row and the readout when both fit', () => {
    const offset = revealOffset(900, 1200, insetTop, viewportHeight)
    expect(900 - offset - insetTop).toBeCloseTo(viewportHeight - (1200 - offset))
  })

  it('puts the selected row under the sticky bar when the readout is too far below', () => {
    expect(revealOffset(900, 1700, insetTop, viewportHeight)).toBe(900 - insetTop - 12)
  })
})
