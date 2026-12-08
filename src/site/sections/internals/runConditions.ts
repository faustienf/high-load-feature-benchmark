import type { RunSummary } from '../../../results/passTypes.ts'
import type { DetailsColumn } from './internalsData.ts'
import { countText } from '../../format/numberText.ts'

export type ConditionsGroup = {
  text: string
  technologies: string[]
}

function environmentNotes({ environment }: RunSummary) {
  const notes: string[] = []
  if (!environment.isGcExposed) notes.push('no window.gc, so no heap reading')
  if (!environment.isPreciseMemoryInfo) notes.push('no precise memory info')
  if (environment.isHighlighting) notes.push('render highlighting on, which adds work')
  if (environment.wasHidden) notes.push('the tab was hidden, so the run does not count')
  return notes
}

export function conditionsText(summary: RunSummary) {
  const { app, environment } = summary
  const load = `${countText(app.features)} features, ${countText(app.subscriptions)} hidden subscriptions and ${countText(app.sideEffects)} side effects around the board`
  return [`${load}, in a React ${environment.buildMode} build`, ...environmentNotes(summary)].join(
    '; ',
  )
}

export function conditionsGroups(columns: readonly DetailsColumn[]): ConditionsGroup[] {
  const groups = new Map<string, string[]>()
  for (const { technology, summary } of columns) {
    const text = conditionsText(summary)
    const members = groups.get(text)
    if (members === undefined) groups.set(text, [technology])
    else members.push(technology)
  }
  return [...groups].map(([text, technologies]) => ({ text, technologies }))
}
