import { clampIndex } from '../ui/clampIndex.ts'
import type { AxisRange } from './axisRange.ts'
import type { AxisKind } from './chartTypes.ts'

export const pitchPx = 6.4
const leastPitchPx = 5.2
const mostPitchPx = 7.6
const mostDotsPerPoint = 8
const mostDotsOfOneGroup = 28
const groupGapDots = 2

export type DotGrid = {
  pitch: number
  rowPitch: number
  columns: number
  rows: number
  width: number
  height: number
}

export type GroupLayout = {
  groups: number
  slot: number
  dotsPerPoint: number
  columns: number
}

function dotsPerPointOf(width: number, groups: number, points: number) {
  const [pitch, most] =
    groups === 1 ? [pitchPx, mostDotsOfOneGroup] : [leastPitchPx, mostDotsPerPoint]
  const dotsPerGroup = (width / pitch + groupGapDots) / groups - groupGapDots
  return Math.min(Math.max(Math.floor(dotsPerGroup / points), 1), most)
}

export function groupLayoutOf(width: number, seriesCount: number, points: number): GroupLayout {
  const groups = Math.max(seriesCount, 1)
  const dotsPerPoint = dotsPerPointOf(width, groups, points)
  const groupDots = dotsPerPoint * points
  const leastColumns = groups * (groupDots + groupGapDots) - groupGapDots
  const columns = Math.max(leastColumns, Math.round(width / pitchPx))
  const slot = Math.floor((columns + groupGapDots) / groups)
  const used = (groups - 1) * slot + groupDots
  return { groups, slot, dotsPerPoint, columns: width / used <= mostPitchPx ? used : columns }
}

export function dotGridOf(width: number, height: number, columns: number): DotGrid {
  const pitch = width / columns
  const rows = Math.max(1, Math.round(height / pitch))
  return { pitch, rowPitch: height / rows, columns, rows, width, height }
}

export function shareOnAxis(value: number, kind: AxisKind, { min, max }: AxisRange) {
  if (kind === 'linear') return (value - min) / (max - min)
  return value <= 0 ? 0 : Math.log(value / min) / Math.log(max / min)
}

export function dotRowsOf(value: number, kind: AxisKind, range: AxisRange, rows: number) {
  if (value <= 0) return 0
  return Math.min(rows, Math.max(1, Math.round(shareOnAxis(value, kind, range) * rows)))
}

export function valueOnAxis(share: number, kind: AxisKind, { min, max }: AxisRange) {
  return kind === 'linear' ? min + share * (max - min) : min * (max / min) ** share
}

export function rowMiddle(row: number, { rows, rowPitch }: DotGrid) {
  return (rows - row + 0.5) * rowPitch
}

export function rowAt(top: number, { rows, rowPitch }: DotGrid) {
  return rows - clampIndex(Math.floor(top / rowPitch), rows)
}

export type ColumnPlace = { group: number; index: number }

export function columnStart({ group, index }: ColumnPlace, { slot, dotsPerPoint }: GroupLayout) {
  return group * slot + index * dotsPerPoint
}

export function columnAt(
  offset: number,
  width: number,
  layout: GroupLayout,
  points: number,
): ColumnPlace {
  const { groups, slot, dotsPerPoint, columns } = layout
  const column = (offset / width) * columns
  const group = clampIndex(Math.floor(column / slot), groups)
  const inGroup = column - group * slot
  const gapMiddle = (dotsPerPoint * points + slot) / 2
  if (group < groups - 1 && inGroup >= gapMiddle) return { group: group + 1, index: 0 }
  return { group, index: clampIndex(Math.floor(inGroup / dotsPerPoint), points) }
}
