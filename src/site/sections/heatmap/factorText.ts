import { scoringRules } from '../../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { inShownOrder } from '../../data/factorOrder.ts'
import { listText } from '../../format/listText.ts'
import { resultsSections } from '../../results/resultsSections.ts'

export const factorLabels: Readonly<Record<CurrentFactor, string>> = {
  eventTime: 'Event time',
  load: 'Main-thread load',
  uiLatency: 'UI latency',
  mountTime: 'Mount time',
  filterSort: 'Filter & sort',
  lostEvents: 'Lost events',
}

export function lowerCaseFactor(factor: CurrentFactor) {
  const label = factorLabels[factor]
  return factor === 'uiLatency' ? label : label.toLowerCase()
}

export function factorList(factors: readonly CurrentFactor[]) {
  return listText(inShownOrder(factors).map(lowerCaseFactor))
}

export const factorTotal = scoringRules.factors.length

export function factorCountText(count: number) {
  return count === factorTotal ? `all ${factorTotal} factors` : `${count} of ${factorTotal} factors`
}

export function selectionText(factors: readonly CurrentFactor[]) {
  return factors.length === factorTotal ? factorCountText(factorTotal) : factorList(factors)
}

const { glance, heatmap, factorProfile } = resultsSections

export const factorSelectionScope = `One factor selection drives the Scores of ${glance.title}, the ${heatmap.title} and ${factorProfile.title}.`

export type FactorListFit = 'every' | 'ends'

const everyFactorFitsUpTo = 3

export type ListedFactor = {
  factor: CurrentFactor
  separator: string
}

export function listedFactors(
  factors: readonly CurrentFactor[],
  fit: FactorListFit,
): ListedFactor[] {
  const ordered = inShownOrder(factors)
  const first = ordered[0]
  const last = ordered.at(-1)
  const fitsEvery = fit === 'every' || ordered.length <= everyFactorFitsUpTo
  if (!fitsEvery && first !== undefined && last !== undefined) {
    return [
      { factor: first, separator: '\u00a0…\u00a0' },
      { factor: last, separator: '' },
    ]
  }
  return ordered.map((factor, index) => ({
    factor,
    separator: index < ordered.length - 1 ? ', ' : '',
  }))
}

export function worstFactorText(factors: readonly CurrentFactor[]) {
  const names = factorList(factors)
  return factors.length === 1 ? `a block is its ${names}` : `a block takes the worst of ${names}`
}
