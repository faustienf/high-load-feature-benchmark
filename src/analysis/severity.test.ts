import { describe, expect, it } from 'vitest'
import { limitScaleAt, originalRules, scoringRules } from './scoringRules.ts'
import { maxSeverity, multipliedScale, severityOf } from './severity.ts'
import type { FactorScale } from './severity.ts'
import { analysisGolden, severityGridCases } from './testing/goldenCases.ts'

const goldenDigits = 12

function goldenSeverityOn(scale: FactorScale, severity: number) {
  return scale.interpolation === 'logarithmic' ? expect.closeTo(severity, goldenDigits) : severity
}

const original = originalRules.factorRules

const current = scoringRules.factorRules

describe('severityOf under the original rules', () => {
  it('knows the same factors as the original', () => {
    expect([...originalRules.factors]).toEqual(analysisGolden.factors)
  })

  it.each(severityGridCases)('matches the original interpolation for $key', ({ key, grid }) => {
    const { scale } = original[key]
    expect(grid.map(([value]) => [value, severityOf(value, scale)])).toEqual(
      grid.map(([value, severity]) => [value, goldenSeverityOn(scale, severity)]),
    )
  })

  it('is 0 up to the first anchor and the maximum from the last one', () => {
    expect(severityOf(1.1, original.eventTime.scale)).toBe(0)
    expect(severityOf(3.5, original.eventTime.scale)).toBe(maxSeverity)
    expect(severityOf(20, original.load.scale)).toBe(0)
    expect(severityOf(95, original.load.scale)).toBe(maxSeverity)
  })

  it('interpolates ratios on a log scale and load on a linear one', () => {
    expect(severityOf(1.76, original.eventTime.scale)).toBeCloseTo(1.92, 2)
    expect(severityOf(41.5, original.load.scale)).toBe(1.5)
  })
})

describe('the recalibrated scales', () => {
  it('judges every ratio to the fastest on ×1.2, ×1.6, ×2.5, ×4 and ×8, on a log scale', () => {
    for (const factor of ['eventTime', 'mountTime', 'filterSort'] as const) {
      const rule = current[factor]
      expect(rule.comparison).toBe('fastest')
      expect(rule.scale).toEqual({ anchors: [1.2, 1.6, 2.5, 4, 8], interpolation: 'logarithmic' })
    }
    const { scale } = current.eventTime
    expect(severityOf(1.2, scale)).toBe(0)
    expect(severityOf(2.5, scale)).toBe(2)
    expect(severityOf(Math.sqrt(4 * 8), scale)).toBeCloseTo(3.5, 12)
    expect(severityOf(8, scale)).toBe(maxSeverity)
  })

  it('leaves recomputes to the original rules, which judge them against the reference', () => {
    expect(scoringRules.factors).not.toContain('recomputes')
    expect(original.recomputes).toEqual({
      comparison: 'reference',
      scale: { anchors: [1.02, 1.25, 1.8, 2.5, 3.5], interpolation: 'logarithmic' },
    })
  })

  it('judges lost events on 2, 10, 25, 50 and 75% linearly', () => {
    const rule = current.lostEvents
    expect(rule).toEqual({
      comparison: 'limit',
      scale: { anchors: [2, 10, 25, 50, 75], interpolation: 'linear' },
      limitsGrowWithCpu: false,
    })
    expect(severityOf(0, rule.scale)).toBe(0)
    expect(severityOf(6, rule.scale)).toBe(0.5)
    expect(severityOf(37.5, rule.scale)).toBe(2.5)
    expect(severityOf(69, rule.scale)).toBeCloseTo(3.76, 12)
    expect(severityOf(100, rule.scale)).toBe(maxSeverity)
  })

  it('multiplies the UI latency limits by the CPU slowdown and leaves load alone', () => {
    const latency = current.uiLatency
    const load = current.load
    if (latency.comparison !== 'lowerOfLimitAndBest' || load.comparison !== 'lowerOfLimitAndBest') {
      throw new Error('load and UI latency are judged against a limit and the best')
    }
    expect(limitScaleAt(latency, 1).anchors).toEqual([16, 33, 100, 500, 2000])
    expect(limitScaleAt(latency, 4).anchors).toEqual([64, 132, 400, 2000, 8000])
    expect(limitScaleAt(load, 4).anchors).toEqual([20, 33, 50, 80, 95])
    expect(severityOf(132, limitScaleAt(latency, 4))).toBe(1)
    expect(severityOf(132, limitScaleAt(latency, 1))).toBeCloseTo(2.17, 2)
  })

  it('keeps a scale as it is when multiplied by 1', () => {
    expect(multipliedScale(current.eventTime.scale, 1)).toBe(current.eventTime.scale)
  })

  it('turns on all six factors by default', () => {
    expect(scoringRules.defaultFactors).toEqual(scoringRules.factors)
    expect(scoringRules.defaultFactors).toEqual([
      'eventTime',
      'load',
      'uiLatency',
      'mountTime',
      'filterSort',
      'lostEvents',
    ])
  })
})
