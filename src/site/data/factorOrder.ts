import { scoringRules } from '../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../analysis/scoringRules.ts'

const shownRanks: Readonly<Record<CurrentFactor, number>> = {
  mountTime: 0,
  filterSort: 1,
  eventTime: 2,
  uiLatency: 3,
  load: 4,
  lostEvents: 5,
}

export function inShownOrder<Factor extends CurrentFactor>(factors: readonly Factor[]): Factor[] {
  return [...factors].sort((first, second) => shownRanks[first] - shownRanks[second])
}

export const shownFactors: readonly CurrentFactor[] = inShownOrder(scoringRules.factors)
