import { pickDetailsRun } from '../../../analysis/detailsRun.ts'
import type { ActualVsReference, RunSummary } from '../../../results/passTypes.ts'
import {
  changeRatioFormatOf,
  highestRatioOf,
  largestDerivedCountOf,
} from '../../data/recomputeSummaries.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import { changeFromReferenceText, printedRatioOf } from '../../format/referenceChange.ts'

export function summaryOf(
  data: ScenarioData,
  technology: string,
  scale: number,
): RunSummary | null {
  const cell = data.results[String(scale)]?.[technology]
  if (cell === undefined) return null
  return pickDetailsRun(cell)?.details?.summary ?? null
}

function summariesOf(data: ScenarioData, technologies: readonly string[], scale: number) {
  return technologies.flatMap((technology) => summaryOf(data, technology, scale) ?? [])
}

export function largestCountOf(data: ScenarioData, technologies: readonly string[], scale: number) {
  return largestDerivedCountOf(summariesOf(data, technologies, scale))
}

export function highestRatioTechnologyOf(
  data: ScenarioData,
  technologies: readonly string[],
  scale: number,
) {
  return highestRatioOf(technologies, (technology) => summaryOf(data, technology, scale)) ?? ''
}

export function recomputeRatioFormatOf(data: ScenarioData, scale: number): RatioFormat {
  return changeRatioFormatOf(summariesOf(data, data.technologies, scale))
}

export function countChangeText(counts: ActualVsReference, ratioText: RatioFormat) {
  return changeFromReferenceText(counts, ratioText, '=')
}

export function printsDifference(counts: ActualVsReference) {
  const { actual, reference } = counts
  return actual !== reference && reference !== 0 && printedRatioOf(counts) === null
}
