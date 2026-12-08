import { derivedNames } from '../../../core/types.ts'
import type { ActualVsReference } from '../../../results/passTypes.ts'
import type { DetailsColumn } from './internalsData.ts'

export type TotalsMark = 'over' | 'under' | 'excluded' | 'matches' | 'diffs'

export const markLabels: Readonly<Record<TotalsMark, string>> = {
  over: 'more than needed',
  under: 'fewer than expected',
  excluded: 'reading left out as a failed measurement',
  matches: 'views matched the state',
  diffs: 'views differed from the state',
}

export const marksWithOwnText: ReadonlySet<TotalsMark> = new Set(['matches', 'diffs'])

export function markOfCounts({ actual, reference }: ActualVsReference): TotalsMark | null {
  if (actual > reference) return 'over'
  return actual < reference ? 'under' : null
}

export function recomputeMarksOf(columns: readonly DetailsColumn[]): TotalsMark[] {
  const marks = new Set(
    columns.flatMap(({ summary }) =>
      derivedNames.flatMap((name) => markOfCounts(summary.recomputes[name]) ?? []),
    ),
  )
  return (['over', 'under'] as const).filter((mark) => marks.has(mark))
}

export function hasWastedRenders(columns: readonly DetailsColumn[]) {
  return columns.some(({ summary }) => summary.totals.wastedRenders > 0)
}
