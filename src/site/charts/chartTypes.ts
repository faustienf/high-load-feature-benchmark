import type { ValueUnit } from '../../analysis/formatValue.ts'
import type { Spread } from '../../analysis/spread.ts'
import type { TechnologyStyle } from '../palette/palette.ts'

export type AxisKind = 'linear' | 'log'

export type ValueAxis = {
  kind: AxisKind
  unit: ValueUnit
  minRange: number
  countNoun?: string
}

export type ChartCategory = {
  tick: readonly string[]
  compactTick?: readonly string[]
  label: string
  title: string
}

export type ChartSeries = {
  style: TechnologyStyle
  points: readonly (Spread | null)[]
  finishedFrom?: number
}

export type ReferenceLine = {
  value: number
  label: string
}

export type LimitLines = {
  lines: readonly ReferenceLine[]
  summary: string
}

export type LineChartLook = {
  hasWhiskers?: boolean
  referenceLine?: ReferenceLine
  limitLines?: LimitLines
  shadedFrom?: number
  marksSelectedOnly?: boolean
}

export type ReadoutTrigger = 'announce' | 'silent'

export type LineChartProps = {
  chartId: string
  title: string
  description: string
  readoutId: string
  axis: ValueAxis
  categories: readonly ChartCategory[]
  series: readonly ChartSeries[]
  look?: LineChartLook
  selectedIndex: number
  onSelectIndex: (index: number) => void
  onReadoutTrigger: (trigger: ReadoutTrigger) => void
  formatValueAt: (index: number, value: number) => string
}
