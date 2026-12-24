import type { ValueAxis } from '../../charts/chartTypes.ts'

export type Direction = 'lower' | 'higher'

function directionText(better: Direction) {
  return better === 'lower' ? 'lower is better ↓' : 'higher is better ↑'
}

export function directionNote({ kind }: ValueAxis, better: Direction = 'lower') {
  return kind === 'log' ? `log scale · ${directionText(better)}` : directionText(better)
}

export function tableNote(better: Direction = 'lower') {
  return `median · runs · ${directionText(better)}`
}
