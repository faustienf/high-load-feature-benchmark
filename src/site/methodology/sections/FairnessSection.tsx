import type { ReactNode } from 'react'
import { eventTypes } from '../../../core/types.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import { MethodSection, Prose } from '../prose.tsx'
import { TextLink } from '../../ui/TextLink.tsx'
import { Code } from '../../ui/Code.tsx'

const anchors = methodologyAnchors

type Rule = { name: string; body: ReactNode }

const rules: readonly Rule[] = [
  {
    name: 'Same input',
    body: `One schedule and initial state, copied per store; a thin adapter applies all ${eventTypes.length} event types like the reference reducer.`,
  },
  {
    name: 'Same output',
    body: (
      <>
        The same views, <TextLink href={`#${anchors.correctness}`}>checked</TextLink>. No
        virtualization: every card and hidden component stays mounted.
      </>
    ),
  },
  {
    name: 'Same structure',
    body: (
      <>
        One board module; each feature its own unit (atoms, a store, an actor or a query key). A
        one-store library like <LibraryName technology="redux" /> keeps a slice per feature and pays
        for the fan-out.
      </>
    ),
  },
  {
    name: 'The library’s own memoization',
    body: (
      <>
        Ports memoize only with tools the library itself exports, and third-party or hand-written
        memoization is not used. A comparator passed to those tools is the library’s own; where its
        packages export none, it is the benchmark’s one shallow comparator,{' '}
        <Code>shallowEqual</Code>, which compares items or own keys with <Code>Object.is</Code>.
        Only the legacy pass gave the Jotai and Nano Stores tools a generic deep-equal function. The
        tools go wherever they apply (TanStack Query: <Code>select</Code> per query), and selectors
        memoized on fixed inputs get a middle layer that keeps the visible list stable. The legacy
        TanStack Query port does not narrow <Code>select</Code> per query, so its{' '}
        <TextLink href={`#${anchors.recomputes}`}>recomputes</TextLink> are an upper bound.
      </>
    ),
  },
  {
    name: 'Shared derived logic',
    body: (
      <>
        The same counted functions; inputs needed only sometimes are getters, so dependency tracking
        can skip work, which shows in{' '}
        <TextLink href={`#${anchors.recomputes}`}>recomputes</TextLink>.
      </>
    ),
  },
  {
    name: 'Memoized lists',
    body: 'Cards, rows and hidden components get stable props, so list re-renders are not charged to the library.',
  },
  {
    name: 'Side effects by contract',
    body: 'Once per finished request of the feature, through whatever the library offers.',
  },
  {
    name: 'Visible deferred work',
    body: 'Notifications sent in a later task are wrapped, timed and credited to their event.',
  },
  {
    name: 'Setup inside the mount',
    body: 'Stores and atoms are created on mount, not module load, so they count in mount time.',
  },
  {
    name: 'One build for all',
    body: 'Production mode, the same React and React Compiler settings, versions recorded per pass.',
  },
]

export function FairnessSection() {
  return (
    <MethodSection
      section={methodologySections.fairness}
      takeaway="The same work and the same views for everyone, each library written the way its authors recommend."
    >
      <ol className="space-y-4 md:columns-2 md:space-y-0 md:gap-x-8">
        {rules.map((rule, index) => (
          <li
            key={rule.name}
            className="grid break-inside-avoid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-1 text-sm leading-6 md:pb-4"
          >
            <span aria-hidden="true" className="text-xs leading-6 font-bold text-ink-muted">
              {String(index + 1).padStart(2, '0')}
            </span>
            <div>
              <p className="font-bold">{rule.name}</p>
              <p className="text-pretty">{rule.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <Prose>
        <p>
          Versions and notes:{' '}
          <TextLink href={`${import.meta.env.BASE_URL}#${resultsSections.libraries.id}`}>
            {resultsSections.libraries.title}
          </TextLink>{' '}
          on the results page.
        </p>
      </Prose>
    </MethodSection>
  )
}
