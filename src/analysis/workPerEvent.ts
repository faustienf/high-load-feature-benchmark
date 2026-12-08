import { derivedNames } from '../core/types.ts'
import type { RunSummary } from '../results/passTypes.ts'

export type RecomputeTotals = {
  actual: number
  reference: number
  ratio: number | null
  boardEvents: number
  extraPerBoardEvent: number | null
}

export function recomputeTotalsOf(summary: RunSummary): RecomputeTotals {
  let actual = 0
  let reference = 0
  for (const name of derivedNames) {
    actual += summary.recomputes[name].actual
    reference += summary.recomputes[name].reference
  }
  const boardEvents = summary.delivery.deliveredBoardEvents
  return {
    actual,
    reference,
    ratio: reference === 0 ? null : actual / reference,
    boardEvents,
    extraPerBoardEvent: boardEvents === 0 ? null : (actual - reference) / boardEvents,
  }
}
