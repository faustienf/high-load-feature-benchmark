import type { Spread } from '../../../analysis/spread.ts'
import type { UserCountGrowth } from '../../../analysis/userCountSweep.ts'
import { chartColumns } from '../../charts/chartColumns.ts'
import { alignedColumn } from '../../format/alignedFormat.ts'
import type { AlignedColumn } from '../../format/alignedFormat.ts'
import type { TechnologyStyle } from '../../palette/palette.ts'
import type { GrowthUnit } from './userCountMetrics.ts'

export type GrowthPoints = {
  growth: UserCountGrowth | null
  points: readonly (Spread | null)[]
}

export type GrowthRow = GrowthPoints & {
  style: TechnologyStyle
}

export type EndpointFormat = (userCount: number, value: number) => string

export type GrowthFormats = {
  growth: AlignedColumn
  end: EndpointFormat
}

const userCountText = new Intl.NumberFormat('en-US')

export function measuredGrowths(rows: readonly GrowthPoints[]) {
  return rows.flatMap(({ growth }) => (growth === null ? [] : [growth]))
}

export function growthColumn(passRows: readonly GrowthPoints[], unit: GrowthUnit): AlignedColumn {
  return alignedColumn(measuredGrowths(passRows), unit, { isSigned: true })
}

export function endpointFormat(
  passRows: readonly GrowthPoints[],
  userCounts: readonly number[],
  unit: GrowthUnit,
): EndpointFormat {
  const columns = chartColumns(passRows, unit, userCounts.length)
  return (userCount, value) => columns(userCounts.indexOf(userCount)).value(value)
}

export function growthFormatsOf(
  passRows: readonly GrowthPoints[],
  userCounts: readonly number[],
  unit: GrowthUnit,
): GrowthFormats {
  return {
    growth: growthColumn(passRows, unit),
    end: endpointFormat(passRows, userCounts, unit),
  }
}

export function endpointsText(growth: UserCountGrowth, formatEnd: EndpointFormat) {
  const { firstUserCount, lastUserCount, firstMedian, lastMedian } = growth
  const users = `${userCountText.format(firstUserCount)} → ${userCountText.format(lastUserCount)}`
  return `${users}: ${formatEnd(firstUserCount, firstMedian)} → ${formatEnd(lastUserCount, lastMedian)}`
}
