import type { Reading, ScoreBlock } from '../../../analysis/scoreboard.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import { isLimit } from '../../sections/heatmap/factorScales.ts'

export type JudgementExample = {
  technology: string
  scale: number
  block: ScoreBlock
  reading: Reading
  gap: number
}

export function severityGap(reading: Reading) {
  const limit = reading.judgements.find(isLimit)
  const versusBest = reading.judgements.find((judgement) => !isLimit(judgement))
  if (limit === undefined || versusBest === undefined) return null
  return versusBest.severity - limit.severity
}

export function widestGapOf(
  data: ScenarioData,
  factor: CurrentFactor,
  limitIsMilder: boolean,
  technologies: readonly string[] = data.technologies,
): JudgementExample | null {
  let found: JudgementExample | null = null
  const { scales, rows } = data.scoreboard
  for (const row of rows) {
    if (!technologies.includes(row.technology)) continue
    for (const [index, cell] of row.cells.entries()) {
      for (const block of cell?.blocks ?? []) {
        const reading = block.readings[factor]
        const gap = reading === null ? null : severityGap(reading)
        if (reading === null || gap === null) continue
        const signed = limitIsMilder ? gap : -gap
        if (found !== null && signed <= found.gap) continue
        found = {
          technology: row.technology,
          scale: scales[index] ?? 0,
          block,
          reading,
          gap: signed,
        }
      }
    }
  }
  return found
}
