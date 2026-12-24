import { expect, test } from 'vitest'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import {
  factorList,
  factorSelectionScope,
  listedFactors,
  selectionText,
  worstFactorText,
} from './factorText.ts'

test('names the default selection, every factor, by its size in any order', () => {
  expect(selectionText(scoringRules.defaultFactors)).toBe('all 6 factors')
  expect(selectionText([...scoringRules.defaultFactors].reverse())).toBe('all 6 factors')
})

test('lists any other selection', () => {
  expect(selectionText(['eventTime', 'lostEvents'])).toBe('event time and lost events')
  expect(selectionText(['uiLatency'])).toBe('UI latency')
})

test('lists the default factors by name in the shown order', () => {
  const shownList =
    'mount time, filter & sort, event time, UI latency, main-thread load and lost events'
  expect(factorList(scoringRules.defaultFactors)).toBe(shownList)
  expect(factorList([...scoringRules.defaultFactors].reverse())).toBe(shownList)
})

test('names every section the factor selection drives', () => {
  expect(factorSelectionScope).toBe(
    'One factor selection drives the Scores of At a glance, the Score heatmap and Factor profile.',
  )
})

test('shortens max() to the first and the last factor only when all of them are on', () => {
  const listed = (fit: 'every' | 'ends', factors = scoringRules.defaultFactors) =>
    listedFactors(factors, fit)
      .map(({ factor, separator }) => `${factor}${separator}`)
      .join('')
  expect(listed('every')).toBe('mountTime, filterSort, eventTime, uiLatency, load, lostEvents')
  expect(listed('ends')).toBe('mountTime\u00a0…\u00a0lostEvents')
  expect(listed('ends', ['lostEvents', 'uiLatency', 'eventTime'])).toBe(
    'eventTime, uiLatency, lostEvents',
  )
  expect(listed('ends', ['mountTime', 'filterSort', 'load', 'lostEvents'])).toBe(
    'mountTime, filterSort, load, lostEvents',
  )
  expect(listed('ends', ['mountTime', 'filterSort', 'eventTime', 'uiLatency', 'load'])).toBe(
    'mountTime, filterSort, eventTime, uiLatency, load',
  )
  expect(listed('ends', ['load'])).toBe('load')
})

test('says what a block takes for screen readers', () => {
  expect(worstFactorText(['eventTime', 'lostEvents'])).toBe(
    'a block takes the worst of event time and lost events',
  )
  expect(worstFactorText(['uiLatency'])).toBe('a block is its UI latency')
})
