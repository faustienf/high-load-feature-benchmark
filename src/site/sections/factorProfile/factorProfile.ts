import { recordFromKeys } from '../../../core/recordFromKeys.ts'
import type { Score, ScoreRow } from '../../../analysis/scoreboard.ts'
import { formatScore, scaleCoverageNote } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import { maxSeverity } from '../../../analysis/severity.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import { scoreboardFor } from '../../data/scenarioData.ts'
import { listText } from '../../format/listText.ts'
import { factorSymbolChars } from '../heatmap/factorDetails.ts'
import { lowerCaseFactor } from '../heatmap/factorText.ts'
import type { AxisSide } from './radarGeometry.ts'
import { axisSideOf } from './radarGeometry.ts'

const overallName = 'Score'

export const profileFactors: readonly CurrentFactor[] = shownFactors

export type ProfileScore = {
  score: Score | null
  coverage: string | null
}

export type FactorScore = ProfileScore & {
  factor: CurrentFactor
}

export type FactorProfile = {
  technology: string
  overall: ProfileScore
  axes: readonly FactorScore[]
  timedOutScales: readonly number[]
}

type ScoresByTechnology = ReadonlyMap<string, Score | null>

export type FactorScores = Readonly<Record<CurrentFactor, ScoresByTechnology>>

const factorScoresByData = new WeakMap<ScenarioData, FactorScores>()

export function factorScoresOf(data: ScenarioData): FactorScores {
  const cached = factorScoresByData.get(data)
  if (cached !== undefined) return cached
  const scores = recordFromKeys(profileFactors, (factor) => {
    const board = scoreboardFor(data, [factor])
    return new Map(board.rows.map((row) => [row.technology, row.score]))
  })
  factorScoresByData.set(data, scores)
  return scores
}

function profileScoreOf(score: Score | null): ProfileScore {
  return { score, coverage: score === null ? null : scaleCoverageNote(score) }
}

function timedOutScalesOf(row: ScoreRow) {
  return row.cells.flatMap((cell) => (cell?.state === 'timedOut' ? [cell.scale] : []))
}

export function factorProfilesOf(
  scores: FactorScores,
  rows: readonly ScoreRow[],
  visibleTechnologies: readonly string[],
): FactorProfile[] {
  return rows
    .filter((row) => visibleTechnologies.includes(row.technology))
    .map((row) => ({
      technology: row.technology,
      overall: profileScoreOf(row.score),
      axes: profileFactors.map((factor) => ({
        factor,
        ...profileScoreOf(scores[factor].get(row.technology) ?? null),
      })),
      timedOutScales: timedOutScalesOf(row),
    }))
}

export function shareOfValue(value: number) {
  return (maxSeverity - Math.min(maxSeverity, Math.max(0, value))) / maxSeverity
}

export function axisShareOf(score: Score | null) {
  return score === null ? null : shareOfValue(score.value)
}

export function printedScoreOf(score: Score | null) {
  return score === null ? 'no Score' : formatScore(score)
}

function spokenScoreOf({ score, coverage }: ProfileScore) {
  const printed = printedScoreOf(score)
  return coverage === null ? printed : `${printed} (${coverage})`
}

export function timedOutText(scales: readonly number[]) {
  if (scales.length === 0) return null
  const noun = scales.length === 1 ? 'scale' : 'scales'
  return `every run timed out at ${noun} ${listText(scales.map(String))}`
}

export type CoverageGroup = {
  coverage: string
  names: readonly string[]
}

export function coverageGroupsOf(profile: FactorProfile): CoverageGroup[] {
  const named = [
    { name: overallName, coverage: profile.overall.coverage },
    ...profile.axes.map((axis) => ({
      name: lowerCaseFactor(axis.factor),
      coverage: axis.coverage,
    })),
  ]
  const groups = new Map<string, string[]>()
  for (const { name, coverage } of named) {
    if (coverage === null) continue
    groups.set(coverage, [...(groups.get(coverage) ?? []), name])
  }
  return [...groups].map(([coverage, names]) => ({ coverage, names }))
}

export function coverageText({ coverage, names }: CoverageGroup) {
  return `${coverage}: ${listText(names)}`
}

export function profileSummary(label: string, profile: FactorProfile) {
  const parts = profile.axes.map((axis) => `${lowerCaseFactor(axis.factor)} ${spokenScoreOf(axis)}`)
  const summary = `${label}, Score by factor: ${listText(parts)}`
  const timedOut = timedOutText(profile.timedOutScales)
  return timedOut === null ? summary : `${summary}; ${timedOut}`
}

export type AxisLabel = {
  factor: CurrentFactor
  side: AxisSide
}

export function axisLabelsOf(factors: readonly CurrentFactor[]): AxisLabel[] {
  return factors.map((factor, index) => ({
    factor,
    side: axisSideOf(index, factors.length),
  }))
}

export function sideColumnChars(labels: readonly AxisLabel[]) {
  const sideChars = labels
    .filter((label) => label.side === 'left' || label.side === 'right')
    .map((label) => factorSymbolChars(label.factor))
  return Math.max(0, ...sideChars)
}
