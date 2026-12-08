import { isBlockFactor } from '../../../analysis/scoreboard.ts'
import type { ScoreBlock, ScoreCell } from '../../../analysis/scoreboard.ts'
import type { ScoreFactor } from '../../../analysis/severity.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'

export type WalkthroughPick = { technology: string; scale: number; cpu: number }

type Candidate = WalkthroughPick & { decidingFactors: number; blockDecided: number }

export function blockLength(block: ScoreBlock) {
  return block.endSecond - block.startSecond
}

function isDecidedPerBlock(factor: ScoreFactor | null) {
  return factor !== null && isBlockFactor(factor)
}

function candidateOf(cell: ScoreCell, pick: WalkthroughPick): Candidate {
  const deciding = cell.blocks.map((block) => block.decidingFactor)
  return {
    ...pick,
    decidingFactors: new Set(deciding.filter((factor) => factor !== null)).size,
    blockDecided: deciding.filter(isDecidedPerBlock).length,
  }
}

function isBetter(candidate: Candidate, found: Candidate | null) {
  if (candidate.blockDecided === 0) return false
  if (found === null) return true
  if (candidate.decidingFactors !== found.decidingFactors) {
    return candidate.decidingFactors > found.decidingFactors
  }
  return candidate.blockDecided > found.blockDecided
}

export function tellingCellOf(
  scenarios: readonly ScenarioData[],
  technologies?: readonly string[],
): WalkthroughPick | null {
  let found: Candidate | null = null
  for (const data of scenarios) {
    const { scales, rows } = data.scoreboard
    for (const row of rows) {
      if (technologies !== undefined && !technologies.includes(row.technology)) continue
      for (const [index, cell] of row.cells.entries()) {
        if (cell === null) continue
        const pick = {
          technology: row.technology,
          scale: scales[index] ?? cell.scale,
          cpu: data.scenario.cpuSlowdown,
        }
        const candidate = candidateOf(cell, pick)
        if (isBetter(candidate, found)) found = candidate
      }
    }
  }
  if (found === null) return null
  const { technology, scale, cpu } = found
  return { technology, scale, cpu }
}
