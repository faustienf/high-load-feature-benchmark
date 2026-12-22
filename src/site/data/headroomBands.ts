import type { HeadroomBand } from '../../analysis/headroom.ts'
import { headroomLoadLimits } from '../../analysis/headroom.ts'
import { countText } from '../format/numberText.ts'
import { ratioText } from '../sections/heatmap/factorAmounts.ts'

const { large, medium, small } = headroomLoadLimits

export const fullLoadPercent = 100

const quartersPerWhole = 4

export function roomMultiple(loadCeilingPercent: number) {
  return Math.round((fullLoadPercent / loadCeilingPercent) * quartersPerWhole) / quartersPerWhole
}

export function roomRatioText(loadCeilingPercent: number) {
  return ratioText(roomMultiple(loadCeilingPercent))
}

export const roomRuleText = `room ×n ≈ ${countText(fullLoadPercent)}% ÷ line`

export function roomFormulaText(loadCeilingPercent: number) {
  const relation =
    roomMultiple(loadCeilingPercent) === fullLoadPercent / loadCeilingPercent ? '=' : '≈'
  return `room\u00a0${roomRatioText(loadCeilingPercent)} ${relation}\u00a0${countText(fullLoadPercent)}%\u00a0÷\u00a0${countText(loadCeilingPercent)}%`
}

function roomText(loadCeilingPercent: number) {
  return `room ${roomRatioText(loadCeilingPercent)}`
}

export const bandRooms: Readonly<Record<HeadroomBand, string>> = {
  large: roomText(large),
  medium: roomText(medium),
  small: roomText(small),
  minimal: 'almost no room',
  saturated: 'no room',
}
