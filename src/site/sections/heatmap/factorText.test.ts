import { expect, test } from 'vitest'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import { factorList, selectionText } from './factorText.ts'

test('names the default selection, every factor, by its size in any order', () => {
  expect(selectionText(scoringRules.defaultFactors)).toBe('all 6 factors')
  expect(selectionText([...scoringRules.defaultFactors].reverse())).toBe('all 6 factors')
})

test('lists any other selection', () => {
  expect(selectionText(['eventTime', 'lostEvents'])).toBe('event time and lost events')
  expect(selectionText(['uiLatency'])).toBe('UI latency')
})

test('lists the default factors by name', () => {
  expect(factorList(scoringRules.defaultFactors)).toBe(
    'event time, main-thread load, UI latency, mount time, filter & sort and lost events',
  )
})
