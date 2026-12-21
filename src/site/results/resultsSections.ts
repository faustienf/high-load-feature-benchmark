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
    summary:
      'One chart per Score factor as the app grows; mount time and event time also as growth',
  },
  userScaling: {
    id: 'user-scaling',
    title: 'User scaling',
    summary: 'Main-thread load and event time at every user count',
  },
  memory: {
    id: 'memory',
    title: 'Memory',
    summary: 'Heap per component at every app scale',
  },
  recomputes: {
    id: 'recomputes',
    title: 'Recomputes',
    summary: 'Recomputes per board event next to the reference at every app scale',
  },
  internals: {
    id: 'internals',
    title: 'Internals',
    summary: 'Feature events and longest wait at every app scale, then checks',
  },
  libraries: {
    id: 'libraries',
    title: 'Libraries',
    summary: 'Package versions, then the tools and notes of each port',
  },
  aboutData: {
    id: 'about-the-data',
    title: 'About the data',
    summary: 'Dataset facts and the raw files to download',
  },
} as const satisfies Readonly<Record<string, ResultsSectionEntry>>

export const sectionOrder: readonly ResultsSectionEntry[] = [
  resultsSections.glance,
  resultsSections.heatmap,
  resultsSections.factorProfile,
  resultsSections.keyMetrics,
  resultsSections.userScaling,
  resultsSections.memory,
  resultsSections.recomputes,
  resultsSections.internals,
  resultsSections.libraries,
  resultsSections.aboutData,
]

export function sectionPosition(id: string) {
  return sectionOrder.findIndex((section) => section.id === id)
}

export function resultsSectionLook(id: string) {
  const position = sectionPosition(id)
  const tint = panelTintAt(position)
  return { tint, mark: String(position + 1), text: panelFrames[tint].mark }
}
