import { headroomLoadLimits } from '../../../analysis/headroom.ts'
import { roomMultiple } from '../../data/headroomBands.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { HeadroomBands } from '../diagrams/HeadroomBands.tsx'
import { emulatedCpuSlowdown, endLoadWindowSeconds } from '../facts/harnessFacts.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import { Callout, MethodSection, Prose } from '../prose.tsx'
import { FactorSymbol } from '../../sections/heatmap/FactorSymbol.tsx'
import { TextLink } from '../../ui/TextLink.tsx'

const anchors = methodologyAnchors

const uncertainExample = { lowestLoad: 29, highestLoad: 36 } as const

const { medium } = headroomLoadLimits

export function HeadroomSection() {
  return (
    <MethodSection
      section={methodologySections.headroom}
      takeaway={`How much of the main thread a library leaves free in the last ${endLoadWindowSeconds} s of the ramp, where the stream is densest.`}
    >
      <HeadroomBands uncertain={uncertainExample} />
      <Prose>
        <p>
          A band comes from the median{' '}
          <TextLink href={`#${anchors.mainThreadLoad}`}>main-thread load</TextLink> over those
          seconds. A median delivered share under 100%, or every run timing out, makes it saturated
          whatever the load. When the best and worst runs fall in different bands, the band is
          uncertain.
        </p>
        <p>
          On the results page the limits are dashed lines on the Main-thread load chart in{' '}
          <TextLink href={`${import.meta.env.BASE_URL}#${resultsSections.keyMetrics.id}`}>
            {resultsSections.keyMetrics.title}
          </TextLink>{' '}
          (on a narrow screen, its <FactorSymbol factor="load" /> tab), each labelled with the room
          left under it: a point under the ×{roomMultiple(medium)} line has room for at least{' '}
          {roomMultiple(medium)}× the work, and a run range that crosses a line is uncertain. The
          chart draws load alone: a library that lost events is saturated whatever line its point
          sits under, and the section’s Lost events chart shows how many it lost.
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
