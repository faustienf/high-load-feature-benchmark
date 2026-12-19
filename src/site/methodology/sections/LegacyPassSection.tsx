import { lazy, Suspense } from 'react'
import { LoadBoundary } from '../../ui/LoadBoundary.tsx'
import { useIsNearViewport } from '../../ui/useIsNearViewport.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import { Callout, MethodSection, Prose } from '../prose.tsx'
import { TextLink } from '../../ui/TextLink.tsx'

const PassRecord = lazy(() => import('../PassRecord.tsx'))

const anchors = methodologyAnchors

function RecordPlaceholder({ text }: { text: string }) {
  return (
    <p className="grid min-h-48 place-items-center rounded-sm border border-dashed border-line-strong text-sm text-ink-muted">
      {text}
    </p>
  )
}

export function LegacyPassSection() {
  const { slot, isNear } = useIsNearViewport<HTMLDivElement>()
  return (
    <MethodSection
      section={methodologySections.legacyPass}
      takeaway="Today’s numbers come from the original proof-of-concept harness. Compare libraries within one pass, never numbers across passes."
    >
      <Prose>
        <p>
          It ran inside a larger host app whose code kept running in the background: a production
          build in desktop Chrome with garbage collection and precise memory exposed, on one laptop.
          Scenario, app and metric definitions match this page; the host, build tool, React version
          and implementations will differ in this repository’s passes, so numbers do not carry over.
        </p>
      </Prose>
      <Callout tone="caveat">
        <p>
          The legacy runs went through the{' '}
          <TextLink href={`#${anchors.correctness}`}>correctness checks</TextLink> but predate the{' '}
          <TextLink href={`#${anchors.countGate}`}>count gate</TextLink>.
        </p>
      </Callout>
      <div ref={slot}>
        {isNear ? (
          <LoadBoundary fallback={<RecordPlaceholder text="The pass list did not load." />}>
            <Suspense fallback={<RecordPlaceholder text="Loading the published passes…" />}>
              <PassRecord />
            </Suspense>
          </LoadBoundary>
        ) : (
          <RecordPlaceholder text="Published passes" />
        )}
      </div>
    </MethodSection>
  )
}
