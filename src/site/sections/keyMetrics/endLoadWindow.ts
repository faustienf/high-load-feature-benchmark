import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import { millisecondsPerSecond, wholeSecondsOf } from '../../../core/scenario.ts'
import { spanText } from '../../methodology/facts/describe.ts'

export function endLoadWindowText(durationMs: number) {
  const endSecond = wholeSecondsOf(durationMs)
  const startSecond = Math.max(0, endSecond - endLoadWindowSeconds)
  return spanText(startSecond * millisecondsPerSecond, endSecond * millisecondsPerSecond)
}
