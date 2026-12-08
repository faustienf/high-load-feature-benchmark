import type { ValueUnit } from '../../analysis/formatValue.ts'
import { alignedColumn } from '../format/alignedFormat.ts'
import type { AlignedColumn } from '../format/alignedFormat.ts'
import type { ChartSeries } from './chartTypes.ts'

const mostCategoryColumns = 6

export type ChartPoints = Pick<ChartSeries, 'points'>

export type ChartColumns = (index: number) => AlignedColumn

export function listsCategoriesAsRows(categoryCount: number) {
  return categoryCount > mostCategoryColumns
}

function sharesOneColumn(unit: ValueUnit, categoryCount: number) {
  return unit === '%' || listsCategoriesAsRows(categoryCount)
}

function pointColumn(passSeries: readonly ChartPoints[], index: number, unit: ValueUnit) {
  return alignedColumn(
    passSeries.map(({ points }) => points[index]),
    unit,
  )
}

export function chartColumns(
  passSeries: readonly ChartPoints[],
  unit: ValueUnit,
  categoryCount: number,
): ChartColumns {
  if (sharesOneColumn(unit, categoryCount)) {
    const whole = alignedColumn(
      passSeries.flatMap(({ points }) => points),
      unit,
    )
    return () => whole
  }
  const byIndex = Array.from({ length: categoryCount }, (_, index) =>
    pointColumn(passSeries, index, unit),
  )
  return (index) => byIndex[index] ?? pointColumn(passSeries, index, unit)
}
