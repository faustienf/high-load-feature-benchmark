import { describe, expect, it } from 'vitest'
import { radarFieldPath, radarFrameOf } from './radarGeometry.ts'

const axes = 6

function fieldDots() {
  return [...radarFieldPath(axes).matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({
    x: Number(x),
    y: Number(y),
  }))
}

describe('radar dot field', () => {
  it('stays inside the hexagon and is symmetric around its center', () => {
    const { minX, minY, width, height } = radarFrameOf(axes)
    const dots = fieldDots()
    const keys = new Set(dots.map(({ x, y }) => `${x} ${y}`))
    expect(dots.length).toBeGreaterThan(500)
    for (const { x, y } of dots) {
      expect(x).toBeGreaterThan(minX)
      expect(x).toBeLessThan(minX + width)
      expect(y).toBeGreaterThan(minY)
      expect(y).toBeLessThan(minY + height)
      expect(keys.has(`${x === 0 ? 0 : -x} ${y}`)).toBe(true)
    }
    expect(keys.has('0 0')).toBe(true)
    expect(keys.has('80 80')).toBe(false)
  })
})
