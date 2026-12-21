import type { CellStats } from '../../../analysis/cellStats.ts'
import type { Spread } from '../../../analysis/spread.ts'
import type { StatsByScale, TechnologyStatsRow } from '../../../analysis/statsByScale.ts'

export type SpreadReader = (stats: CellStats) => Spread | null

export function pointsByScale(row: TechnologyStatsRow, read: SpreadReader) {
  return row.byScale.map((stats) => (stats === null ? null : read(stats)))
}

export function isMeasuredAtAnyScale(grid: StatsByScale, read: SpreadReader) {
  return grid.rows.some((row) => pointsByScale(row, read).some((point) => point !== null))
}
