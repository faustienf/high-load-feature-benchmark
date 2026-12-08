import { maxScale } from '../../../core/scenario.ts'
import { StoreDiagram } from '../diagrams/StoreDiagram.tsx'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import { KeyFact, KeyFacts, MethodSection } from '../prose.tsx'
import { TextLink } from '../../ui/TextLink.tsx'

const anchors = methodologyAnchors

export function PurposeSection() {
  return (
    <MethodSection
      section={methodologySections.purpose}
      takeaway="In isolation every library is fast. This benchmark measures what a shared store costs: a frequent update on one screen has to get past thousands of subscribers and derived values that do not care about it."
    >
      <StoreDiagram />
      <KeyFacts label="What is compared">
        <KeyFact term="Same for all">
          Board, app, events, their order and the exact views to render, which are{' '}
          <TextLink href={`#${anchors.correctness}`}>checked</TextLink>.
        </KeyFact>
        <KeyFact term="What differs">
          How a library keeps state, notifies subscribers and recomputes derived values.
        </KeyFact>
        <KeyFact term="What grows">
          Only the app, over{' '}
          <TextLink href={`#${anchors.appScales}`}>scales 1 to {maxScale}</TextLink>. A flat cost
          per board event means the board is kept apart; a climbing one means it pays for
          subscribers elsewhere.
        </KeyFact>
        <KeyFact term="Not measured">
          React itself (same components and build), bundle size, API comfort, devtools, ecosystem,
          real traffic (
          <TextLink href={`#${methodologySections.limitations.id}`}>limitations</TextLink>
          ).
        </KeyFact>
      </KeyFacts>
    </MethodSection>
  )
}
