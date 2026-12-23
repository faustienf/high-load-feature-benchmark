import type { Spread } from '../../../analysis/spread.ts'
import type { UserCountRow, UserCountSweep } from '../../../analysis/userCountSweep.ts'
import type { AlignedColumn } from '../../format/alignedFormat.ts'
import { alignedColumn } from '../../format/alignedFormat.ts'
import { listText } from '../../format/listText.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import { countText, fixedRatioText, ratioFormatter } from '../../format/numberText.ts'
import type { NameOf } from '../blocks/blockText.ts'
import { missingRunText, noReadingText } from '../blocks/blockText.ts'
import type { StripCell } from '../blocks/dotStrip.ts'
import type { DoublingAxis } from '../blocks/stripAxis.ts'
import { doublingAxisOf } from '../blocks/stripAxis.ts'
import { hasAnyStats, hasCellAt } from './userCountGrid.ts'
import { atUserCountsText, usersText } from './userCountText.ts'

export type EventRow = {
  technology: string
  times: readonly (Spread | null)[]
  hasRunAt: readonly boolean[]
  growth: number | null
}

export type EventColumns = (index: number) => AlignedColumn

export function growthOf(times: readonly (Spread | null)[]): number | null {
  if (times.length < 2) return null
  const first = times[0]?.median ?? null
  const last = times.at(-1)?.median ?? null
  if (first === null || last === null || first === 0) return null
  return last / first
}

function timesOf(row: UserCountRow) {
  return row.byUserCount.map((stats) => stats?.boardEventTimeMs ?? null)
}

function eventRowOf(row: UserCountRow): EventRow {
  const times = timesOf(row)
  return {
    technology: row.technology,
    times,
    hasRunAt: row.byUserCount.map((_, index) => hasCellAt(row, index)),
    growth: growthOf(times),
  }
}

export function eventRowsOf(sweep: UserCountSweep, technologies: readonly string[]): EventRow[] {
  return sweep.rows
    .filter((row) => technologies.includes(row.technology) && hasAnyStats(row))
    .map(eventRowOf)
}

function eventColumnAt(sweep: UserCountSweep, index: number) {
  return alignedColumn(
    sweep.rows.map((row) => row.byUserCount[index]?.boardEventTimeMs ?? null),
    'ms',
  )
}

export function eventColumnsOf(sweep: UserCountSweep): EventColumns {
  const columns = sweep.userCounts.map((_, index) => eventColumnAt(sweep, index))
  return (index) => columns[index] ?? eventColumnAt(sweep, index)
}

export function isEventTimeMeasured(sweep: UserCountSweep) {
  return sweep.rows.some((row) => timesOf(row).some((time) => time !== null))
}

export function eventAxisOf(sweep: UserCountSweep): DoublingAxis {
  return doublingAxisOf(
    sweep.rows.flatMap((row) => timesOf(row).map((time) => time?.median ?? 0)),
    'ms',
  )
}

export function eventStripCellsOf(
  row: EventRow,
  userCounts: readonly number[],
  columns: EventColumns,
  axis: DoublingAxis,
): StripCell[] {
  return userCounts.map((userCount, index) => {
    const time = row.times[index] ?? null
    const column = columns(index)
    return {
      point: userCount,
      reading:
        time === null
          ? null
          : {
              share: axis.shareOf(time.median),
              number: column.number(time.median),
              unit: column.unit,
            },
    }
  })
}

export function guidesPerUsersRatio(usersRatio: number, { factorPerGuide }: DoublingAxis) {
  return Math.log2(usersRatio) / Math.log2(factorPerGuide)
}

export function usersRatioOf(userCounts: readonly number[]) {
  const first = userCounts[0]
  const last = userCounts.at(-1)
  if (userCounts.length < 2 || first === undefined || last === undefined || first <= 0) return null
  return last / first
}

export function usersTimesText(usersRatio: number) {
  return `${fixedRatioText(usersRatio).slice(1)}×`
}

export function growthFormatOf(sweep: UserCountSweep): RatioFormat {
  return ratioFormatter(sweep.rows.map((row) => growthOf(timesOf(row))))
}

export function growthShare(growth: number | null, usersRatio: number | null) {
  if (growth === null || usersRatio === null) return null
  return Math.min(1, Math.max(0, growth / usersRatio))
}

export function growsFasterThanUsers(growth: number | null, usersRatio: number | null) {
  return growth !== null && usersRatio !== null && growth > usersRatio
}

export const fasterThanUsersText = 'faster than the users'

export function eventTimeText(row: EventRow, index: number, columns: EventColumns) {
  const time = row.times[index] ?? null
  if (time !== null) return columns(index).value(time.median)
  return (row.hasRunAt[index] ?? false) ? noReadingText : missingRunText
}

function growthSpeech(
  row: EventRow,
  userCounts: readonly number[],
  growthFormat: RatioFormat,
  usersRatio: number | null,
) {
  const first = userCounts[0]
  const last = userCounts.at(-1)
  if (row.growth === null || first === undefined || last === undefined) return 'no growth'
  const faster = growsFasterThanUsers(row.growth, usersRatio) ? `, ${fasterThanUsersText}` : ''
  return `growth ${growthFormat(row.growth)} from ${countText(first)} to ${usersText(last)}${faster}`
}

export function eventRowSpeech(
  row: EventRow,
  userCounts: readonly number[],
  columns: EventColumns,
  growthFormat: RatioFormat,
  usersRatio: number | null,
) {
  const times = userCounts.map(
    (userCount, index) => `${eventTimeText(row, index, columns)} at ${usersText(userCount)}`,
  )
  return `${growthSpeech(row, userCounts, growthFormat, usersRatio)}; ${listText(times)}`
}

export function eventNotes(
  rows: readonly EventRow[],
  userCounts: readonly number[],
  nameOf: NameOf,
): string[] {
  const ends = [userCounts[0], userCounts.at(-1)]
  return rows.flatMap((row) => {
    const missing = userCounts.filter(
      (_, index) => (row.hasRunAt[index] ?? false) && (row.times[index] ?? null) === null,
    )
    if (missing.length === 0) return []
    const noGrowth = missing.some((userCount) => ends.includes(userCount)) ? ', so no growth' : ''
    return [
      `No event time reading for ${nameOf(row.technology)} ${atUserCountsText(missing, userCounts)}${noGrowth}.`,
    ]
  })
}
