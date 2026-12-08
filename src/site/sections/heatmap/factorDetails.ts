import { blockSeconds } from '../../../analysis/scoreboard.ts'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import type { CurrentFactor, CurrentFactorRule } from '../../../analysis/scoringRules.ts'
import type { MethodTarget } from '../MethodLink.tsx'

export const factorChipLabels: Readonly<Record<CurrentFactor, string>> = {
  eventTime: 'Event',
  load: 'Load',
  uiLatency: 'Latency',
  mountTime: 'Mount',
  filterSort: 'Filter & sort',
  lostEvents: 'Lost events',
}

export const factorMethods: Readonly<Record<CurrentFactor, MethodTarget>> = {
  eventTime: 'event-time',
  load: 'main-thread-load',
  uiLatency: 'ui-latency',
  mountTime: 'mount-time',
  filterSort: 'event-time',
  lostEvents: 'delivered-share',
}

const valueMeanings: Readonly<Record<CurrentFactor, string>> = {
  eventTime: 'median time per board event',
  load: `mean main-thread load over the ${blockSeconds} seconds of the block`,
  uiLatency: `slowest UI response within the ${blockSeconds} seconds of the block`,
  mountTime: 'median time to mount the board',
  filterSort: 'median time per filter or sort change',
  lostEvents:
    'share of scheduled events not delivered by the deadline, median of the counted runs, the same in every block of the scale',
}

function limitText(limitsGrowWithCpu: boolean) {
  return limitsGrowWithCpu ? 'fixed limits that grow with the CPU slowdown' : 'fixed limits'
}

function comparisonText(rule: CurrentFactorRule) {
  switch (rule.comparison) {
    case 'fastest':
      return 'divided by the fastest library at the same scale'
    case 'limit':
      return `judged on ${limitText(rule.limitsGrowWithCpu)}`
    case 'lowerOfLimitAndBest':
      return `judged on ${limitText(rule.limitsGrowWithCpu)} and divided by the lowest value in the same block, whichever is milder`
  }
}

export function factorMeaning(factor: CurrentFactor) {
  return `${valueMeanings[factor]}, ${comparisonText(scoringRules.factorRules[factor])}`
}
