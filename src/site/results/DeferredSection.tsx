import { useEffect, useSyncExternalStore } from 'react'
import type { SectionProps } from '../sections/sectionProps.ts'
import { LoadBoundary } from '../ui/LoadBoundary.tsx'
import { useIsNearViewport } from '../ui/useIsNearViewport.ts'
import type { LazySection } from './lazySections.ts'
import { subscribeSectionLoads } from './lazySections.ts'
import { useIsSectionRequested } from './sectionNavigation.ts'
import { ResultsSection } from './ResultsSection.tsx'
import { SectionPlaceholder } from './StatusPanels.tsx'

type DeferredSectionProps = {
  entry: LazySection
  props: SectionProps
}

function useSectionLoad(entry: LazySection, isWanted: boolean) {
  const load = useSyncExternalStore(subscribeSectionLoads, entry.current, entry.current)

  useEffect(() => {
    if (isWanted) entry.load().catch(() => undefined)
  }, [entry, isWanted])

  return load
}

function SectionLoadFailure({ entry }: { entry: LazySection }) {
  const { id, title } = entry.section
  return (
    <ResultsSection id={id} title={title}>
      <p role="alert" className="text-sm text-ink-muted">
        This section did not load. Reload the page to try again.
      </p>
    </ResultsSection>
  )
}

function SectionBody({ entry, props, isWanted }: DeferredSectionProps & { isWanted: boolean }) {
  const load = useSectionLoad(entry, isWanted)
  if (load.status === 'failed') return <SectionLoadFailure entry={entry} />
  if (load.status !== 'ready') {
    return <SectionPlaceholder id={entry.section.id} title={entry.section.title} />
  }
  const { Component } = load
  return (
    <LoadBoundary fallback={<SectionLoadFailure entry={entry} />}>
      <Component {...props} />
    </LoadBoundary>
  )
}

export function LoadedSection({ entry, props }: DeferredSectionProps) {
  return <SectionBody entry={entry} props={props} isWanted />
}

export function DeferredSection({ entry, props }: DeferredSectionProps) {
  const { slot, isNear } = useIsNearViewport<HTMLDivElement>()
  const isRequested = useIsSectionRequested(entry.section.id)
  return (
    <div ref={slot}>
      <SectionBody entry={entry} props={props} isWanted={isNear || isRequested} />
    </div>
  )
}
