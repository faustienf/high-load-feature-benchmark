import { isDefaultFactorSet, scoringRules } from '../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../analysis/scoringRules.ts'
import { inShownOrder, shownFactors } from '../data/factorOrder.ts'
import type { UrlAccess } from './browserAccess.ts'
import { readParam, withParam } from './browserAccess.ts'
import { createExternalStore } from './externalStore.ts'

export const factorsParam = 'factors'

export type FactorSelection = readonly CurrentFactor[]

export type FactorSelectionState = {
  getSnapshot: () => FactorSelection
  subscribe: (listener: () => void) => () => void
  toggle: (factor: CurrentFactor) => void
  restoreDefault: () => void
}

const defaultSelection = inShownOrder(scoringRules.defaultFactors)

function pickedInShownOrder(picked: ReadonlySet<string>): FactorSelection {
  return shownFactors.filter((factor) => picked.has(factor))
}

export function isDefaultSelection(selection: FactorSelection) {
  return isDefaultFactorSet(scoringRules, selection)
}

export function readFactorsParam(search: string): FactorSelection {
  const param = readParam(search, factorsParam)
  if (param === null) return defaultSelection
  const linked = pickedInShownOrder(new Set(param.split(',').map((item) => item.trim())))
  return linked.length > 0 ? linked : defaultSelection
}

export function factorsParamValue(selection: FactorSelection) {
  return isDefaultSelection(selection) ? null : selection.join(',')
}

export function toggledSelection(selection: FactorSelection, factor: CurrentFactor) {
  const picked = new Set<string>(selection)
  if (!picked.delete(factor)) picked.add(factor)
  const toggled = pickedInShownOrder(picked)
  return toggled.length === 0 ? selection : toggled
}

export function isLastFactorOn(selection: FactorSelection, factor: CurrentFactor) {
  return selection.length === 1 && selection.includes(factor)
}

export function tidyFactorsLink(url: UrlAccess) {
  const search = url.readSearch()
  const linked = readParam(search, factorsParam)
  const tidy = factorsParamValue(readFactorsParam(search))
  if (linked !== null && linked !== tidy) {
    url.replaceSearch(withParam(search, factorsParam, tidy))
  }
}

export function createFactorSelection(url: UrlAccess): FactorSelectionState {
  const store = createExternalStore(readFactorsParam(url.readSearch()))

  function choose(next: FactorSelection) {
    if (next.join(',') === store.getSnapshot().join(',')) return
    url.replaceSearch(withParam(url.readSearch(), factorsParam, factorsParamValue(next)))
    store.set(next)
  }

  return {
    getSnapshot: store.getSnapshot,
    subscribe: store.subscribe,
    toggle: (factor) => choose(toggledSelection(store.getSnapshot(), factor)),
    restoreDefault: () => choose(defaultSelection),
  }
}
