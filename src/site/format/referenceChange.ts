import type { ActualVsReference } from '../../results/passTypes.ts'
import type { RatioFormat } from './numberText.ts'
import { countText, readsAsOne } from './numberText.ts'

export function printedRatioOf({ actual, reference }: ActualVsReference) {
  if (actual === reference || reference === 0) return null
  const ratio = actual / reference
  return readsAsOne(ratio) ? null : ratio
}

function signedCountText(difference: number) {
  return difference > 0 ? `+${countText(difference)}` : `−${countText(-difference)}`
}

export function countsOverReferenceText({ actual, reference }: ActualVsReference) {
  return `${countText(actual)} / ${countText(reference)}`
}

export function changeFromReferenceText(
  counts: ActualVsReference,
  ratioText: RatioFormat,
  equalText: string,
) {
  const { actual, reference } = counts
  if (actual === reference) return equalText
  if (reference === 0) return 'no reference'
  const ratio = printedRatioOf(counts)
  return ratio === null ? signedCountText(actual - reference) : ratioText(ratio)
}
