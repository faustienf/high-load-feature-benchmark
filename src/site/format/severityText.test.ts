import { describe, expect, it } from 'vitest'
import { formatScore } from '../../analysis/scoreboard.ts'
import { exactSeverity, severityText } from './severityText.ts'

describe('severity texts', () => {
  it('prints one decimal on chips and blocks, two in worked steps', () => {
    expect([0, 1.26, 3.95, 4].map(severityText)).toEqual(['0.0', '1.3', '4.0', '4.0'])
    expect([0, 1.256, 0.004, 4].map(exactSeverity)).toEqual(['0.00', '1.26', '0.00', '4.00'])
  })

  it('rounds like the Score, so a block and a Score of one value print and color alike', () => {
    for (const value of [0.05, 0.15, 1.25, 2.45, 2.4585, 3.95, 0.015]) {
      const score = { value, scoredScaleCount: 1, scaleCount: 1 }
      expect([value, severityText(value)]).toEqual([value, formatScore(score)])
    }
  })
})
