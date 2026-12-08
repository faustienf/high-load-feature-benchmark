import { recomputeTotalsOf } from '../../../analysis/workPerEvent.ts'
import { fixedNumber } from '../../format/alignedFormat.ts'
import type { RatioFormat } from '../../format/numberText.ts'
import { ratioFormatter } from '../../format/numberText.ts'
import type { DetailsColumn } from './internalsData.ts'

const multipleFromRatio = 1.5

const perEventDigits = 2

export type ReferenceRelation =
  | { kind: 'noReference' }
  | { kind: 'equal' }
  | { kind: 'ratio'; ratio: number; isMultiple: boolean }

export function relationToReference(actual: number, reference: number): ReferenceRelation {
  if (reference === 0) return { kind: 'noReference' }
  const ratio = actual / reference
  if (ratio === 1) return { kind: 'equal' }
  return { kind: 'ratio', ratio, isMultiple: ratio >= multipleFromRatio }
}

export function totalRatioFormatOf(measuredColumns: readonly DetailsColumn[]): RatioFormat {
  return ratioFormatter(measuredColumns.map(({ summary }) => recomputeTotalsOf(summary).ratio))
}

export function relationText(relation: ReferenceRelation, ratioText: RatioFormat) {
  switch (relation.kind) {
    case 'noReference':
      return 'no reference'
    case 'equal':
      return 'equal'
    case 'ratio':
      return ratioText(relation.ratio)
  }
}

export function extraPerEventText(extra: number | null) {
  if (extra === null) return '—'
  if (extra === 0) return '0'
  return fixedNumber(extra, perEventDigits, { isSigned: true })
}
