import { blockSeconds } from '../../analysis/scoreboard.ts'

export type ResultsSection = {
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
  keyMetrics: {
    id: 'key-metrics',
    title: 'Key metrics',
    summary: 'Event time, load, latency and mount as the app grows',
  },
  headroom: {
    id: 'headroom',
    title: 'Headroom',
    summary: 'Main-thread room left at the end of the ramp',
  },
  scaling: {
    id: 'scaling',
    title: 'Scaling',
    summary: 'More costs by app scale',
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
    summary: 'Renders, recomputes and work per event',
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
} as const satisfies Readonly<Record<string, ResultsSection>>

export const sectionOrder: readonly ResultsSection[] = [
  resultsSections.glance,
  resultsSections.heatmap,
  resultsSections.keyMetrics,
  resultsSections.headroom,
  resultsSections.scaling,
  resultsSections.usersCount,
  resultsSections.perSecond,
  resultsSections.internals,
  resultsSections.libraries,
  resultsSections.footer,
]

export function sectionPosition(id: string) {
  return sectionOrder.findIndex((section) => section.id === id)
}
