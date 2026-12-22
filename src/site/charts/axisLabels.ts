import { formatValue } from '../../analysis/formatValue.ts'
import type { AxisRange } from './axisRange.ts'
import type { ChartLook, ReferenceLine, ValueAxis } from './chartTypes.ts'

export function marksOf({ limitLines, referenceLine }: ChartLook): readonly ReferenceLine[] {
  return [...(limitLines?.lines ?? []), ...(referenceLine === undefined ? [] : [referenceLine])]
}

export function axisLabelChars(axis: ValueAxis, range: AxisRange, look: ChartLook) {
  const ticks = range.ticks.map((tick) => formatValue(tick, axis.unit))
  return Math.max(
    0,
    ...[...ticks, ...marksOf(look).map(({ label }) => label)].map((text) => text.length),
  )
}
