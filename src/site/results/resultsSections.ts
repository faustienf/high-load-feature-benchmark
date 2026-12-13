import { blockSeconds } from '../../analysis/scoreboard.ts'
import { panelFrames, panelTintAt } from '../ui/panelTint.ts'

export type ResultsSectionEntry = {
  id: string
  title: string
  summary: string
}

export const resultsSections = {
  glance: {
    id: 'glance',
    title: 'At a glance',
    summary: 'Score per library and app scale',
  },
  heatmap: {
    id: 'heatmap',
    title: 'Score heatmap',
    summary: `The ${blockSeconds}-second blocks behind each Score`,
  },
  factorProfile: {
    id: 'factor-profile',
    title: 'Factor profile',
    summary: 'Score per factor, one hexagon per library',
  },
  keyMetrics: {
    id: 'key-metrics',
    title: 'Key metrics',
    summary: 'One chart per Score factor as the app grows; mount and event time also as growth',
  },
  usersCount: {
    id: 'users-count',
    title: 'User count',
    summary: 'Costs as the board holds more users',
  },
  perSecond: {
    id: 'per-second',
    title: 'Per second',
    summary: 'Inside one run, second by second',
  },
  internals: {
    id: 'internals',
    title: 'Internals',
    summary:
      'Work per event, feature updates, longest wait and memory at every app scale, then checks',
  },
  libraries: {
    id: 'libraries',
    title: 'Libraries',
    summary: 'Package versions, then the tools and notes of each port',
  },
  footer: {
    id: 'results-footer',
    title: 'About the data',
    summary: 'Dataset facts and the raw files to download',
  },
} as const satisfies Readonly<Record<string, ResultsSectionEntry>>

export const sectionOrder: readonly ResultsSectionEntry[] = [
  resultsSections.glance,
  resultsSections.heatmap,
  resultsSections.factorProfile,
  resultsSections.keyMetrics,
  resultsSections.usersCount,
  resultsSections.perSecond,
  resultsSections.internals,
  resultsSections.libraries,
  resultsSections.footer,
]

export function sectionPosition(id: string) {
  return sectionOrder.findIndex((section) => section.id === id)
}

export function resultsSectionLook(id: string) {
  const position = sectionPosition(id)
  const tint = panelTintAt(position)
  return { tint, mark: String(position + 1), text: panelFrames[tint].mark }
}
