import { listText } from '../../format/listText.ts'
import { countText } from '../../format/numberText.ts'
import type { DetailsColumn, ScaleColumns } from '../blocks/scaleDetails.ts'
import { technologiesIn } from '../blocks/scaleDetails.ts'
import type { NameOf } from '../blocks/blockText.ts'

function sideEffectCountsOf({ summary }: DetailsColumn) {
  return summary.sideEffects
}

function ranAsNeeded(column: DetailsColumn) {
  const { actual, reference } = sideEffectCountsOf(column)
  return actual === reference
}

export function hasExactSideEffects(columns: readonly DetailsColumn[]) {
  return columns.every(ranAsNeeded)
}

function timesText(count: number) {
  return count === 1 ? 'once' : `${countText(count)} times`
}

const exactText = 'exactly as often as the delivered events needed'

function offPart(column: DetailsColumn, index: number, nameOf: NameOf) {
  const { actual, reference } = sideEffectCountsOf(column)
  const name = nameOf(column.technology)
  if (index > 0) return `${name} ${countText(actual)} for ${countText(reference)}`
  return `${name} ran ${timesText(actual)} for the ${countText(reference)} needed`
}

function offSentence(columns: readonly DetailsColumn[], nameOf: NameOf) {
  const off = columns.filter((column) => !ranAsNeeded(column))
  const parts = listText(off.map((column, index) => offPart(column, index, nameOf)))
  const rest = columns.length - off.length
  if (rest === 0) return `${parts}.`
  const others = rest === 1 ? 'the other library' : `the other ${rest}`
  return `${parts}; ${others} exactly as needed.`
}

export function sideEffectsSummaryText(columns: readonly DetailsColumn[], nameOf: NameOf): string {
  return hasExactSideEffects(columns) ? `${exactText}.` : offSentence(columns, nameOf)
}

export function hasExactSideEffectsAcrossScales(byScale: readonly ScaleColumns[]) {
  return byScale.every(({ columns }) => hasExactSideEffects(columns))
}

function offAcrossSentence(byScale: readonly ScaleColumns[], nameOf: NameOf) {
  const off = byScale.flatMap(({ scale, columns }) =>
    columns.filter((column) => !ranAsNeeded(column)).map((column) => ({ scale, column })),
  )
  const parts = off.map(({ scale, column }, index) => {
    const { actual, reference } = sideEffectCountsOf(column)
    const name = nameOf(column.technology)
    return index === 0
      ? `${name} ran ${timesText(actual)} for the ${countText(reference)} needed at scale ${scale}`
      : `${name} ${countText(actual)} for ${countText(reference)} at scale ${scale}`
  })
  const offTechnologies = new Set(off.map(({ column }) => column.technology))
  const rest = technologiesIn(byScale).length - offTechnologies.size
  if (rest === 0) return `${listText(parts)}.`
  const others = rest === 1 ? 'the other library' : 'the others'
  return `${listText(parts)}; ${others} exactly as needed.`
}

export function sideEffectsAcrossScalesText(
  byScale: readonly ScaleColumns[],
  nameOf: NameOf,
): string {
  const [onlyScale] = byScale
  if (byScale.length === 1 && onlyScale !== undefined) {
    return sideEffectsSummaryText(onlyScale.columns, nameOf)
  }
  return hasExactSideEffectsAcrossScales(byScale)
    ? `${exactText} at every scale.`
    : offAcrossSentence(byScale, nameOf)
}
