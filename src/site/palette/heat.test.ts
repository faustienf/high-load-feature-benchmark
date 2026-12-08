import { expect, test } from 'vitest'
import { heatChipFor, heatFill, heatStopOf } from './heat.ts'

test('a severity blends the two stops around it', () => {
  expect(heatFill(2.25)).toBe('color-mix(in oklab, var(--color-heat-2), var(--color-heat-3) 25%)')
  expect(heatFill(0)).toBe('color-mix(in oklab, var(--color-heat-0), var(--color-heat-1) 0%)')
  expect(heatFill(4)).toBe('color-mix(in oklab, var(--color-heat-3), var(--color-heat-4) 100%)')
})

test('severities outside 0 to 4 are clamped', () => {
  expect(heatStopOf(-1)).toBe(0)
  expect(heatStopOf(7)).toBe(4)
  expect(heatFill(9)).toBe(heatFill(4))
})

test('a chip sits on the stop nearest to the number it prints, with its own text color', () => {
  expect(heatChipFor('1.6')).toEqual({
    backgroundColor: 'var(--color-heat-2)',
    color: 'var(--color-on-heat-2)',
  })
})

test('chips that print the same number get the same color', () => {
  expect(heatChipFor((2.4585).toFixed(1))).toEqual(heatChipFor((2.5383).toFixed(1)))
  expect(heatChipFor((1.4549).toFixed(1))).toEqual(heatChipFor((1.5057).toFixed(1)))
})
