import { pickDetailsRun } from '../../../analysis/detailsRun.ts'
import { recomputeTotalsOf } from '../../../analysis/workPerEvent.ts'
import { derivedNames } from '../../../core/types.ts'
import type { ActualVsReference, RunSummary } from '../../../results/passTypes.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import { countText, ratioFormatter, readsAsOne } from '../../format/numberText.ts'

export function summaryOf(
  data: ScenarioData,
  technology: string,
  scale: number,
): RunSummary | null {
  const cell = data.results[String(scale)]?.[technology]
  if (cell === undefined) return null
  return pickDetailsRun(cell)?.details?.summary ?? null
}

export function largestCountOf(data: ScenarioData, technologies: readonly string[], scale: number) {
  let largest = 1
  for (const technology of technologies) {
    const summary = summaryOf(data, technology, scale)
    if (summary === null) continue
    for (const name of derivedNames) {
      const { actual, reference } = summary.recomputes[name]
      largest = Math.max(largest, actual, reference)
    }
  }
  return largest
}

export function highestRatioTechnologyOf(
  data: ScenarioData,
  technologies: readonly string[],
  scale: number,
) {
  let highest: { technology: string; ratio: number } | null = null
  for (const technology of technologies) {
    const summary = summaryOf(data, technology, scale)
    const ratio = summary === null ? null : recomputeTotalsOf(summary).ratio
    if (ratio !== null && (highest === null || ratio > highest.ratio)) {
      highest = { technology, ratio }
    }
  }
  return highest?.technology ?? technologies[0] ?? ''
}

function signedCountText(difference: number) {
  return difference > 0 ? `+${countText(difference)}` : `−${countText(-difference)}`
}

function printedRatioOf({ actual, reference }: ActualVsReference) {
  if (actual === reference || reference === 0) return null
  const ratio = actual / reference
  return readsAsOne(ratio) ? null : ratio
}

function countsListOf(summary: RunSummary): ActualVsReference[] {
  return [...derivedNames.map((name) => summary.recomputes[name]), recomputeTotalsOf(summary)]
}

export function recomputeRatioFormatOf(data: ScenarioData, scale: number): RatioFormat {
  const ratios = data.technologies.flatMap((technology) => {
    const summary = summaryOf(data, technology, scale)
    return summary === null ? [] : countsListOf(summary).map(printedRatioOf)
  })
  return ratioFormatter(ratios)
}

export function countChangeText(counts: ActualVsReference, ratioText: RatioFormat) {
  const { actual, reference } = counts
  if (actual === reference) return '= reference'
  if (reference === 0) return 'no reference'
  const ratio = printedRatioOf(counts)
  return ratio === null ? signedCountText(actual - reference) : ratioText(ratio)
}
