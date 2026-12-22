import { headroomLoadLimits } from '../../../analysis/headroom.ts'
import { MarkLineSample } from '../../charts/DotSample.tsx'
import { bandRooms, roomRatioText } from '../../data/headroomBands.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { percentText } from '../../format/numberText.ts'
import { Unbroken } from '../../sections/blocks/Unbroken.tsx'
import { HeadroomBands } from '../diagrams/HeadroomBands.tsx'
import { emulatedCpuSlowdown, endLoadWindowSeconds } from '../facts/harnessFacts.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import { Callout, MethodSection, Prose } from '../prose.tsx'
import { FactorSymbol } from '../../sections/heatmap/FactorSymbol.tsx'
import { headroomLimitLines } from '../../sections/metricCharts/headroomLines.ts'
import { ReadAs } from '../../ui/FormulaText.tsx'
import { TextLink } from '../../ui/TextLink.tsx'

const anchors = methodologyAnchors

const uncertainExample = { lowestLoad: 29, highestLoad: 36 } as const

const { large, medium } = headroomLoadLimits

const lowestText = percentText(uncertainExample.lowestLoad)

const highestText = percentText(uncertainExample.highestLoad)

const lineText = percentText(large)

const mediumLine = headroomLimitLines.lines.find(({ value }) => value === medium)?.label

export function HeadroomSection() {
  return (
    <MethodSection
      section={methodologySections.headroom}
      takeaway={`How much of the main thread a library leaves free in the last ${endLoadWindowSeconds} s of the ramp, where the stream is densest.`}
    >
      <HeadroomBands uncertain={uncertainExample} />
      <Prose>
        <p>
          A headroom band comes from the end load: the{' '}
          <TextLink href={`#${anchors.mainThreadLoad}`}>main-thread load</TextLink> over those
          seconds, median of the counted runs. Lost events, or every run timing out, put a library
          in the Saturated band ({bandRooms.saturated}) whatever the load. Best and worst runs in
          different bands make the band uncertain:{' '}
          <ReadAs
            text={`runs from ${lowestText} to ${highestText} fall on both sides of the ${lineText} line`}
          >
            <Unbroken>
              {lowestText} <strong>├──┼──┤</strong> {highestText}
            </Unbroken>{' '}
            <Unbroken>crosses {lineText}</Unbroken>
          </ReadAs>
          .
        </p>
        <p>
          On the results page the headroom lines appear in two places: as dotted lines across the
          Main-thread load chart in{' '}
          <TextLink href={`${import.meta.env.BASE_URL}#${resultsSections.keyMetrics.id}`}>
            {resultsSections.keyMetrics.title}
          </TextLink>{' '}
          (on a narrow screen, its <FactorSymbol factor="load" /> tab), and on the strips of the
          Main-thread load block in{' '}
          <TextLink href={`${import.meta.env.BASE_URL}#${resultsSections.userScaling.id}`}>
            {resultsSections.userScaling.title}
          </TextLink>
          .
        </p>
        <p>
          On the {resultsSections.keyMetrics.title} chart each line prints its load and the room
          under it:{' '}
          <Unbroken>
            <MarkLineSample /> <strong>{mediumLine}</strong>
          </Unbroken>{' '}
          means that a column of filled dots under it has room {roomRatioText(medium)} or more. A
          line that crosses the rings of a column lies between its median and its highest run, so
          the band is uncertain; the lowest run is not drawn; the Table lists it. The chart draws
          load alone: a library that lost events has {bandRooms.saturated} whatever line its column
          stays under, and the Lost events chart shows how many it lost.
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
