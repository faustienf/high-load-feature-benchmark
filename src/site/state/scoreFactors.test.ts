import { expect, test } from 'vitest'
import { scoringRules } from '../../analysis/scoringRules.ts'
import {
  createFactorSelection,
  factorsParamValue,
  isDefaultSelection,
  isLastFactorOn,
  readFactorsParam,
  tidyFactorsLink,
  toggledSelection,
} from './scoreFactors.ts'
import { fakeUrl } from './testing.ts'

test('counts the default factors when the link names none', () => {
  expect(readFactorsParam('')).toEqual(scoringRules.defaultFactors)
  expect(readFactorsParam('?tech=jotai')).toEqual(scoringRules.defaultFactors)
  expect(isDefaultSelection(readFactorsParam(''))).toBe(true)
})

test('reads the linked factors in rule order and ignores unknown ids', () => {
  expect(readFactorsParam('?factors=lostEvents,eventTime')).toEqual(['eventTime', 'lostEvents'])
  expect(readFactorsParam('?factors=load,speed,%20uiLatency')).toEqual(['load', 'uiLatency'])
})

test('ignores recomputes in old links, which is no longer a factor', () => {
  expect(
    readFactorsParam(
      '?factors=eventTime,load,uiLatency,mountTime,filterSort,recomputes,lostEvents',
    ),
  ).toEqual(scoringRules.defaultFactors)
  expect(readFactorsParam('?factors=eventTime,recomputes')).toEqual(['eventTime'])
  expect(readFactorsParam('?factors=recomputes')).toEqual(scoringRules.defaultFactors)
})

test('never reads an empty selection from the link', () => {
  expect(readFactorsParam('?factors=')).toEqual(scoringRules.defaultFactors)
  expect(readFactorsParam('?factors=speed,size')).toEqual(scoringRules.defaultFactors)
})

test('writes the parameter only for a selection other than the default', () => {
  expect(factorsParamValue(scoringRules.defaultFactors)).toBeNull()
  expect(factorsParamValue([...scoringRules.defaultFactors].reverse())).toBeNull()
  expect(factorsParamValue(['eventTime', 'load'])).toBe('eventTime,load')
})

test('keeps the last factor on', () => {
  expect(toggledSelection(['load'], 'load')).toEqual(['load'])
  expect(toggledSelection(['load'], 'eventTime')).toEqual(['eventTime', 'load'])
  expect(toggledSelection(['eventTime', 'load'], 'eventTime')).toEqual(['load'])
  expect(isLastFactorOn(['load'], 'load')).toBe(true)
  expect(isLastFactorOn(['eventTime', 'load'], 'load')).toBe(false)
  expect(isLastFactorOn(['eventTime'], 'load')).toBe(false)
})

test('toggles a factor, keeps the link in step and restores the default', () => {
  const url = fakeUrl('?tech=jotai&cpu=4')
  const state = createFactorSelection(url)
  state.toggle('mountTime')
  expect(state.getSnapshot()).toEqual([
    'eventTime',
    'load',
    'uiLatency',
    'filterSort',
    'lostEvents',
  ])
  expect(url.search).toBe(
    '?tech=jotai&cpu=4&factors=eventTime,load,uiLatency,filterSort,lostEvents',
  )
  state.toggle('mountTime')
  expect(state.getSnapshot()).toEqual(scoringRules.defaultFactors)
  expect(url.search).toBe('?tech=jotai&cpu=4')
  state.toggle('load')
  state.restoreDefault()
  expect(isDefaultSelection(state.getSnapshot())).toBe(true)
  expect(url.search).toBe('?tech=jotai&cpu=4')
})

test('starts from the link and leaves it alone when nothing changes', () => {
  const url = fakeUrl('?factors=load')
  const state = createFactorSelection(url)
  expect(state.getSnapshot()).toEqual(['load'])
  state.toggle('load')
  expect(state.getSnapshot()).toEqual(['load'])
  expect(url.writes).toBe(0)
})

test('creating the selection never writes the address', () => {
  const retired = fakeUrl('?tech=jotai&factors=recomputes')
  expect(createFactorSelection(retired).getSnapshot()).toEqual(scoringRules.defaultFactors)
  expect(retired.writes).toBe(0)
})

test('tidies a linked selection to known factors in rule order', () => {
  const retired = fakeUrl('?tech=jotai&factors=recomputes')
  tidyFactorsLink(retired)
  expect(retired.search).toBe('?tech=jotai')
  const mixed = fakeUrl('?factors=load,recomputes,eventTime')
  tidyFactorsLink(mixed)
  expect(mixed.search).toBe('?factors=eventTime,load')
  const reordered = fakeUrl('?factors=load,eventTime')
  tidyFactorsLink(reordered)
  expect(reordered.search).toBe('?factors=eventTime,load')
})

test('leaves a tidy link and a link without factors alone', () => {
  const tidy = fakeUrl('?factors=eventTime,load&cpu=4')
  tidyFactorsLink(tidy)
  expect(tidy.writes).toBe(0)
  const plain = fakeUrl('?tech=jotai')
  tidyFactorsLink(plain)
  expect(plain.writes).toBe(0)
})
