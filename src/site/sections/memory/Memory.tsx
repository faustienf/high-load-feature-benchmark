import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import type { StatsByScale } from '../../../analysis/statsByScale.ts'
import type { PublishedPass } from '../../data/publishedData.ts'
import type { ScenarioRequest } from '../../data/resultsData.ts'
import { useScenarioList } from '../../data/resultsData.ts'
import { cpuOptionsOf, mainScenarioAt } from '../../data/scenarioChoice.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import { EmptyState } from '../../ui/EmptyState.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { keyLineLook } from '../blocks/blockLooks.ts'
import { ScaleStepFormula } from '../blocks/ScaleStepFormula.tsx'
import { usersText } from '../userScaling/userCountText.ts'
import type { GridAtCpu, MemoryConditions } from './memoryCosts.ts'
import { componentCostRowsOf } from './memoryCosts.ts'
import { MemoryCosts } from './MemoryCosts.tsx'
import { cpuText, memoryConditionsText } from './memoryText.ts'

const { id, title } = resultsSections.memory

function sectionLead(scales: readonly number[]) {
  const [only] = scales
  return scales.length === 1 && only !== undefined
    ? `The heap each library keeps once the board and the hidden app are mounted, at app scale ${only}, the only one measured.`
    : 'The heap each library keeps once the board and the hidden app are mounted, at every app scale.'
}

function mainRequestsOf(published: PublishedPass): ScenarioRequest[] {
  return cpuOptionsOf(published.scenarios).flatMap((cpu) => {
    const entry = mainScenarioAt(published.scenarios, cpu)
    return entry === null ? [] : [{ pass: published, entry }]
  })
}

function gridAtCpu(scenario: ScenarioData): GridAtCpu {
  return {
    cpu: scenario.scenario.cpuSlowdown,
    grid: buildStatsByScale(scenario.results, scenario.technologies),
  }
}

function hasShownRuns(grid: StatsByScale, visibleTechnologies: readonly string[]) {
  return componentCostRowsOf(grid, visibleTechnologies).length > 0
}

export function Memory({ data, published, visibleTechnologies, palette }: SectionProps) {
  const cpu = data.scenario.cpuSlowdown
  const grid = buildStatsByScale(data.results, data.technologies)
  const others = useScenarioList(
    mainRequestsOf(published).filter(({ entry }) => entry.scenario.cpuSlowdown !== cpu),
  )
  const otherGrids = others.status === 'ready' ? others.value.map(gridAtCpu) : []
  const conditions: MemoryConditions = { cpu, userCount: data.scenario.userCount }

  return (
    <ResultsSection id={id} title={title} lead={sectionLead(grid.scales)}>
      {hasShownRuns(grid, visibleTechnologies) ? (
        <div className="space-y-3">
          <p className={`max-w-prose ${keyLineLook}`}>
            {memoryConditionsText(conditions)} <ScaleStepFormula />.
          </p>
          <MemoryCosts
            grid={grid}
            conditions={conditions}
            otherGrids={otherGrids}
            visibleTechnologies={visibleTechnologies}
            palette={palette}
          />
        </div>
      ) : (
        <EmptyState title="No runs for the libraries shown">
          None of the libraries shown has runs at {usersText(conditions.userCount)}, {cpuText(cpu)}.
        </EmptyState>
      )}
    </ResultsSection>
  )
}
