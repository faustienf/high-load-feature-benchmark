import type { ScoreRow } from '../../../analysis/scoreboard.ts'
import { clampIndex } from '../../ui/clampIndex.ts'
import type { BlockAddress, HeatmapRequest } from './heatmapRequest.ts'

export type HeatmapShape = {
  technologies: readonly string[]
  scales: readonly number[]
  blockCount: number
}

export type StepKey = 'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown' | 'Home' | 'End'

const stepKeys: ReadonlySet<string> = new Set<StepKey>([
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
])

export function isStepKey(key: string): key is StepKey {
  return stepKeys.has(key)
}

export function scalesWithRows(
  rows: readonly ScoreRow[],
  scales: readonly number[],
): readonly number[] {
  return scales.filter((_, index) => rows.some((row) => (row.cells[index] ?? null) !== null))
}

export function resolveAddress(
  request: HeatmapRequest,
  shape: HeatmapShape,
  fallbackScale: number,
): BlockAddress | null {
  const [firstTechnology] = shape.technologies
  if (firstTechnology === undefined || shape.blockCount === 0) return null
  const technology =
    request.technology !== null && shape.technologies.includes(request.technology)
      ? request.technology
      : firstTechnology
  const scale =
    request.scale !== null && shape.scales.includes(request.scale) ? request.scale : fallbackScale
  const blockIndex = clampIndex(request.blockIndex ?? shape.blockCount - 1, shape.blockCount)
  return { technology, scale, blockIndex }
}

function shiftAlongRow(address: BlockAddress, shape: HeatmapShape, offset: number) {
  const scaleIndex = Math.max(shape.scales.indexOf(address.scale), 0)
  const flatIndex = scaleIndex * shape.blockCount + address.blockIndex + offset
  const lastFlatIndex = shape.scales.length * shape.blockCount - 1
  const clamped = clampIndex(flatIndex, lastFlatIndex + 1)
  const scale = shape.scales[Math.floor(clamped / shape.blockCount)] ?? address.scale
  return { ...address, scale, blockIndex: clamped % shape.blockCount }
}

function shiftAcrossRows(address: BlockAddress, shape: HeatmapShape, offset: number) {
  const rowIndex = shape.technologies.indexOf(address.technology)
  const next = shape.technologies[clampIndex(rowIndex + offset, shape.technologies.length)]
  return next === undefined ? address : { ...address, technology: next }
}

export function stepAddress(address: BlockAddress, key: StepKey, shape: HeatmapShape) {
  const rowLength = shape.scales.length * shape.blockCount
  switch (key) {
    case 'ArrowLeft':
      return shiftAlongRow(address, shape, -1)
    case 'ArrowRight':
      return shiftAlongRow(address, shape, 1)
    case 'ArrowUp':
      return shiftAcrossRows(address, shape, -1)
    case 'ArrowDown':
      return shiftAcrossRows(address, shape, 1)
    case 'Home':
      return shiftAlongRow(address, shape, -rowLength)
    case 'End':
      return shiftAlongRow(address, shape, rowLength)
  }
}

export function isSameBlock(left: BlockAddress | null, right: BlockAddress) {
  return (
    left !== null &&
    left.technology === right.technology &&
    left.scale === right.scale &&
    left.blockIndex === right.blockIndex
  )
}
