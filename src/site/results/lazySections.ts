import type { ComponentType } from 'react'
import type { SectionProps } from '../sections/sectionProps.ts'
import { createExternalStore } from '../state/externalStore.ts'
import type { ResultsSection } from './resultsSections.ts'
import { resultsSections, sectionPosition } from './resultsSections.ts'

type SectionComponent = ComponentType<SectionProps>

export type SectionLoad =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; Component: SectionComponent }
  | { status: 'failed' }

export type LazySection = {
  section: ResultsSection
  load: () => Promise<SectionComponent>
  current: () => SectionLoad
}

const idle: SectionLoad = { status: 'idle' }

const loadChanges = createExternalStore(0)

export const subscribeSectionLoads = loadChanges.subscribe

function lazySection(section: ResultsSection, load: () => Promise<SectionComponent>): LazySection {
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

export const keyMetricsSection = lazySection(resultsSections.keyMetrics, () =>
  import('../sections/keyMetrics/KeyMetrics.tsx').then((module) => module.KeyMetrics),
)

export const deferredSections: readonly LazySection[] = [
  lazySection(resultsSections.headroom, () =>
    import('../sections/headroom/Headroom.tsx').then((module) => module.Headroom),
  ),
  lazySection(resultsSections.scaling, () =>
    import('../sections/scaling/Scaling.tsx').then((module) => module.Scaling),
  ),
  lazySection(resultsSections.usersCount, () =>
    import('../sections/usersCount/UsersCount.tsx').then((module) => module.UsersCount),
  ),
  lazySection(resultsSections.perSecond, () =>
    import('../sections/perSecond/PerSecond.tsx').then((module) => module.PerSecond),
  ),
  lazySection(resultsSections.internals, () =>
    import('../sections/internals/Internals.tsx').then((module) => module.Internals),
  ),
  lazySection(resultsSections.libraries, () =>
    import('../sections/libraries/Libraries.tsx').then((module) => module.Libraries),
  ),
  lazySection(resultsSections.footer, () =>
    import('../sections/footer/ResultsFooter.tsx').then((module) => module.ResultsFooter),
  ),
]

const lazySectionsInOrder = [scoreHeatmapSection, keyMetricsSection, ...deferredSections]

export function preloadLazySections() {
  void scoreHeatmapSection.load()
  void keyMetricsSection.load()
}

export async function loadSectionsThrough(id: string) {
  const position = sectionPosition(id)
  const needed = lazySectionsInOrder.filter(
    ({ section }) => sectionPosition(section.id) <= position,
  )
  await Promise.all(needed.map((entry) => entry.load()))
}
