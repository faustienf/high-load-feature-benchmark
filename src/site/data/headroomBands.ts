import type { HeadroomBand } from '../../analysis/headroom.ts'
import { headroomLoadLimits } from '../../analysis/headroom.ts'

const { large, medium, small } = headroomLoadLimits

export const fullLoadPercent = 100

const quartersPerWhole = 4

export function roomMultiple(loadCeilingPercent: number) {
  return Math.round((fullLoadPercent / loadCeilingPercent) * quartersPerWhole) / quartersPerWhole
}

function roomText(loadCeilingPercent: number) {
  return `room for ${roomMultiple(loadCeilingPercent)}×`
}

export const bandRooms: Readonly<Record<HeadroomBand, string>> = {
  large: roomText(large),
  medium: roomText(medium),
  small: roomText(small),
  minimal: 'almost no room',
  saturated: 'no room',
}
