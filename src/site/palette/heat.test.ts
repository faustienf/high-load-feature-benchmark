import { expect, test } from 'vitest'
import { severityText } from '../format/severityText.ts'
import { heatBarStyle, heatChipFor, heatStopOf } from './heat.ts'

const trackRowCount = 10

test('a bar lights a floor row plus its share of the rest, in the stop of its severity', () => {
  expect(heatBarStyle(2.25, trackRowCount)).toEqual({
    height: '1.46875rem',
    backgroundColor: 'var(--color-heat-mark-2)',
  })
  expect(heatBarStyle(0, trackRowCount)).toEqual({
    height: '0.21875rem',
    backgroundColor: 'var(--color-heat-mark-0)',
  })
  expect(heatBarStyle(4, trackRowCount)).toEqual({
    height: '2.46875rem',
    backgroundColor: 'var(--color-heat-mark-4)',
  })
})

test('a bar takes the stop of the number printed under it', () => {
  const severity = 2.4585
  expect(heatStopOf(severity)).toBe(2)
  expect(heatChipFor(severityText(severity)).backgroundColor).toBe('var(--color-heat-3)')
  expect(heatBarStyle(severity, trackRowCount).backgroundColor).toBe('var(--color-heat-mark-3)')
})

test('severities outside 0 to 4 are clamped', () => {
  expect(heatStopOf(-1)).toBe(0)
  expect(heatStopOf(7)).toBe(4)
  expect(heatBarStyle(-1, trackRowCount)).toEqual(heatBarStyle(0, trackRowCount))
  expect(heatBarStyle(9, trackRowCount)).toEqual(heatBarStyle(4, trackRowCount))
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
