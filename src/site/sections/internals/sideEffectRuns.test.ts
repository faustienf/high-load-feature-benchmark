import { describe, expect, it } from 'vitest'
import { passScenarioLike, technologies } from '../../../analysis/testing/goldenCases.ts'
import { buildPalette } from '../../palette/palette.ts'
import type { DetailsColumn } from '../blocks/scaleDetails.ts'
import { detailsColumnsAt } from '../blocks/scaleDetails.ts'
import { sideEffectsSummaryText } from './sideEffectRuns.ts'

const palette = buildPalette(technologies)
const nameOf = (technology: string) => palette.of(technology).label
const columns = detailsColumnsAt(
  passScenarioLike({ userCount: 400, cpuSlowdown: 1 }).resultsByScale,
  1,
  technologies,
)

function withSideEffectRuns(technology: string, actual: number): DetailsColumn[] {
  return columns.map((column) =>
    column.technology !== technology
      ? column
      : {
          ...column,
          summary: {
            ...column.summary,
            sideEffects: { ...column.summary.sideEffects, actual },
          },
        },
  )
}

describe('side effects check', () => {
  it('reads side-effect runs against the runs the delivered events needed', () => {
    expect(columns.map(({ summary }) => summary.sideEffects)).toEqual(
      technologies.map(() => ({ actual: 64, reference: 64 })),
    )
    expect(sideEffectsSummaryText(columns, nameOf)).toBe(
      'exactly as often as the delivered events needed.',
    )
  })

  it('names a library that ran its side effects more often than needed', () => {
    expect(sideEffectsSummaryText(withSideEffectRuns('jotai', 65), nameOf)).toBe(
      'Jotai ran 65 times for the 64 needed; the other 6 exactly as needed.',
    )
  })
})
