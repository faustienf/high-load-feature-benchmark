import { ResultsSection } from '../../results/ResultsSection.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import { RunConditions } from '../blocks/RunConditions.tsx'
import { detailsByScale } from '../blocks/scaleDetails.ts'
import { RecomputesPerBoardEvent } from './RecomputesPerBoardEvent.tsx'

const { id, title } = resultsSections.recomputes

function sectionLead(isMultiScale: boolean, onlyScale: number | undefined) {
  return isMultiScale
    ? 'How often each library recomputed its derived values, every app scale side by side.'
    : `How often each library recomputed its derived values at app scale ${onlyScale ?? 1}, the only one measured.`
}

export function Recomputes({ data, visibleTechnologies, palette, cpuControl }: SectionProps) {
  const shown = detailsByScale(data.results, data.scales, visibleTechnologies)
  const measured = detailsByScale(data.results, data.scales, data.technologies)
  const lead = sectionLead(data.scales.length > 1, data.scales[0])

  if (shown.length === 0) {
    return (
      <ResultsSection id={id} title={title} lead={lead} actions={cpuControl}>
        <EmptyState title="No details runs for the libraries shown">
          This scenario saved no details run for the libraries shown.
        </EmptyState>
      </ResultsSection>
    )
  }

  return (
    <ResultsSection id={id} title={title} lead={lead} actions={cpuControl}>
      <div className="space-y-3">
        <RunConditions shown={shown} scales={data.scales} palette={palette} />
        <ResultsBlock
          title="Recomputes per board event"
          lead={
            <>
              Recomputes of each derived value next to{' '}
              <MethodLink to="render-counting">the reference count</MethodLink>, in{' '}
              <MethodLink to="details-run">the details run of each cell</MethodLink>.
            </>
          }
        >
          <RecomputesPerBoardEvent
            shown={shown}
            measured={measured}
            results={data.results}
            scales={data.scales}
            visibleTechnologies={visibleTechnologies}
            technologies={data.technologies}
            palette={palette}
            passId={data.pass.id}
            scenario={data.scenario}
          />
        </ResultsBlock>
      </div>
    </ResultsSection>
  )
}
