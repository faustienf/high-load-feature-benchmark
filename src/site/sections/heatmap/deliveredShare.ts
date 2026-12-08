import type { ScoreCell } from '../../../analysis/scoreboard.ts'
import { fullDeliveryPercent, lostEventsPercentOf } from '../../../analysis/scoreboard.ts'

function shownLost(lost: number | null) {
  return lost !== null && lost > 0 ? lost : null
}

export function lostShareOf(cell: ScoreCell | null) {
  return shownLost(lostEventsPercentOf(cell?.stats ?? null))
}

export function lostShareOfDelivered(deliveredPercent: number | null) {
  return shownLost(deliveredPercent === null ? null : fullDeliveryPercent - deliveredPercent)
}

export function deliveredShareOf(cell: ScoreCell | null) {
  const delivered = cell?.stats?.deliveredPercent.median ?? null
  return lostShareOf(cell) === null ? null : delivered
}
