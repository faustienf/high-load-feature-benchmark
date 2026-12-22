import type { ValueUnit } from '../../../analysis/formatValue.ts'
import type { Judgement } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor, CurrentFactorRule } from '../../../analysis/scoringRules.ts'
import { limitScaleAt, scoringRules } from '../../../analysis/scoringRules.ts'
import type { FactorScale } from '../../../analysis/severity.ts'
import { maxSeverity } from '../../../analysis/severity.ts'
import { amountFormatter } from './factorAmounts.ts'

export const factorValueUnits: Readonly<Record<CurrentFactor, ValueUnit>> = {
  eventTime: 'ms',
  load: '%',
  uiLatency: 'ms',
  mountTime: 'ms',
  filterSort: 'ms',
  lostEvents: '%',
}

export type ScaleRole = 'ratio' | 'limit' | 'versusBest'

export type ScaleUse = {
  role: ScaleRole
  scale: FactorScale
  unit: ValueUnit
}

export function scaleUsesOf(factor: CurrentFactor, rule: CurrentFactorRule, cpuSlowdown: number) {
  const limit = (scale: FactorScale): ScaleUse => ({
    role: 'limit',
    scale,
    unit: factorValueUnits[factor],
  })
  switch (rule.comparison) {
    case 'fastest':
      return [{ role: 'ratio', scale: rule.scale, unit: '×' }] satisfies ScaleUse[]
    case 'limit':
      return [limit(limitScaleAt(rule, cpuSlowdown))]
    case 'lowerOfLimitAndBest':
      return [
        limit(limitScaleAt(rule, cpuSlowdown)),
        { role: 'versusBest', scale: rule.versusBest, unit: '×' },
      ] satisfies ScaleUse[]
  }
}

export function factorScaleUses(factor: CurrentFactor, cpuSlowdown: number) {
  return scaleUsesOf(factor, scoringRules.factorRules[factor], cpuSlowdown)
}

export function isLimit(judgement: Judgement) {
  return judgement.baseline === null
}

export function judgedUnitOf(factor: CurrentFactor, judgement: Judgement): ValueUnit {
  return isLimit(judgement) ? factorValueUnits[factor] : '×'
}

export function anchorAmounts({ scale, unit }: ScaleUse) {
  return scale.anchors.map(amountFormatter(unit, scale.anchors))
}

export function anchorsSentence(use: ScaleUse) {
  return `anchors for 0 to ${maxSeverity}: ${anchorAmounts(use).join(', ')}.`
}

export function limitsGrowWithCpu(factor: CurrentFactor) {
  const rule = scoringRules.factorRules[factor]
  return (
    (rule.comparison === 'limit' || rule.comparison === 'lowerOfLimitAndBest') &&
    rule.limitsGrowWithCpu
  )
}

export function isJudgedTwice(factor: CurrentFactor) {
  return scoringRules.factorRules[factor].comparison === 'lowerOfLimitAndBest'
}

export function comparesWithFastest(factor: CurrentFactor) {
  return scoringRules.factorRules[factor].comparison === 'fastest'
}

export function limitLabelOf(factor: CurrentFactor, cpuSlowdown: number) {
  return limitsGrowWithCpu(factor) ? `limit at CPU ×${cpuSlowdown}` : 'limit'
}

export function scaleLabelOf(factor: CurrentFactor, use: ScaleUse, cpuSlowdown: number) {
  switch (use.role) {
    case 'ratio':
      return null
    case 'versusBest':
      return 'vs best'
    case 'limit':
      return limitsGrowWithCpu(factor) || isJudgedTwice(factor)
        ? limitLabelOf(factor, cpuSlowdown)
        : null
  }
}
