import { defaultRepeats, maxRepeats } from '../../../core/scenario.ts'
import { PassFigure } from '../data/PassFigure.tsx'
import { evenRuns, oddRuns } from '../data/exampleRuns.ts'
import { everyCpu } from '../data/passData.ts'
import { DetailsRunExample, MedianExample } from '../diagrams/ExampleRuns.tsx'
import { RunSpread } from '../diagrams/RunSpread.tsx'
import { emulatedCpuSlowdown } from '../facts/harnessFacts.ts'
import { methodologyAnchors, methodologySections } from '../methodologySections.ts'
import { Callout, KeyFact, KeyFacts, MethodSection, Prose, SubSection } from '../prose.tsx'
import { TextLink } from '../../ui/TextLink.tsx'

const anchors = methodologyAnchors

export function RepeatsSection() {
  return (
    <MethodSection
      section={methodologySections.repeats}
      takeaway={`Numbers are the medians of the counted runs, ${defaultRepeats} runs per cell, and the details run of each cell keeps the per-second detail. Timings move between runs; counts do not.`}
    >
      <KeyFacts label="How runs become numbers">
        <KeyFact term="Runs">
          {defaultRepeats} per cell (one library at one scale), up to {maxRepeats} on request. Every
          second repeat runs in reverse order, so machine drift does not always hit the same library
          first.
        </KeyFact>
        <KeyFact term="Median">
          Of the counted runs: <MedianExample runs={oddRuns} />; with an even count,{' '}
          <MedianExample runs={evenRuns} />, the mean of the middle two. The spread runs from
          fastest to slowest.
        </KeyFact>
        <KeyFact term="Not counted">
          Runs whose tab went to the background: browsers slow those.
        </KeyFact>
      </KeyFacts>

      <SubSection id={anchors.detailsRun} title="The details run">
        <Prose>
          <p>
            One run per cell keeps per-second samples and the full summary: the one with the median
            event time, <DetailsRunExample runs={oddRuns} />, or the slower middle one of an even
            count, <DetailsRunExample runs={evenRuns} />. The load and UI latency of each heatmap
            block, renders and recomputes come from it, so block load and latency have no spread;
            counts are the same in any run that delivered every event.
          </p>
        </Prose>
      </SubSection>

      <SubSection id={anchors.noise} title="How far numbers move">
        <div id={anchors.runSpread}>
          <PassFigure
            pickCpus={everyCpu}
            placeholderClass="min-h-[45rem] min-[30rem]:min-h-[42.5rem] min-[35rem]:min-h-[39.5rem] sm:min-h-[31.5rem]"
          >
            {(shown) => (
              <RunSpread
                scenarios={shown.scenarios}
                palette={shown.palette}
                technologies={shown.technologies}
                cpuOptions={shown.cpuOptions}
              />
            )}
          </PassFigure>
        </div>
        <Prose>
          <p>
            Sessions move too: with the original harness the median cell moved about 9%, 28% at
            most, between two production passes eight hours apart. Why first runs were faster at CPU
            ×{emulatedCpuSlowdown} was never found.
          </p>
        </Prose>
        <Callout title="Read small gaps as hypotheses">
          <p>
            A gap smaller than the run-to-run spread is not a finding.{' '}
            <TextLink href={`#${anchors.renderCounting}`}>Renders and recomputes</TextLink> do not
            move: they are the firmest evidence.
          </p>
        </Callout>
      </SubSection>
    </MethodSection>
  )
}
