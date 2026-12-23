import { formatValue } from '../../analysis/formatValue.ts'
import type { AxisRange } from './axisRange.ts'
import type { ChartLook, ReferenceLine, ValueAxis } from './chartTypes.ts'

export function marksOf({ limitLines }: ChartLook): readonly ReferenceLine[] {
  return limitLines?.lines ?? []
}

export function axisLabelChars(
  axis: ValueAxis,
  range: AxisRange,
  look: ChartLook,
  levels: readonly string[],
) {
  const ticks = range.ticks.map((tick) => formatValue(tick, axis.unit))
  return Math.max(
    0,
    ...[...ticks, ...marksOf(look).map(({ label }) => label), ...levels].map((text) => text.length),
  )
}
