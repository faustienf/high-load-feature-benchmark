import { useState } from 'react'
import type { ReactNode } from 'react'
import { detailsAtScale, largestDetailsScale } from '../../../analysis/detailsAtScale.ts'
import { cellAt } from '../../../analysis/scales.ts'
import { detailsRunPosition, scheduleSecondsOf } from '../../../analysis/secondBySecond.ts'
import type { PassScenario } from '../../../results/passTypes.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import type { Palette } from '../../palette/palette.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { MetricTabs } from '../metricCharts/MetricCharts.tsx'
import { filterPeriodSeconds } from './perSecondMetrics.ts'
import { perSecondCharts } from './perSecondView.ts'
import type { PerSecondRun } from './perSecondView.ts'
import type { WholeRunRow } from './WholeRunTable.tsx'
import { WholeRunTable } from './WholeRunTable.tsx'

const { id, title } = resultsSections.perSecond

function leadFor(scenario: PassScenario) {
  const seconds = scheduleSecondsOf(scenario)
  return (
    <>
      Inside one run, second by second. Score events ramp from {scenario.startScoreRate} to{' '}
      {scenario.endScoreRate} per second over {seconds}&nbsp;s and the filter changes every{' '}
      {filterPeriodSeconds}&nbsp;s, so the lines move in steps. Each line is one run per library,{' '}
      <MethodLink to="details-run">the one with the median time per board event</MethodLink>.
      Seconds after {seconds}&nbsp;s are shaded: only runs that fell behind are still catching up
      there.
    </>
  )
}

function runsAt(data: ScenarioData, scale: number) {
  return detailsAtScale(data.results, scale, data.technologies).map(
    ({ technology, details }): PerSecondRun => ({ technology, samples: details.samples }),
  )
}

function wholeRunRows(
  data: ScenarioData,
  scale: number,
  runs: readonly PerSecondRun[],
  palette: Palette,
): WholeRunRow[] {
  return runs.map(({ technology, samples }) => {
    const cell = cellAt(data.results, scale, technology)
    return {
      style: palette.of(technology),
      samples,
      position: cell === null ? null : detailsRunPosition(cell),
    }
  })
}

type ScaleBodyProps = {
  data: ScenarioData
  scale: number
  scaleControl: ReactNode
  visibleTechnologies: readonly string[]
  palette: Palette
}

function ScaleBody({ data, scale, scaleControl, visibleTechnologies, palette }: ScaleBodyProps) {
  const passRuns = runsAt(data, scale)
  const runs = passRuns.filter(({ technology }) => visibleTechnologies.includes(technology))
  if (runs.length === 0) {
    return (
      <div className="space-y-3">
        {scaleControl}
        <p className="grid min-h-50 place-items-center rounded-sm border border-dashed border-line-strong px-4 text-center text-sm text-ink-muted">
          None of the selected libraries has per-second data at scale {scale}.
        </p>
      </div>
    )
  }
  const { view, charts } = perSecondCharts(passRuns, visibleTechnologies, data.scenario, palette)
  return (
    <div className="space-y-3">
      <MetricTabs
        idPrefix="per-second"
        switchLabel="Metric per second"
        charts={charts}
        categories={view.categories}
        defaultIndex={view.lastScheduledIndex}
        hasSideReadout
        aside={scaleControl}
      />
      <Disclosure look="boxed" summary={`Whole run at scale ${scale}`}>
        <div className="space-y-3">
          <p className="max-w-prose text-sm leading-6 text-ink-muted">
            The same runs as the chart. Mean per event is weighted by the events of each second; the
            other figures are the worst second of the run. Run tells which of the counted runs the
            lines show.
          </p>
          <WholeRunTable
            caption={`Whole run at scale ${scale}`}
            rows={wholeRunRows(data, scale, runs, palette)}
            passSamples={passRuns.map(({ samples }) => samples)}
            scheduleSeconds={scheduleSecondsOf(data.scenario)}
          />
        </div>
      </Disclosure>
    </div>
  )
}

function hasDetailsAt(data: ScenarioData, scale: number) {
  return detailsAtScale(data.results, scale, data.technologies).length > 0
}

export function PerSecond({ data, visibleTechnologies, palette, cpuControl }: SectionProps) {
  const [chosenScale, setChosenScale] = useState<number | null>(null)
  const scale =
    chosenScale !== null && hasDetailsAt(data, chosenScale)
      ? chosenScale
      : largestDetailsScale(data.results, data.technologies)
  return (
    <ResultsSection id={id} title={title} lead={leadFor(data.scenario)} actions={cpuControl}>
      {scale === null ? (
        <EmptyState title="No per-second data in this scenario">
          These results were saved without the samples of each second, so only the summaries above
          are available.
        </EmptyState>
      ) : (
        <ScaleBody
          data={data}
          scale={scale}
          visibleTechnologies={visibleTechnologies}
          palette={palette}
          scaleControl={
            <Segmented
              label="Scale"
              prefix="Scale"
              options={data.scales.map((option) => ({
                value: option,
                label: String(option),
                isDisabled: !hasDetailsAt(data, option),
              }))}
              value={scale}
              onChange={setChosenScale}
            />
          }
        />
      )}
    </ResultsSection>
  )
}
