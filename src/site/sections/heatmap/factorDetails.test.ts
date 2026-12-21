import { expect, test } from 'vitest'
import { factorMeaning } from './factorDetails.ts'

test('describes each timed factor as the median of the counted runs', () => {
  expect(factorMeaning('eventTime')).toBe(
    'mean time per board event in the first 5\u00a0s, median of the counted runs, divided by the fastest library at the same scale',
  )
  expect(factorMeaning('filterSort')).toBe(
    'mean time per filter or sort change, median of the counted runs, divided by the fastest library at the same scale',
  )
  expect(factorMeaning('mountTime')).toBe(
    'time to mount the app (store, board and the hidden app), median of the counted runs, divided by the fastest library at the same scale',
  )
})

test('judges the block factors on their limits and vs best, whichever is milder', () => {
  expect(factorMeaning('load')).toBe(
    'mean main-thread load over the 3 seconds of the block, judged against fixed limits and vs best, whichever is milder',
  )
  expect(factorMeaning('uiLatency')).toBe(
    'slowest UI response within the 3 seconds of the block, judged against fixed limits that grow with the CPU slowdown and vs best, whichever is milder',
  )
})
