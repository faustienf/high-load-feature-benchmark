import { describe, expect, it } from 'vitest'
import { goldenCases, technologies } from './testing/goldenCases.ts'
import { bandForLoad, headroomBand } from './headroom.ts'
import { buildScaleVerdicts } from './scaleVerdicts.ts'

describe('scale verdicts against the original', () => {
  it.each(goldenCases)('$name: same headroom bands, growth, mismatches and issues', (entry) => {
    expect(buildScaleVerdicts(entry.results, technologies)).toEqual(entry.golden.verdicts)
  })
})

describe('headroom bands', () => {
  it('uses inclusive limits up to 80% and an exclusive 95% limit', () => {
    expect([33, 33.1, 50, 80, 80.1, 94.9, 95].map(bandForLoad)).toEqual([
      'large',
      'medium',
      'medium',
      'small',
      'minimal',
      'minimal',
      'saturated',
    ])
  })

  it('calls a cell saturated when it did not deliver every event, whatever the load', () => {
    expect(headroomBand(10, 99.9)).toBe('saturated')
    expect(headroomBand(null, 100)).toBeNull()
  })
})
