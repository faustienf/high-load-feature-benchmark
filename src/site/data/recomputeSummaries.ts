import { recomputeTotalsOf } from '../../analysis/workPerEvent.ts'
import { derivedNames } from '../../core/types.ts'
import type { ActualVsReference, RunSummary } from '../../results/passTypes.ts'
import type { RatioFormat } from '../format/numberText.ts'
import { ratioFormatter } from '../format/numberText.ts'
import { printedRatioOf } from '../format/referenceChange.ts'

export function largestDerivedCountOf(summaries: readonly RunSummary[]) {
  let largest = 1
  for (const summary of summaries) {
    for (const name of derivedNames) {
      const { actual, reference } = summary.recomputes[name]
      largest = Math.max(largest, actual, reference)
    }
  }
  return largest
}

export function highestRatioOf<Entry>(
  entries: readonly Entry[],
  summaryOfEntry: (entry: Entry) => RunSummary | null,
): Entry | undefined {
  let highest: { entry: Entry; ratio: number } | null = null
  for (const entry of entries) {
    const summary = summaryOfEntry(entry)
    const ratio = summary === null ? null : recomputeTotalsOf(summary).ratio
    if (ratio !== null && (highest === null || ratio > highest.ratio)) highest = { entry, ratio }
  }
  return highest?.entry ?? entries[0]
}

export function recomputeCountsOf(summary: RunSummary): ActualVsReference[] {
  return [...derivedNames.map((name) => summary.recomputes[name]), recomputeTotalsOf(summary)]
}

export function changeRatioFormatOf(summaries: readonly RunSummary[]): RatioFormat {
  return ratioFormatter(
    summaries.flatMap((summary) => recomputeCountsOf(summary).map(printedRatioOf)),
  )
}
