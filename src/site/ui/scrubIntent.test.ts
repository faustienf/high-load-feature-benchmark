import { expect, test } from 'vitest'
import { scrubIntentOf, scrubThresholdPx } from './scrubIntent.ts'

test('waits until the finger has moved past the threshold', () => {
  expect(scrubIntentOf(0, 0)).toBe('undecided')
  expect(scrubIntentOf(scrubThresholdPx - 1, 3)).toBe('undecided')
  expect(scrubIntentOf(-4, scrubThresholdPx)).toBe('undecided')
})

test('scrubs on a sideways move, in either direction', () => {
  expect(scrubIntentOf(scrubThresholdPx, 0)).toBe('scrub')
  expect(scrubIntentOf(-20, 6)).toBe('scrub')
})

test('gives the page back on a mostly vertical move', () => {
  expect(scrubIntentOf(2, scrubThresholdPx + 1)).toBe('scroll')
  expect(scrubIntentOf(12, -12)).toBe('scroll')
})
