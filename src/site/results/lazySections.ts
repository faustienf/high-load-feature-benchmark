import type { ComponentType } from 'react'
import type { SectionProps } from '../sections/sectionProps.ts'
import { createExternalStore } from '../state/externalStore.ts'
import type { ResultsSectionEntry } from './resultsSections.ts'
import { resultsSections, sectionPosition } from './resultsSections.ts'

type SectionComponent = ComponentType<SectionProps>

export type SectionLoad =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; Component: SectionComponent }
  | { status: 'failed' }

export type LazySection = {
  section: ResultsSectionEntry
  load: () => Promise<SectionComponent>
  current: () => SectionLoad
}

const idle: SectionLoad = { status: 'idle' }

const loadChanges = createExternalStore(0)

export const subscribeSectionLoads = loadChanges.subscribe

function lazySection(
  section: ResultsSectionEntry,
  load: () => Promise<SectionComponent>,
): LazySection {
  let state = idle
  let pending: Promise<SectionComponent> | null = null

  function settle(next: SectionLoad) {
    state = next
    loadChanges.set(loadChanges.getSnapshot() + 1)
  }

  return {
    section,
    current: () => state,
    load: () => {
      pending ??= load().then(
        (Component) => {
          settle({ status: 'ready', Component })
          return Component
        },
        (error: unknown) => {
          pending = null
          settle({ status: 'failed' })
          throw error
        },
      )
      if (state.status === 'idle' || state.status === 'failed') settle({ status: 'loading' })
      return pending
    },
  }
}

export const scoreHeatmapSection = lazySection(resultsSections.heatmap, () =>
  import('../sections/heatmap/ScoreHeatmap.tsx').then((module) => module.ScoreHeatmap),
)

export const factorProfileSection = lazySection(resultsSections.factorProfile, () =>
  import('../sections/factorProfile/FactorProfile.tsx').then((module) => module.FactorProfile),
)

export const keyMetricsSection = lazySection(resultsSections.keyMetrics, () =>
  import('../sections/keyMetrics/KeyMetrics.tsx').then((module) => module.KeyMetrics),
)

export const deferredSections: readonly LazySection[] = [
  lazySection(resultsSections.userScaling, () =>
    import('../sections/userScaling/UserScaling.tsx').then((module) => module.UserScaling),
  ),
  lazySection(resultsSections.memory, () =>
    import('../sections/memory/Memory.tsx').then((module) => module.Memory),
  ),
  lazySection(resultsSections.recomputes, () =>
    import('../sections/recomputes/Recomputes.tsx').then((module) => module.Recomputes),
  ),
  lazySection(resultsSections.internals, () =>
    import('../sections/internals/Internals.tsx').then((module) => module.Internals),
  ),
  lazySection(resultsSections.libraries, () =>
    import('../sections/libraries/Libraries.tsx').then((module) => module.Libraries),
  ),
  lazySection(resultsSections.aboutData, () =>
    import('../sections/aboutData/AboutTheData.tsx').then((module) => module.AboutTheData),
  ),
]

const lazySectionsInOrder = [
  scoreHeatmapSection,
  factorProfileSection,
  keyMetricsSection,
  ...deferredSections,
]

export function preloadLazySections() {
  void scoreHeatmapSection.load()
  void factorProfileSection.load()
  void keyMetricsSection.load()
}

export async function loadSectionsThrough(id: string) {
  const position = sectionPosition(id)
  const needed = lazySectionsInOrder.filter(
    ({ section }) => sectionPosition(section.id) <= position,
  )
  await Promise.all(needed.map((entry) => entry.load()))
}
