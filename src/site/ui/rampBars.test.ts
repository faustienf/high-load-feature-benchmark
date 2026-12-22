import { expect, it } from 'vitest'
import { rampBars } from './rampBars.ts'

function eighthsOf(bars: string | null) {
  const emptyBar = '▁'.codePointAt(0) ?? 0
  return [...(bars ?? '')].map((bar) => (bar.codePointAt(0) ?? 0) - emptyBar + 1)
}

it('draws a rising ramp as a straight line of equal steps up to a full block', () => {
  expect(eighthsOf(rampBars(50, 500))).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
})

it('draws a falling ramp as the same line down', () => {
  expect(eighthsOf(rampBars(50, 20))).toEqual([8, 7, 6, 5, 4, 3, 2, 1])
})

it('draws no ramp for a steady rate', () => {
  expect(rampBars(50, 50)).toBeNull()
})
