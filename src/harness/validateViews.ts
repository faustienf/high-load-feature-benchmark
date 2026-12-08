import type { State } from '../core/types.ts'
import { computeExpectedViews, listViewMismatches } from '../core/views.ts'
import type { Measure } from './measure.ts'
import type { ValidationPoint } from './runner/createRunner.ts'

export function describeValidationPoint(point: ValidationPoint) {
  if (point.kind === 'checkpoint') return `at ${(point.atMs / 1000).toFixed(1)} s`
  if (point.kind === 'final') return 'at the end'
  return `after ${point.delivered} delivered events`
}

export function createViewValidator(
  measure: Pick<Measure, 'readRendered'>,
  scale: number,
): (state: State, point: ValidationPoint) => string[] {
  return (state, point) => {
    const label = describeValidationPoint(point)
    const expected = computeExpectedViews(state, scale)
    return listViewMismatches(expected, (kind) => measure.readRendered(kind)).map(
      (mismatch) => `${label}: ${mismatch}`,
    )
  }
}
