import { headroomLoadLimits } from './headroom.ts'
import type { FactorScale, ScoreFactor } from './severity.ts'
import { linearScale, logarithmicScale, multipliedScale } from './severity.ts'

export type LimitRule = {
  scale: FactorScale
  limitsGrowWithCpu: boolean
}

export type FactorRule =
  | { comparison: 'fastest'; scale: FactorScale }
  | { comparison: 'reference'; scale: FactorScale }
  | ({ comparison: 'limit' } & LimitRule)
  | ({ comparison: 'lowerOfLimitAndBest'; versusBest: FactorScale } & LimitRule)

export type Comparison = FactorRule['comparison']

export type CurrentFactorRule = Exclude<FactorRule, { comparison: 'reference' }>

export type CurrentComparison = CurrentFactorRule['comparison']

export type ScoringRules<
  Factor extends ScoreFactor = ScoreFactor,
  Rule extends FactorRule = FactorRule,
> = {
  factors: readonly Factor[]
  defaultFactors: readonly Factor[]
  factorRules: Readonly<Record<Factor, Rule>>
}

export type OriginalFactor = Exclude<ScoreFactor, 'lostEvents'>

export type CurrentFactor = Exclude<ScoreFactor, 'recomputes'>

const idleLoadPercent = 20

export const loadLimits = linearScale([
  idleLoadPercent,
  headroomLoadLimits.large,
  headroomLoadLimits.medium,
  headroomLoadLimits.small,
  headroomLoadLimits.minimal,
])

export const uiLatencyLimits = logarithmicScale([16, 33, 100, 500, 2000])

const originalRecomputeRatios = logarithmicScale([1.02, 1.25, 1.8, 2.5, 3.5])

const originalRatios = logarithmicScale([1.1, 1.35, 1.8, 2.5, 3.5])

export const ratioScale = logarithmicScale([1.2, 1.6, 2.5, 4, 8])

export const lostEventLimits = linearScale([2, 10, 25, 50, 75])

function versusFastest(scale: FactorScale): CurrentFactorRule {
  return { comparison: 'fastest', scale }
}

function fixedLimit(scale: FactorScale): CurrentFactorRule {
  return { comparison: 'limit', scale, limitsGrowWithCpu: false }
}

export const originalRules: ScoringRules<OriginalFactor> = {
  factors: ['eventTime', 'load', 'uiLatency', 'mountTime', 'filterSort', 'recomputes'],
  defaultFactors: ['eventTime', 'load', 'uiLatency'],
  factorRules: {
    eventTime: versusFastest(originalRatios),
    load: fixedLimit(loadLimits),
    uiLatency: fixedLimit(uiLatencyLimits),
    mountTime: versusFastest(originalRatios),
    filterSort: versusFastest(originalRatios),
    recomputes: { comparison: 'reference', scale: originalRecomputeRatios },
  },
}

const currentFactors: readonly CurrentFactor[] = [
  'eventTime',
  'load',
  'uiLatency',
  'mountTime',
  'filterSort',
  'lostEvents',
]

export const scoringRules: ScoringRules<CurrentFactor, CurrentFactorRule> = {
  factors: currentFactors,
  defaultFactors: currentFactors,
  factorRules: {
    eventTime: versusFastest(ratioScale),
    load: {
      comparison: 'lowerOfLimitAndBest',
      scale: loadLimits,
      limitsGrowWithCpu: false,
      versusBest: ratioScale,
    },
    uiLatency: {
      comparison: 'lowerOfLimitAndBest',
      scale: uiLatencyLimits,
      limitsGrowWithCpu: true,
      versusBest: ratioScale,
    },
    mountTime: versusFastest(ratioScale),
    filterSort: versusFastest(ratioScale),
    lostEvents: fixedLimit(lostEventLimits),
  },
}

export function knowsFactor<Factor extends ScoreFactor>(
  rules: ScoringRules<Factor>,
  factor: ScoreFactor,
): factor is Factor {
  return rules.factors.some((known) => known === factor)
}

export function ruleOf<Factor extends ScoreFactor>(
  rules: ScoringRules<Factor>,
  factor: ScoreFactor,
): FactorRule | null {
  return knowsFactor(rules, factor) ? rules.factorRules[factor] : null
}

export function limitScaleAt(rule: LimitRule, cpuSlowdown: number): FactorScale {
  return rule.limitsGrowWithCpu ? multipliedScale(rule.scale, cpuSlowdown) : rule.scale
}

export function isDefaultFactorSet<Factor extends ScoreFactor>(
  rules: ScoringRules<Factor>,
  factors: readonly ScoreFactor[],
) {
  return (
    factors.length === rules.defaultFactors.length &&
    rules.defaultFactors.every((factor) => factors.includes(factor))
  )
}
