import type { ReactNode } from 'react'
import { defaultScenario } from '../../../core/scenario.ts'
import { emulatedCpuSlowdown } from '../facts/harnessFacts.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import { MethodSection } from '../prose.tsx'
import { TextLink } from '../../ui/TextLink.tsx'

const anchors = methodologyAnchors

type Limitation = { name: string; body: ReactNode }

const limitations: readonly Limitation[] = [
  {
    name: 'A stress test',
    body: `A peak of ${defaultScenario.endScoreRate} score events a second, on top of the other board events and the feature events, is far denser than the traffic of most products.`,
  },
  {
    name: 'One machine, one browser',
    body: 'Desktop Chrome on one laptop; other engines, phones and heat may reorder libraries.',
  },
  {
    name: 'Main-thread load is a lower bound',
    body: (
      <>
        It counts only the <TextLink href={`#${anchors.mainThreadLoad}`}>event windows</TextLink>.
      </>
    ),
  },
  {
    name: `CPU ×${emulatedCpuSlowdown} is emulated`,
    body: 'Fast caches and memory stay, and the page cannot verify it was on.',
  },
  {
    name: 'Coarse timers',
    body: 'Derive time is approximate; short event times are averages of many readings.',
  },
  {
    name: 'Block load and UI latency: one run',
    body: (
      <>
        Each heatmap block takes them from the{' '}
        <TextLink href={`#${anchors.detailsRun}`}>details run</TextLink> alone, so they have no
        spread.
      </>
    ),
  },
  {
    name: 'The Score saturates',
    body: (
      <>
        Far past the last anchor, libraries look alike (
        <TextLink href={`#${anchors.scoreCaveats}`}>caveats</TextLink>).
      </>
    ),
  },
  {
    name: 'Instrumentation in the windows',
    body: 'Render tracking costs all the same; timing derived values costs more for heavier recomputers.',
  },
  {
    name: 'A plain board',
    body: 'Heavier cards would shrink the store’s share of time, and the gaps.',
  },
  {
    name: 'Deferred work must be declared',
    body: (
      <>
        Unwrapped later-task rendering looks faster; the{' '}
        <TextLink href={`#${anchors.countGate}`}>count gate</TextLink> catches it.
      </>
    ),
  },
]

export function LimitationsSection() {
  return (
    <MethodSection
      section={methodologySections.limitations}
      takeaway="A stress test on one machine: compare the cost per event and the shape of the curves, not absolute numbers."
    >
      <dl className="space-y-4 text-sm leading-6 md:columns-2 md:space-y-0 md:gap-x-8">
        {limitations.map((limitation) => (
          <div
            key={limitation.name}
            className="break-inside-avoid border-l-2 border-warn/50 pl-3 md:mb-4"
          >
            <dt className="font-bold">{limitation.name}</dt>
            <dd className="text-pretty">{limitation.body}</dd>
          </div>
        ))}
      </dl>
    </MethodSection>
  )
}
