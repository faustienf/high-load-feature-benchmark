import { describe, expect, it } from 'vitest'
import { detailsAtScale, largestDetailsScale, smallestDetailsScale } from './detailsAtScale.ts'
import { goldenCases, technologies } from './testing/goldenCases.ts'

describe('details per scale against the original', () => {
  it.each(goldenCases)('$name: same technologies and default scales', ({ results, golden }) => {
    const listed = Object.fromEntries(
      Object.keys(golden.detailsAtScale).map((scale) => [
        scale,
        detailsAtScale(results, Number(scale), technologies).map(({ technology }) => technology),
      ]),
    )
    expect({
      listed,
      largest: largestDetailsScale(results, technologies),
      smallest: smallestDetailsScale(results, technologies),
    }).toEqual({
      listed: golden.detailsAtScale,
      largest: golden.largestDetailsScale,
      smallest: golden.smallestDetailsScale,
    })
  })
})
