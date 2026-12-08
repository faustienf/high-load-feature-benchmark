import type { ScoreBlock, ScoreCell } from '../../../analysis/scoreboard.ts'
import type { BlockAddress } from './heatmapRequest.ts'

const percent = 100

const waveStepMs = 25

export type BlockLook = 'level' | 'solid' | 'empty' | 'timedOut'

export type BlockFaceLook = {
  look: BlockLook
  severity: number | null
  level: number
  delayMs: number
}

function lookOf(
  cell: ScoreCell | null,
  block: ScoreBlock | undefined,
  showsLoad: boolean,
): BlockLook {
  if (cell?.state === 'timedOut') return 'timedOut'
  if (block === undefined || block.severity === null) return 'empty'
  return showsLoad && block.loadPercent !== null ? 'level' : 'solid'
}

function levelOf(block: ScoreBlock | undefined, look: BlockLook) {
  if (look !== 'level' || block === undefined || block.loadPercent === null) return 1
  return Math.min(Math.max(block.loadPercent / percent, 0), 1)
}

export function blockFaceOf(
  cell: ScoreCell | null,
  blockIndex: number,
  showsLoad: boolean,
): BlockFaceLook {
  const block = cell?.blocks[blockIndex]
  const look = lookOf(cell, block, showsLoad)
  return {
    look,
    severity: block?.severity ?? null,
    level: levelOf(block, look),
    delayMs: blockIndex * waveStepMs,
  }
}

export function blockDomId(idPrefix: string, address: BlockAddress) {
  return `${idPrefix}-${address.technology}-${address.scale}-${address.blockIndex}`
}
