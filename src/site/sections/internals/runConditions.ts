import type { AppSize } from '../../../core/appLoad.ts'
import type { RunSummary } from '../../../results/passTypes.ts'
import { capitalized } from '../../format/caseText.ts'
import { listText } from '../../format/listText.ts'
import { countText } from '../../format/numberText.ts'
import type { DetailsColumn, ScaleColumns } from './internalsData.ts'
import { technologiesIn } from './internalsData.ts'
import type { NameOf } from './internalsText.ts'
import { scaleRunText } from './internalsText.ts'

function environmentNotes({ environment }: RunSummary) {
  const notes: string[] = []
  if (!environment.isGcExposed) notes.push('no window.gc, so no heap reading')
  if (!environment.isPreciseMemoryInfo) notes.push('no precise memory info')
  if (environment.isHighlighting) notes.push('render highlighting on, which adds work')
  if (environment.wasHidden) notes.push('the tab was hidden, so the run does not count')
  return notes
}

function loadNumbers(app: AppSize) {
  return [app.features, app.subscriptions, app.sideEffects].map(countText)
}

export function appLoadText(app: AppSize) {
  const [features, subscriptions, sideEffects] = loadNumbers(app)
  return `${features} features, ${subscriptions} hidden subscriptions and ${sideEffects} side effects around the board`
}

export function environmentText(summary: RunSummary) {
  return [`in a React ${summary.environment.buildMode} build`, ...environmentNotes(summary)].join(
    '; ',
  )
}

export function conditionsText(summary: RunSummary) {
  return `${appLoadText(summary.app)}, ${environmentText(summary)}`
}

type Group = {
  text: string
  technologies: string[]
}

function groupsOf(columns: readonly DetailsColumn[], textOf: (summary: RunSummary) => string) {
  const groups = new Map<string, string[]>()
  for (const { technology, summary } of columns) {
    const text = textOf(summary)
    const members = groups.get(text)
    if (members === undefined) groups.set(text, [technology])
    else members.push(technology)
  }
  return [...groups].map(([text, technologies]): Group => ({ text, technologies }))
}

function namesOf(technologies: readonly string[], nameOf: NameOf) {
  return listText(technologies.map(nameOf))
}

function oneScaleConditions(shown: ScaleColumns, nameOf: NameOf) {
  const { scale, columns } = shown
  const groups = groupsOf(columns, conditionsText)
  const [onlyGroup] = groups
  if (groups.length === 1 && onlyGroup !== undefined) return [`${capitalized(onlyGroup.text)}.`]
  return groups.map(
    ({ text, technologies }) =>
      `At scale ${scale} ${namesOf(technologies, nameOf)} ran with ${text}.`,
  )
}

function isSameApp(first: AppSize, second: AppSize) {
  return (
    first.features === second.features &&
    first.subscriptions === second.subscriptions &&
    first.sideEffects === second.sideEffects
  )
}

function scaledApp(app: AppSize, factor: number): AppSize {
  return {
    ...app,
    features: app.features * factor,
    subscriptions: app.subscriptions * factor,
    sideEffects: app.sideEffects * factor,
  }
}

function sharedAppOf(columns: readonly DetailsColumn[]) {
  const [first] = columns
  if (first === undefined) return null
  return columns.every(({ summary }) => isSameApp(summary.app, first.summary.app))
    ? first.summary.app
    : null
}

function onlyLibraryText(shown: readonly ScaleColumns[], nameOf: NameOf) {
  const [only, ...others] = technologiesIn(shown)
  return only === undefined || others.length > 0 ? '' : ` for ${nameOf(only)}`
}

function buildSentences(shown: readonly ScaleColumns[], nameOf: NameOf) {
  const columns = shown.flatMap((entry) => entry.columns)
  const byMode = groupsOf(columns, ({ environment }) => environment.buildMode)
  const [onlyMode] = byMode
  if (byMode.length === 1 && onlyMode !== undefined) {
    return [`React ${onlyMode.text} build${onlyLibraryText(shown, nameOf)}.`]
  }
  return byMode.map(({ text, technologies }) => {
    const names = namesOf([...new Set(technologies)], nameOf)
    return `${names} ran in a React ${text} build at some scale.`
  })
}

function loadSentences(shown: readonly ScaleColumns[], nameOf: NameOf) {
  const [first] = shown
  const base = first === undefined ? null : sharedAppOf(first.columns)
  const shared = shown.map(({ scale, columns }) => ({ scale, app: sharedAppOf(columns) }))
  const last = shared.at(-1)
  const lastApp = last?.app ?? null
  if (
    first !== undefined &&
    base !== null &&
    last !== undefined &&
    lastApp !== null &&
    shared.every(
      ({ scale, app }) => app !== null && isSameApp(app, scaledApp(base, scale / first.scale)),
    )
  ) {
    if (first.scale === 1) return [`Each app scale adds ${appLoadText(base)}.`]
    const [features, subscriptions, sideEffects] = loadNumbers(lastApp)
    return [
      `Scale ${first.scale} puts ${appLoadText(base)}; each further scale adds as many again, up to ${features}, ${subscriptions} and ${sideEffects} at scale ${last.scale}.`,
    ]
  }
  const agreed = shared.flatMap(({ scale, app }) => (app === null ? [] : [{ scale, app }]))
  const sentences: string[] = []
  const [firstAgreed, ...laterAgreed] = agreed
  if (firstAgreed !== undefined) {
    const later = laterAgreed.map(
      ({ scale, app }) => `scale ${scale}, ${listText(loadNumbers(app))}`,
    )
    sentences.push(
      `Scale ${firstAgreed.scale} puts ${appLoadText(firstAgreed.app)}${later.length === 0 ? '' : `; ${later.join('; ')}`}.`,
    )
  }
  for (const { scale, columns } of shown) {
    if (sharedAppOf(columns) !== null) continue
    for (const { text, technologies } of groupsOf(columns, ({ app }) => appLoadText(app))) {
      sentences.push(`At scale ${scale} ${namesOf(technologies, nameOf)} ran with ${text}.`)
    }
  }
  return sentences
}

function noteSentences(shown: readonly ScaleColumns[], nameOf: NameOf, scales: readonly number[]) {
  const runCount = shown.reduce((sum, { columns }) => sum + columns.length, 0)
  const byNote = new Map<string, Map<string, number[]>>()
  for (const { scale, columns } of shown) {
    for (const { technology, summary } of columns) {
      for (const note of environmentNotes(summary)) {
        const byTechnology = byNote.get(note) ?? new Map<string, number[]>()
        byTechnology.set(technology, [...(byTechnology.get(technology) ?? []), scale])
        byNote.set(note, byTechnology)
      }
    }
  }
  return [...byNote].map(([note, byTechnology]) => {
    const covered = [...byTechnology.values()].reduce((sum, list) => sum + list.length, 0)
    if (covered === runCount) return `${capitalized(note)}: every run.`
    const parts = [...byTechnology].map(
      ([technology, noted]) => `${nameOf(technology)} at ${scaleRunText(noted, scales)}`,
    )
    return `${capitalized(note)}: ${listText(parts)}.`
  })
}

export function conditionsAcrossScales(
  shown: readonly ScaleColumns[],
  nameOf: NameOf,
  scales: readonly number[],
): string[] {
  const [onlyScale] = shown
  if (shown.length === 1 && onlyScale !== undefined) return oneScaleConditions(onlyScale, nameOf)
  return [
    ...buildSentences(shown, nameOf),
    ...loadSentences(shown, nameOf),
    ...noteSentences(shown, nameOf, scales),
  ]
}
