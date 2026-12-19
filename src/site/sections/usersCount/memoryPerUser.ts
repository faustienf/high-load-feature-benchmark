import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { listText } from '../../format/listText.ts'
import type { NameOf } from '../internals/internalsText.ts'
import type { HeapReading, ShownValue, UnitFormat } from '../internals/memoryAfterMount.ts'
import {
  heapExclusionNote,
  kibibytesPerMebibyte,
  memoryRowsOf,
  noFigure,
  noReading,
  unitFormatOf,
} from '../internals/memoryAfterMount.ts'
import { usersText } from './userCountText.ts'

export type PerUserRow = {
  technology: string
  readings: readonly HeapReading[]
  kilobytesPerUser: number | null
}

export function perUserRowsOf(grid: StatsByScale, technologies: readonly string[]): PerUserRow[] {
  return memoryRowsOf(grid, technologies).map(({ technology, readings, megabytesPerStep }) => ({
    technology,
    readings,
    kilobytesPerUser: megabytesPerStep === null ? null : megabytesPerStep * kibibytesPerMebibyte,
  }))
}

function passPerUserFigures(grid: StatsByScale) {
  return perUserRowsOf(
    grid,
    grid.rows.map(({ technology }) => technology),
  ).flatMap(({ kilobytesPerUser }) => (kilobytesPerUser === null ? [] : [kilobytesPerUser]))
}

export function largestKilobytesPerUserOf(grid: StatsByScale) {
  return Math.max(0, ...passPerUserFigures(grid))
}

export function perUserFormatOf(grid: StatsByScale): UnitFormat {
  return unitFormatOf(passPerUserFigures(grid), 'KB')
}

export function perUserValue(row: PerUserRow, format: UnitFormat): ShownValue {
  if (row.kilobytesPerUser !== null) {
    return { text: format.text(row.kilobytesPerUser), isMissing: false }
  }
  return row.readings.length === 0 ? noReading : noFigure
}

export function perUserSpeech(row: PerUserRow, perUser: UnitFormat, megabytes: UnitFormat) {
  if (row.readings.length === 0) return 'no memory reading'
  const figure =
    row.kilobytesPerUser === null
      ? 'no figure per user'
      : `${perUser.text(row.kilobytesPerUser)} per user`
  const readings = row.readings.map(
    ({ scale, megabytes: reading }) => `${megabytes.text(reading)} at ${usersText(scale)}`,
  )
  return `${figure}; after mount: ${listText(readings)}`
}

function namesOf(rows: readonly PerUserRow[], nameOf: NameOf) {
  return listText(rows.map(({ technology }) => nameOf(technology)))
}

export function perUserNotes(
  rows: readonly PerUserRow[],
  grid: StatsByScale,
  nameOf: NameOf,
  technologies: readonly string[],
): string[] {
  const notes: string[] = []
  const oneReading = rows.filter(({ readings }) => readings.length === 1)
  if (oneReading.length > 0) {
    const verb = oneReading.length === 1 ? 'has' : 'have'
    notes.push(
      `${namesOf(oneReading, nameOf)} ${verb} a reading at one user count only: no figure per user.`,
    )
  }
  const withoutReading = rows.filter(({ readings }) => readings.length === 0)
  if (withoutReading.length > 0) {
    notes.push(`No memory reading for ${namesOf(withoutReading, nameOf)}.`)
  }
  const excluded = heapExclusionNote(grid, technologies)
  if (excluded !== null) notes.push(excluded)
  return notes
}
