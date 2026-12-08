import type { ValueUnit } from '../../../analysis/formatValue.ts'
import type { ValueAxis } from '../../charts/chartTypes.ts'

export type Direction = 'lower' | 'higher'

const unitNames: Readonly<Record<ValueUnit, string>> = {
  ms: 'ms',
  MB: 'MB',
  '%': '%',
  '×': '×',
  count: 'events',
}

export function directionNote(axis: ValueAxis, better: Direction = 'lower') {
  const scale = axis.kind === 'log' ? ' · log scale' : ''
  const direction = better === 'lower' ? 'lower is better ↓' : 'higher is better ↑'
  return `${unitNames[axis.unit]}${scale} · ${direction}`
}
