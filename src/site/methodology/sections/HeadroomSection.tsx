import { HeadroomBands } from '../diagrams/HeadroomBands.tsx'
import { emulatedCpuSlowdown, endLoadWindowSeconds } from '../facts/harnessFacts.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import { Callout, MethodSection, Prose } from '../prose.tsx'
import { TextLink } from '../../ui/TextLink.tsx'

const anchors = methodologyAnchors

const uncertainExample = { lowestLoad: 29, highestLoad: 36 } as const

export function HeadroomSection() {
  return (
    <MethodSection
      section={methodologySections.headroom}
      takeaway={`How much of the main thread a library leaves free in the last ${endLoadWindowSeconds} s of the ramp, where the stream is densest.`}
    >
      <HeadroomBands uncertain={uncertainExample} />
      <Prose>
        <p>
          The band comes from the median{' '}
          <TextLink href={`#${anchors.mainThreadLoad}`}>main-thread load</TextLink> over those
          seconds; a median delivered share under 100%, or every run timing out, makes it saturated.
          Best and worst runs in different bands mark it uncertain. Growth beside the bands is event
          time at the largest scale divided by event time at the smallest.
        </p>
      </Prose>
      <Callout tone="caveat" title="Room for the measured work only">
        <p>
          Full-speed headroom does not predict a slower device: in the original CPU ×
          {emulatedCpuSlowdown} pass, queues grew from the first seconds while load read around
          half. A band is room left by the measured work, not a promise a page fits.
        </p>
      </Callout>
    </MethodSection>
  )
}
