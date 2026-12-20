import type { CellStats } from '../../../analysis/cellStats.ts'
import type { Spread } from '../../../analysis/spread.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { millisecondsPerSecond } from '../../../core/scenario.ts'
import type { AlignedColumn } from '../../format/alignedFormat.ts'
import { alignedColumn } from '../../format/alignedFormat.ts'
import { listText } from '../../format/listText.ts'
import type { DetailsColumn } from '../blocks/scaleDetails.ts'
import type { NameOf } from '../blocks/blockText.ts'
import { noReadingText, scaleRunText } from '../blocks/blockText.ts'

export const looseSpreadFrom = 2

const noBreakSpace = ' '

export function eventWindowSeconds(columns: readonly DetailsColumn[]) {
  const windows = columns.map(({ summary }) => summary.eventCost.windowMs)
  return Math.max(0, ...windows) / millisecondsPerSecond
}

export function eventWindowText(columns: readonly DetailsColumn[]) {
  return `${eventWindowSeconds(columns)}${noBreakSpace}s`
}

export type AppUpdateCell = {
  scale: number
  app: Spread | null
  board: Spread | null
}

export type AppUpdateRow = {
  technology: string
  cells: readonly AppUpdateCell[]
}

function statsOf(grid: StatsByScale, technology: string): readonly (CellStats | null)[] {
  return grid.rows.find((row) => row.technology === technology)?.byScale ?? []
}

function statsAt(grid: StatsByScale, scale: number) {
  const index = grid.scales.indexOf(scale)
  return grid.rows.flatMap(({ byScale }) => {
    const stats = index < 0 ? null : (byScale[index] ?? null)
    return stats === null ? [] : [stats]
  })
}

export function appUpdateRowsOf(
  grid: StatsByScale,
  technologies: readonly string[],
): AppUpdateRow[] {
  return technologies.flatMap((technology) => {
    const byScale = statsOf(grid, technology)
    if (byScale.every((stats) => stats === null)) return []
    return [
      {
        technology,
        cells: grid.scales.map((scale, index) => {
          const stats = byScale[index] ?? null
          return {
            scale,
            app: stats?.appEventTimeMs ?? null,
            board: stats?.boardEventTimeMs ?? null,
          }
        }),
      },
    ]
  })
}

export function appUpdatesColumn(grid: StatsByScale, scale: number): AlignedColumn {
  const cells = statsAt(grid, scale)
  return alignedColumn(
    [
      ...cells.map((stats) => stats.boardEventTimeMs),
      ...cells.map((stats) => stats.appEventTimeMs?.median),
    ],
    'ms',
  )
}

export type ColumnAt = (scale: number) => AlignedColumn

export function appUpdateColumnsOf(grid: StatsByScale): ColumnAt {
  const columns = new Map(grid.scales.map((scale) => [scale, appUpdatesColumn(grid, scale)]))
  return (scale) => columns.get(scale) ?? appUpdatesColumn(grid, scale)
}

export function largestUpdateMs(grid: StatsByScale) {
  return Math.max(
    0,
    ...grid.rows.flatMap(({ byScale }) =>
      byScale.flatMap((stats) => [
        stats?.appEventTimeMs?.median ?? 0,
        stats?.boardEventTimeMs?.median ?? 0,
      ]),
    ),
  )
}

export function readingText(reading: Spread | null, column: AlignedColumn) {
  return reading === null ? noReadingText : column.value(reading.median)
}

export function looseRunsNotes(
  rows: readonly AppUpdateRow[],
  nameOf: NameOf,
  columnAt: ColumnAt,
  scales: readonly number[],
): string[] {
  return scales.flatMap((scale) => {
    const loose = rows.flatMap(({ technology, cells }) => {
      const app = cells.find((cell) => cell.scale === scale)?.app ?? null
      return app !== null && app.min > 0 && app.max / app.min >= looseSpreadFrom
        ? [{ technology, app }]
        : []
    })
    if (loose.length === 0) return []
    const column = columnAt(scale)
    const where = scales.length > 1 ? ` at scale ${scale}` : ''
    const libraries = loose.map(
      ({ technology, app }) =>
        `${nameOf(technology)} ${column.spread(app.median, app.min, app.max).range ?? column.value(app.median)}`,
    )
    return [
      `Feature update runs ×${looseSpreadFrom} or more apart${where}: ${listText(libraries)}.`,
    ]
  })
}

export function noReadingNotes(
  rows: readonly AppUpdateRow[],
  grid: StatsByScale,
  nameOf: NameOf,
  windowText: string,
) {
  const groups = new Map<string, { scales: number[]; technologies: string[] }>()
  for (const { technology, cells } of rows) {
    const byScale = statsOf(grid, technology)
    const missing = cells.flatMap(({ scale, app }, index) =>
      app === null && (byScale[index] ?? null) !== null ? [scale] : [],
    )
    if (missing.length === 0) continue
    const key = missing.join()
    const group = groups.get(key)
    if (group === undefined) groups.set(key, { scales: missing, technologies: [technology] })
    else group.technologies.push(technology)
  }
  const isMultiScale = grid.scales.length > 1
  return [...groups.values()].map(({ scales, technologies }) => {
    const names = listText(technologies.map(nameOf))
    const where = isMultiScale ? ` at ${scaleRunText(scales, grid.scales)}` : ''
    return `No reading for ${names}${where}: no run delivered every event of the first ${windowText}.`
  })
}

export function noRunsNotes(grid: StatsByScale, technologies: readonly string[], nameOf: NameOf) {
  return technologies.flatMap((technology) => {
    const byScale = statsOf(grid, technology)
    const missing = grid.scales.filter((_, index) => (byScale[index] ?? null) === null)
    if (missing.length === 0) return []
    if (missing.length === grid.scales.length) {
      return [`${nameOf(technology)} has no runs in this scenario.`]
    }
    return [`${nameOf(technology)} has no runs at ${scaleRunText(missing, grid.scales)}.`]
  })
}
