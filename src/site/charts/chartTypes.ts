import type { ValueUnit } from '../../analysis/formatValue.ts'
import type { Spread } from '../../analysis/spread.ts'
import type { TechnologyStyle } from '../palette/palette.ts'
import type { ChartRoom } from './chartRoom.ts'

export type AxisKind = 'linear' | 'log'

export type ValueAxis = {
  kind: AxisKind
  unit: ValueUnit
  minRange: number
}

export type ChartCategory = {
  tick: readonly string[]
  short: string
  label: string
  title: string
}

export type ChartSeries = {
  style: TechnologyStyle
  points: readonly (Spread | null)[]
}

export type ReferenceLine = {
  value: number
  label: string
}

export type LimitLines = {
  lines: readonly ReferenceLine[]
  summary: string
}

export type ChartLook = {
  hasSpread?: boolean
  referenceLine?: ReferenceLine
  limitLines?: LimitLines
}

export type DotChartProps = {
  chartId: string
  description: string
  readoutId: string
  axis: ValueAxis
  categories: readonly ChartCategory[]
  series: readonly ChartSeries[]
  look?: ChartLook
  room: ChartRoom
  selectedIndex: number
  onSelectIndex: (index: number) => void
  onPickStart: () => void
  valueText: (value: number) => string
}
