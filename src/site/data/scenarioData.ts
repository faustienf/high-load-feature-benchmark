import { scalesOf } from '../../analysis/scales.ts'
import { buildScoreboard } from '../../analysis/scoreboard.ts'
import type { Scoreboard } from '../../analysis/scoreboard.ts'
import { isDefaultFactorSet, scoringRules } from '../../analysis/scoringRules.ts'
import type { CurrentFactor } from '../../analysis/scoringRules.ts'
import type { PassScenario, ResultsByScale, ScenarioResults } from '../../results/passTypes.ts'
import { inLibraryOrder } from './libraryOrder.ts'
import type { PassHeader, ScenarioEntry } from './publishedData.ts'

export type ScenarioData = {
  pass: PassHeader
  key: string
  scenario: PassScenario
  savedAt: string
  results: ResultsByScale
  technologies: readonly string[]
  scales: readonly number[]
  scoreboard: Scoreboard
}

export function technologiesOfHeader(header: PassHeader): readonly string[] {
  return inLibraryOrder(Object.keys(header.libraries))
}

export function analyzeScenario(
  pass: PassHeader,
  entry: ScenarioEntry,
  { scenario, savedAt, resultsByScale }: ScenarioResults,
): ScenarioData {
  const technologies = technologiesOfHeader(pass)
  return {
    pass,
    key: entry.key,
    scenario,
    savedAt,
    results: resultsByScale,
    technologies,
    scales: scalesOf(resultsByScale),
    scoreboard: buildScoreboard(
      resultsByScale,
      scenario,
      scoringRules.defaultFactors,
      technologies,
      scoringRules,
    ),
  }
}

export function scoreboardFor(data: ScenarioData, factors: readonly CurrentFactor[]): Scoreboard {
  if (isDefaultFactorSet(scoringRules, factors)) return data.scoreboard
  return buildScoreboard(data.results, data.scenario, factors, data.technologies, scoringRules)
}
