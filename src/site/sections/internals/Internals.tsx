import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { ResultsBlock } from '../blocks/ResultsBlock.tsx'
import { RunConditions } from '../blocks/RunConditions.tsx'
import type { ScaleColumns } from '../blocks/scaleDetails.ts'
import { detailsByScale } from '../blocks/scaleDetails.ts'
import { FeatureEvents } from './FeatureEvents.tsx'
import { LongestWait } from './LongestWait.tsx'
import { RenderCheck } from './RenderCheck.tsx'
import { SideEffectsCheck } from './SideEffectsCheck.tsx'
import { ViewsCheck } from './ViewsCheck.tsx'

const { id, title } = resultsSections.internals

type BlocksProps = SectionProps & {
  grid: StatsByScale
  shown: readonly ScaleColumns[]
  measured: readonly ScaleColumns[]
}

function InternalsBlocks({
  grid,
  shown,
  measured,
  palette,
  data,
  visibleTechnologies,
}: BlocksProps) {
  return (
    <div className="space-y-3">
      <FeatureEvents
        grid={grid}
        visibleTechnologies={visibleTechnologies}
        palette={palette}
        measured={measured}
      />
      <LongestWait
        shown={shown}
        measured={measured}
        scales={data.scales}
        visibleTechnologies={visibleTechnologies}
        palette={palette}
        results={data.results}
      />
      <ResultsBlock
        title="Checks"
        lead={
          <>
            For the same delivered events, every library must make the same{' '}
            <MethodLink to="render-counting">renders</MethodLink>, show the same{' '}
            <MethodLink to="correctness-checks">views</MethodLink> and run the same{' '}
            <MethodLink to="side-effects">side effects</MethodLink>.
          </>
        }
      >
        <div className="space-y-2">
          <RenderCheck shown={shown} palette={palette} />
          <ViewsCheck shown={shown} palette={palette} />
          <SideEffectsCheck shown={shown} palette={palette} />
        </div>
      </ResultsBlock>
    </div>
  )
}

function sectionLead(isMultiScale: boolean, onlyScale: number | undefined) {
  return isMultiScale
    ? 'What each library did inside a run, every app scale side by side.'
    : `What each library did inside a run at app scale ${onlyScale ?? 1}, the only one measured.`
}

export function Internals(props: SectionProps) {
  const { data, visibleTechnologies, palette, cpuControl } = props
  const grid = buildStatsByScale(data.results, data.technologies)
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
        <InternalsBlocks {...props} grid={grid} shown={shown} measured={measured} />
      </div>
    </ResultsSection>
  )
}
