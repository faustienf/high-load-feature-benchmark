import { componentKinds } from '../../../core/types.ts'
import type { ComponentKind } from '../../../core/types.ts'
import { listText } from '../../format/listText.ts'
import { countText } from '../../format/numberText.ts'
import type { DetailsColumn, ScaleColumns } from '../blocks/scaleDetails.ts'
import { deliveredEveryEvent, technologiesIn } from '../blocks/scaleDetails.ts'
import type { NameOf } from '../blocks/blockText.ts'
import { componentLabels } from '../blocks/blockText.ts'

const mostNamedComponents = 3

function rendersAt(column: DetailsColumn, kind: ComponentKind) {
  return column.summary.renders[kind].renders
}

function isAgreedAt(columns: readonly DetailsColumn[], kind: ComponentKind) {
  const [first] = columns
  if (first === undefined) return true
  return columns.every((column) => rendersAt(column, kind) === rendersAt(first, kind))
}

function componentsWithDifferentRenders(columns: readonly DetailsColumn[]) {
  return componentKinds.filter((kind) => !isAgreedAt(columns, kind))
}

function isCompleteGroupAgreed(complete: readonly DetailsColumn[]) {
  return componentsWithDifferentRenders(complete).length === 0
}

function wastedRendersOf({ summary }: DetailsColumn) {
  return componentKinds.reduce((sum, kind) => sum + summary.renders[kind].wastedRenders, 0)
}

export function hasCleanRenders(columns: readonly DetailsColumn[]) {
  const complete = columns.filter(deliveredEveryEvent)
  return isCompleteGroupAgreed(complete) && columns.every((column) => wastedRendersOf(column) === 0)
}

function rendersNoun(count: number) {
  return count === 1 ? 'render' : 'renders'
}

function componentsText(kinds: readonly ComponentKind[]) {
  if (kinds.length > mostNamedComponents) {
    return `${kinds.length} of ${componentKinds.length} components`
  }
  return listText(kinds.map((kind) => componentLabels[kind]))
}

function nobodyText(libraryCount: number) {
  return libraryCount === 2 ? 'neither library' : 'no library'
}

const deliveredAgreementText = 'the same per component wherever every event was delivered'

function notComparedText(columns: readonly DetailsColumn[], nameOf: NameOf) {
  const [onlyComplete, ...others] = columns.filter(deliveredEveryEvent)
  if (onlyComplete === undefined) {
    return `not compared, as ${nobodyText(columns.length)} delivered every event`
  }
  return others.length === 0
    ? `not compared, as only ${nameOf(onlyComplete.technology)} delivered every event`
    : null
}

function wastedSentence(
  columns: readonly DetailsColumn[],
  wasters: readonly DetailsColumn[],
  nameOf: NameOf,
) {
  const parts = wasters.map((column, index) => {
    const count = wastedRendersOf(column)
    const name = nameOf(column.technology)
    return index === 0
      ? `${name} wasted ${countText(count)} ${rendersNoun(count)}`
      : `${name} ${countText(count)}`
  })
  const rest = columns.length - wasters.length
  if (rest === 0) return `${listText(parts)}.`
  const others = rest === 1 ? 'the other library' : `the other ${rest}`
  return `${listText(parts)}; ${others} wasted none.`
}

export function rendersSummaryText(columns: readonly DetailsColumn[], nameOf: NameOf): string {
  const [first] = columns
  if (first === undefined) return ''
  if (columns.length === 1) {
    const wasted = wastedRendersOf(first)
    const outcome = wasted === 0 ? 'none' : `${countText(wasted)} ${rendersNoun(wasted)}`
    return `${nameOf(first.technology)} wasted ${outcome}.`
  }
  const wasters = columns.filter((column) => wastedRendersOf(column) > 0)
  const differing = componentsWithDifferentRenders(columns)
  if (differing.length === 0) {
    const agreement = `the same per component in ${columns.length === 2 ? 'both libraries' : 'every library'}`
    if (wasters.length === 0) return `${agreement}, none wasted.`
    return `${agreement}; ${wastedSentence(columns, wasters, nameOf)}`
  }
  const complete = columns.filter(deliveredEveryEvent)
  if (!isCompleteGroupAgreed(complete)) {
    const difference = `they differ between the libraries in ${componentsText(differing)}.`
    if (wasters.length === 0) return `${difference} None wasted.`
    return `${difference} ${wastedSentence(columns, wasters, nameOf)}`
  }
  const notCompared = notComparedText(columns, nameOf)
  if (wasters.length > 0) {
    return `${notCompared ?? deliveredAgreementText}; ${wastedSentence(columns, wasters, nameOf)}`
  }
  return notCompared === null
    ? `${deliveredAgreementText}, none wasted.`
    : `none wasted; ${notCompared}.`
}

function columnOf(columns: readonly DetailsColumn[], technology: string) {
  return columns.find((column) => column.technology === technology) ?? null
}

export function hasCleanRendersAcrossScales(byScale: readonly ScaleColumns[]) {
  return byScale.every(({ columns }) => hasCleanRenders(columns))
}

function failureSentences(byScale: readonly ScaleColumns[], nameOf: NameOf) {
  const sentences = byScale.flatMap(({ scale, columns }) => {
    const differing = componentsWithDifferentRenders(columns.filter(deliveredEveryEvent))
    return differing.length === 0
      ? []
      : [
          `at scale ${scale}, the libraries that delivered every event differ in ${componentsText(differing)}.`,
        ]
  })
  const technologies = technologiesIn(byScale)
  const wasters = technologies.flatMap((technology) => {
    const wasted = byScale.flatMap(({ scale, columns }) => {
      const column = columnOf(columns, technology)
      const count = column === null ? 0 : wastedRendersOf(column)
      return count > 0 ? [{ scale, count }] : []
    })
    return wasted.length === 0 ? [] : [{ technology, wasted }]
  })
  if (wasters.length > 0) {
    const parts = wasters.map(({ technology, wasted }) =>
      listText(
        wasted.map(({ scale, count }, index) =>
          index === 0
            ? `${nameOf(technology)} wasted ${countText(count)} ${rendersNoun(count)} at scale ${scale}`
            : `${countText(count)} at scale ${scale}`,
        ),
      ),
    )
    const rest = technologies.length - wasters.length
    const others =
      rest === 0 ? '' : `; ${rest === 1 ? 'the other library' : 'the others'} wasted none`
    sentences.push(`${parts.join('; ')}${others}.`)
  }
  return sentences
}

export function rendersAcrossScalesText(byScale: readonly ScaleColumns[], nameOf: NameOf): string {
  const [onlyScale] = byScale
  if (byScale.length === 1 && onlyScale !== undefined) {
    return rendersSummaryText(onlyScale.columns, nameOf)
  }
  const failures = failureSentences(byScale, nameOf)
  if (failures.length > 0) return failures.join(' ')
  const technologies = technologiesIn(byScale)
  const [onlyTechnology] = technologies
  if (technologies.length === 1 && onlyTechnology !== undefined) {
    return `${nameOf(onlyTechnology)} wasted none at any scale.`
  }
  const hasLost = byScale.some(({ columns }) => !columns.every(deliveredEveryEvent))
  if (!hasLost) {
    return `the same per component in ${technologies.length === 2 ? 'both libraries' : 'every library'} at every scale, none wasted.`
  }
  const hasNoComplete = byScale.every(({ columns }) => !columns.some(deliveredEveryEvent))
  if (hasNoComplete) {
    return `none wasted; not compared, as ${nobodyText(technologies.length)} delivered every event at any scale.`
  }
  return `${deliveredAgreementText}, none wasted.`
}
