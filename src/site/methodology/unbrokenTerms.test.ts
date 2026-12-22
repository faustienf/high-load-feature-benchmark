import { describe, expect, it } from 'vitest'
import { loadLimits, ratioScale } from '../../analysis/scoringRules.ts'
import { severityStep } from '../sections/heatmap/blockReadout.ts'
import { unbrokenTerms } from './unbrokenTerms.ts'

function breaksOf(working: string) {
  return unbrokenTerms(working)
    .split(' ')
    .map((part) => part.replaceAll('\u00a0', ' '))
}

describe('the worked severity lines', () => {
  it('break only between terms', () => {
    expect(breaksOf(severityStep(3, ratioScale, '×'))).toEqual([
      '2',
      '+ ln(3 ÷ 2.5)',
      '÷ ln(4 ÷ 2.5)',
      '= 2.39',
    ])
    expect(breaksOf(severityStep(65, loadLimits, '%'))).toEqual([
      '2',
      '+ (65% − 50%)',
      '÷ (80% − 50%)',
      '= 2.50',
    ])
  })
})
