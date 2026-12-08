import type { Score, ScoreCell, ScoreRow } from './scoreboard.ts'

export type ScaleScore = Score & {
  scale: number
  scoredSeconds: number
}

export function scaleScoreOf(cell: ScoreCell): ScaleScore | null {
  let scoredSeconds = 0
  let weightedSeverity = 0
  for (const block of cell.blocks) {
    if (block.severity === null) continue
    const blockLength = block.endSecond - block.startSecond
    scoredSeconds += blockLength
    weightedSeverity += block.severity * blockLength
  }
  if (scoredSeconds === 0) return null
  return {
    scale: cell.scale,
    value: weightedSeverity / scoredSeconds,
    scoredScaleCount: 1,
    scaleCount: 1,
    scoredSeconds,
  }
}

export function scaleScoresOf(row: ScoreRow): Array<ScaleScore | null> {
  return row.cells.map((cell) => (cell === null ? null : scaleScoreOf(cell)))
}
