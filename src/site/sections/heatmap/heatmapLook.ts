import { scaleScoresOf } from '../../../analysis/scaleScore.ts'
import type { Score, ScoreBlock, ScoreCell, ScoreRow } from '../../../analysis/scoreboard.ts'
import { scoringRules } from '../../../analysis/scoringRules.ts'
import { shownFactors } from '../../data/factorOrder.ts'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import type { BlockAddress } from './heatmapRequest.ts'

export const stripRowCount = 10

export type BlockLook = 'solid' | 'empty' | 'timedOut'

export type BlockFaceLook = {
  look: BlockLook
  severity: number | null
}

function lookOf(cell: ScoreCell | null, block: ScoreBlock | undefined): BlockLook {
  if (cell?.state === 'timedOut') return 'timedOut'
  if (block === undefined || block.severity === null) return 'empty'
  return 'solid'
}

export function blockFaceOf(cell: ScoreCell | null, blockIndex: number): BlockFaceLook {
  const block = cell?.blocks[blockIndex]
  return {
    look: lookOf(cell, block),
    severity: block?.severity ?? null,
  }
}

export type FactorPip =
  | { factor: CurrentFactor; state: 'off' | 'untimed' | 'unscored' }
  | { factor: CurrentFactor; state: 'scored'; severity: number }

export function factorSeverityOf(blocks: readonly ScoreBlock[], factor: CurrentFactor) {
  let scoredSeconds = 0
  let weightedSeverity = 0
  for (const block of blocks) {
    const severity = block.readings[factor]?.severity ?? null
    if (severity === null) continue
    const blockLength = block.endSecond - block.startSecond
    scoredSeconds += blockLength
    weightedSeverity += severity * blockLength
  }
  return scoredSeconds === 0 ? null : weightedSeverity / scoredSeconds
}

function pipOf(blocks: readonly ScoreBlock[], factor: CurrentFactor): FactorPip {
  if (blocks.every((block) => block.readings[factor] === null)) return { factor, state: 'untimed' }
  const severity = factorSeverityOf(blocks, factor)
  return severity === null ? { factor, state: 'unscored' } : { factor, state: 'scored', severity }
}

export function factorPipsOf(
  cell: ScoreCell | null,
  factors: readonly CurrentFactor[],
): FactorPip[] {
  if (cell?.state !== 'measured' || cell.blocks.length === 0) return []
  return shownFactors.map((factor) =>
    factors.includes(factor) ? pipOf(cell.blocks, factor) : { factor, state: 'off' },
  )
}

export type LegendNeeds = {
  hasEmpty: boolean
  hasTimedOut: boolean
  hasUntimed: boolean
  hasOff: boolean
}

export function legendNeedsOf(
  cells: readonly (ScoreCell | null)[],
  blockCount: number,
  factors: readonly CurrentFactor[],
): LegendNeeds {
  const blockIndexes = Array.from({ length: blockCount }, (_, index) => index)
  return {
    hasEmpty: cells.some((cell) =>
      blockIndexes.some((index) => blockFaceOf(cell, index).look === 'empty'),
    ),
    hasTimedOut: cells.some((cell) => cell?.state === 'timedOut'),
    hasUntimed: cells.some((cell) =>
      factorPipsOf(cell, factors).some((pip) => pip.state === 'untimed'),
    ),
    hasOff: factors.length < scoringRules.factors.length,
  }
}

export type ScoreSample = { ofScale: Score; ofEveryScale: Score | null }

export function scoreSampleOf(rows: readonly ScoreRow[]): ScoreSample | null {
  for (const row of rows) {
    if (row.cells.length < 2) return null
    const ofScale = scaleScoresOf(row).find((score) => score !== null)
    if (row.score !== null && ofScale !== undefined) return { ofScale, ofEveryScale: row.score }
  }
  return null
}

export function scaleScoreSampleOf(
  rows: readonly ScoreRow[],
  scaleIndex: number,
): ScoreSample | null {
  for (const row of rows) {
    const ofScale = scaleScoresOf(row)[scaleIndex] ?? null
    if (ofScale !== null) return { ofScale, ofEveryScale: null }
  }
  return null
}

export function blockDomId(idPrefix: string, address: BlockAddress) {
  return `${idPrefix}-${address.technology}-${address.scale}-${address.blockIndex}`
}
