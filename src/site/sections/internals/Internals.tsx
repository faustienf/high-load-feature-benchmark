import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { AppUpdates } from './AppUpdates.tsx'
import type { ScaleColumns } from './internalsData.ts'
import { detailsByScale } from './internalsData.ts'
import { InternalsBlock } from './InternalsBlock.tsx'
import { LongestWait } from './LongestWait.tsx'
import { MemoryAfterMount } from './MemoryAfterMount.tsx'
import { RenderCheck } from './RenderCheck.tsx'
import { RunConditions } from './RunConditions.tsx'
import { SideEffectsCheck } from './SideEffectsCheck.tsx'
import { UiCheck } from './UiCheck.tsx'
import { WorkPerEvent } from './WorkPerEvent.tsx'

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
      <InternalsBlock
        title="Work per event"
        lead={
          <>
            Calls of each derived value next to{' '}
            <MethodLink to="render-counting">the reference</MethodLink>, in{' '}
            <MethodLink to="details-run">the median run of each cell</MethodLink>.
          </>
        }
      >
        <WorkPerEvent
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
      </InternalsBlock>
      <AppUpdates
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
      <MemoryAfterMount grid={grid} visibleTechnologies={visibleTechnologies} palette={palette} />
      <InternalsBlock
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
          <UiCheck shown={shown} palette={palette} />
          <SideEffectsCheck shown={shown} palette={palette} />
        </div>
      </InternalsBlock>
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
        <div className="space-y-3">
          <EmptyState title="No run details for the libraries shown">
            This scenario saved no per-run details for the selected libraries.
          </EmptyState>
          <MemoryAfterMount
            grid={grid}
            visibleTechnologies={visibleTechnologies}
            palette={palette}
          />
        </div>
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
