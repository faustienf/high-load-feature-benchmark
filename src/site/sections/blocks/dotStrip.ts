import type { ColumnUnit } from '../../format/alignedFormat.ts'
import { withColumnUnit } from '../../format/alignedFormat.ts'
import { countText } from '../../format/numberText.ts'

export type StripReading = {
  share: number
  number: string
  unit: ColumnUnit
  isLost?: boolean
  look?: string
}

export type StripCell = {
  point: number
  reading: StripReading | null
}

export type StripMark = {
  point: number
  share: number
  isLast: boolean
  isLost: boolean
}

export type StripPath = {
  marks: readonly StripMark[]
  lowestShare: number
  highestShare: number
}

export type StripLabel = {
  point: number
  share: number
  text: string
  look: string
}

export type StripGuide = {
  share: number
  lines: readonly string[]
}

type ReadCell = { point: number; reading: StripReading }

function readCellsOf(cells: readonly StripCell[]): ReadCell[] {
  return cells.flatMap(({ point, reading }) => (reading === null ? [] : [{ point, reading }]))
}

export function stripPathOf(cells: readonly StripCell[]): StripPath | null {
  const lastPoint = cells.at(-1)?.point
  const marks = readCellsOf(cells).map(({ point, reading }) => ({
    point,
    share: reading.share,
    isLast: point === lastPoint,
    isLost: reading.isLost ?? false,
  }))
  if (marks.length === 0) return null
  const shares = marks.map(({ share }) => share)
  return { marks, lowestShare: Math.min(...shares), highestShare: Math.max(...shares) }
}

function isRising(shares: readonly number[]) {
  return shares.every((share, index) => share >= (shares[index - 1] ?? 0))
}

export function stripLabelsOf(cells: readonly StripCell[]): StripLabel[] {
  const readCells = readCellsOf(cells)
  const namesPoints =
    readCells.length < cells.length || !isRising(readCells.map(({ reading }) => reading.share))
  const sharesUnit = new Set(readCells.map(({ reading }) => reading.unit)).size === 1
  return readCells
    .toSorted((left, right) => left.reading.share - right.reading.share)
    .map(({ point, reading }, index) => {
      const { share, number, unit, look = '' } = reading
      const showsUnit = !sharesUnit || index === readCells.length - 1
      const value = showsUnit ? withColumnUnit(number, unit) : number
      return { point, share, look, text: namesPoints ? `${countText(point)}: ${value}` : value }
    })
}

export type SampleGrowth = 'even' | 'faster'

const sampleLastShare = 0.9

export function sampleStripPathOf(points: readonly number[], growth: SampleGrowth): StripPath {
  const lastIndex = points.length - 1
  const power = growth === 'even' ? 1 : 2
  const marks = points.map((point, index) => ({
    point,
    share: lastIndex === 0 ? sampleLastShare : sampleLastShare * (index / lastIndex) ** power,
    isLast: index === lastIndex,
    isLost: false,
  }))
  return { marks, lowestShare: marks[0]?.share ?? 0, highestShare: sampleLastShare }
}
