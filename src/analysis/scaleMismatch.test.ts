import { describe, expect, it } from 'vitest'
import { scalesOf } from './scales.ts'
import { mismatchAtScale } from './scaleMismatch.ts'
import { buildScaleVerdicts } from './scaleVerdicts.ts'
import { goldenCases, technologies } from './testing/goldenCases.ts'

describe('mismatchAtScale', () => {
  it.each(goldenCases)('$name: matches the first mismatch of each verdict', (entry) => {
    for (const verdict of buildScaleVerdicts(entry.results, technologies)) {
      const firstScale = scalesOf(entry.results).find(
        (scale) => mismatchAtScale(entry.results, scale, verdict.technology) !== null,
      )
      const first =
        firstScale === undefined
          ? null
          : mismatchAtScale(entry.results, firstScale, verdict.technology)
      expect(first).toEqual(verdict.mismatch)
    }
  })

  it('finds the case with a mismatch, so the comparison above is not empty', () => {
    const withMismatch = goldenCases.flatMap((entry) =>
      buildScaleVerdicts(entry.results, technologies).filter(({ mismatch }) => mismatch !== null),
    )
    expect(withMismatch.length).toBeGreaterThan(0)
  })

  it('has nothing for a technology without a cell', () => {
    const [first] = goldenCases
    expect(mismatchAtScale(first?.results ?? {}, 1, 'unknown')).toBeNull()
  })
})
