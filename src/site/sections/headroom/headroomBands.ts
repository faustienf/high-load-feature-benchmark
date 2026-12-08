import type { HeadroomBand } from '../../../analysis/headroom.ts'
import { headroomLoadLimits } from '../../../analysis/headroom.ts'
import type { HeatChipStyle } from '../../palette/heat.ts'
import { heatChipAt } from '../../palette/heat.ts'

type BandText = {
  short: string
  label: string
  room: string
  heatStop: number
}

const { large, medium, small, minimal } = headroomLoadLimits

const fullLoadPercent = 100

const quartersPerWhole = 4

export function roomMultiple(loadCeilingPercent: number) {
  return Math.round((fullLoadPercent / loadCeilingPercent) * quartersPerWhole) / quartersPerWhole
}

function roomText(loadCeilingPercent: number) {
  return `room for ${roomMultiple(loadCeilingPercent)}×`
}

export const headroomBands: readonly HeadroomBand[] = [
  'large',
  'medium',
  'small',
  'minimal',
  'saturated',
]

export const bandTexts: Readonly<Record<HeadroomBand, BandText>> = {
  large: { short: `≤${large}`, label: `≤${large}%`, room: roomText(large), heatStop: 0 },
  medium: { short: `≤${medium}`, label: `≤${medium}%`, room: roomText(medium), heatStop: 1 },
  small: { short: `≤${small}`, label: `≤${small}%`, room: roomText(small), heatStop: 2 },
  minimal: { short: `<${minimal}`, label: `<${minimal}%`, room: 'almost no room', heatStop: 3 },
  saturated: { short: 'sat', label: 'saturated', room: 'no room left', heatStop: 4 },
}

export function bandChipStyle(band: HeadroomBand): HeatChipStyle {
  return heatChipAt(bandTexts[band].heatStop)
}
