import { listText } from '../../format/listText.ts'
import type { ComponentKind, DerivedName } from '../../../core/types.ts'
import type { ScaleRun } from './scaleDetails.ts'

export const derivedLabels: Readonly<Record<DerivedName, string>> = {
  visibleIds: 'Visible users',
  visibleStats: 'Visible stats',
  presenceCounts: 'Presence counts',
  totalScore: 'Total score',
  topIds: 'Top users',
  followedOnline: 'Followed online',
  selectedDetails: 'Selected user',
}

export const componentLabels: Readonly<Record<ComponentKind, string>> = {
  board: 'Board',
  presenceCounts: 'Presence counts',
  totalScore: 'Total score',
  followedOnline: 'Followed online',
  visibleStats: 'Visible stats',
  filterBar: 'Filter bar',
  grid: 'Grid',
  card: 'User card',
  leaderboard: 'Leaderboard',
  leaderboardRow: 'Leaderboard row',
  selected: 'Selected user',
  badge: 'Unread badge',
  clock: 'Clock',
  appComponent: 'App component',
}

export type NameOf = (technology: string) => string

export const noReadingText = 'no reading'

export const missingRunText = 'no run'

export type ShownValue = {
  text: string
  isMissing: boolean
}

export const noReading: ShownValue = { text: noReadingText, isMissing: true }

export const noFigure: ShownValue = { text: '–', isMissing: true }

const noBreakSpace = '\u00a0'

function isNextScale(allScales: readonly number[], previous: number, scale: number) {
  return allScales.indexOf(scale) === allScales.indexOf(previous) + 1
}

function consecutiveRuns(
  scales: readonly number[],
  isNext: (previous: number, scale: number) => boolean,
) {
  const runs: number[][] = []
  for (const scale of scales) {
    const last = runs.at(-1)
    const previous = last?.at(-1)
    if (last !== undefined && previous !== undefined && isNext(previous, scale)) last.push(scale)
    else runs.push([scale])
  }
  return runs
}

const shortestNamedSpan = 3

export function scaleRunText(scales: readonly number[], allScales: readonly number[]) {
  const ordered = allScales.filter((scale) => scales.includes(scale))
  if (ordered.length >= 2 && ordered.length === allScales.length) return 'every scale'
  return namedScalesText(scales, allScales)
}

export function namedScalesText(scales: readonly number[], allScales: readonly number[]) {
  const ordered = allScales.filter((scale) => scales.includes(scale))
  const [only] = ordered
  if (ordered.length === 1 && only !== undefined) return `scale ${only}`
  const items = consecutiveRuns(ordered, (previous, scale) =>
    isNextScale(allScales, previous, scale),
  ).flatMap((run) => {
    const first = run[0]
    const last = run.at(-1)
    return run.length >= shortestNamedSpan && first !== undefined && last !== undefined
      ? [`${first}–${last}`]
      : run.map(String)
  })
  return `scales ${listText(items)}`
}

export function compactScaleText(scales: readonly number[]) {
  const ordered = scales.toSorted((first, second) => first - second)
  return consecutiveRuns(ordered, (previous, scale) => scale === previous + 1)
    .map((run) => {
      const first = run[0]
      const last = run.at(-1)
      return run.length >= 2 && first !== undefined && last !== undefined
        ? `${first}–${last}`
        : run.map(String).join(', ')
    })
    .join(', ')
}

export function scaleSpanText(allScales: readonly number[]) {
  const first = allScales[0]
  const last = allScales.at(-1)
  if (first === undefined || last === undefined) return ''
  return first === last
    ? `scale${noBreakSpace}${first}`
    : `scales${noBreakSpace}${first}${noBreakSpace}→${noBreakSpace}${last}`
}

export function scalePathText(allScales: readonly number[]) {
  const [only] = allScales
  if (allScales.length === 1 && only !== undefined) return `scale${noBreakSpace}${only}`
  return `scales${noBreakSpace}${allScales.join(` →${noBreakSpace}`)}`
}

export function scaleRangeText(allScales: readonly number[]) {
  const first = allScales[0]
  const last = allScales.at(-1)
  if (first === undefined || last === undefined) return 'no scales'
  return first === last ? `scale ${first}` : `scales ${first}–${last}`
}

export function captionScalesText(allScales: readonly number[]) {
  const [only] = allScales
  return allScales.length === 1 && only !== undefined ? `at scale ${only}` : 'at each app scale'
}

export type RunsOfLibrary = {
  technology: string
  runs: readonly ScaleRun[]
}

export function missingRunNotes(
  libraries: readonly RunsOfLibrary[],
  hasRunsAt: (scale: number, technology: string) => boolean,
  allScales: readonly number[],
  nameOf: NameOf,
) {
  return libraries.flatMap(({ technology, runs }) => {
    const missing = runs.filter(({ summary }) => summary === null).map(({ scale }) => scale)
    const noRuns = missing.filter((scale) => !hasRunsAt(scale, technology))
    const noDetails = missing.filter((scale) => hasRunsAt(scale, technology))
    const whereText = (scales: readonly number[]) =>
      scales.length === runs.length ? 'in this scenario' : `at ${scaleRunText(scales, allScales)}`
    const name = nameOf(technology)
    return [
      ...(noRuns.length === 0 ? [] : [`${name} has no runs ${whereText(noRuns)}.`]),
      ...(noDetails.length === 0 ? [] : [`${name} saved no details run ${whereText(noDetails)}.`]),
    ]
  })
}
