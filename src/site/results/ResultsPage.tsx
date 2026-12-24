import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { defaultScenario } from '../../core/scenario.ts'
import type { PublishedPass } from '../data/publishedData.ts'
import type { DeviceStorage } from '../data/deviceDataset.ts'
import type { ScenarioRequest } from '../data/resultsData.ts'
import {
  prefetchScenarios,
  retryDataIndex,
  retryScenario,
  useDataIndex,
  useShownScenario,
} from '../data/resultsData.ts'
import { useDeviceDataset } from '../data/deviceDatasetState.ts'
import { deviceViewOf } from '../data/deviceView.ts'
import { cpuOptionsOf, mainScenarioAt } from '../data/scenarioChoice.ts'
import { technologiesOfHeader } from '../data/scenarioData.ts'
import { countText } from '../format/numberText.ts'
import { buildPalette } from '../palette/palette.ts'
import type { Palette } from '../palette/palette.ts'
import { AtAGlance } from '../sections/glance/AtAGlance.tsx'
import type { SectionProps } from '../sections/sectionProps.ts'
import { SiteShell } from '../shell/SiteShell.tsx'
import { effectiveCpu } from '../state/cpuSlowdown.ts'
import type { DatasetChoice } from '../state/datasetChoice.ts'
import {
  technologyFilterFor,
  useDatasetChoice,
  useRequestedCpu,
  useVisibleTechnologies,
} from '../state/pageState.ts'
import type { TechnologyFilter, TechnologySelection } from '../state/technologyFilter.ts'
import { Button } from '../ui/Button.tsx'
import { EmptyState } from '../ui/EmptyState.tsx'
import { ArrowRightIcon } from '../ui/icons.tsx'
import { TextLink } from '../ui/TextLink.tsx'
import { CpuSwitch } from './CpuSwitch.tsx'
import { DatasetSwitch } from './DatasetSwitch.tsx'
import { DeferredSection, LoadedSection } from './DeferredSection.tsx'
import { Hero } from './Hero.tsx'
import {
  deferredSections,
  factorProfileSection,
  keyMetricsSection,
  preloadLazySections,
  scoreHeatmapSection,
} from './lazySections.ts'
import { ResultsTools, ToolbarFrame } from './ResultsToolbar.tsx'
import { followSectionHash } from './sectionNavigation.ts'
import { ErrorPanel, LoadingPanel } from './StatusPanels.tsx'

const base = import.meta.env.BASE_URL

type ScenarioSectionsProps = {
  dataset: DatasetChoice
  request: ScenarioRequest
  alternatives: readonly ScenarioRequest[]
  palette: Palette
  visibleTechnologies: TechnologySelection
  cpu: number
}

function ScenarioSections({
  dataset,
  request,
  alternatives,
  palette,
  visibleTechnologies,
  cpu,
}: ScenarioSectionsProps) {
  const shown = useShownScenario(request, alternatives)
  const isReady = shown.status === 'ready'

  useEffect(preloadLazySections, [])

  useEffect(() => {
    if (isReady) prefetchScenarios(alternatives)
  }, [isReady, alternatives])

  useEffect(() => {
    if (isReady) followSectionHash()
  }, [isReady])

  if (shown.status === 'loading') {
    return <LoadingPanel label={`Loading the CPU ×${cpu} results`} />
  }
  if (shown.status === 'error') {
    return (
      <ErrorPanel
        title="These results did not load"
        message={shown.message}
        onRetry={() => retryScenario(request)}
      />
    )
  }
  const data = shown.value
  const sectionProps: SectionProps = {
    dataset,
    data,
    published: request.pass,
    visibleTechnologies,
    palette,
    cpu: data.scenario.cpuSlowdown,
  }
  return (
    <div
      aria-busy={shown.isStale}
      className={`space-y-4 sm:space-y-6 ${shown.isStale ? 'opacity-60' : ''}`}
    >
      <p role="status" className="sr-only">
        {shown.isStale ? `Loading the CPU ×${cpu} results` : ''}
      </p>
      <AtAGlance {...sectionProps} />
      <LoadedSection entry={scoreHeatmapSection} props={sectionProps} />
      <LoadedSection entry={factorProfileSection} props={sectionProps} />
      <LoadedSection entry={keyMetricsSection} props={sectionProps} />
      {deferredSections.map((entry) => (
        <DeferredSection key={entry.section.id} entry={entry} props={sectionProps} />
      ))}
    </div>
  )
}

function focusMainContent() {
  requestAnimationFrame(() => document.getElementById('main')?.focus({ preventScroll: true }))
}

function NothingShown({ filter }: { filter: TechnologyFilter }) {
  return (
    <EmptyState
      title="No libraries shown"
      action={
        <Button
          variant="solid"
          onClick={() => {
            filter.showAll()
            focusMainContent()
          }}
        >
          Show all
        </Button>
      }
    >
      Pick libraries in the library filter above, or bring every library back.
    </EmptyState>
  )
}

type PassSource = { status: 'ready'; pass: PublishedPass } | { status: 'pending'; panel: ReactNode }

const noTechnologies: readonly string[] = []

const noCpuOptions: readonly number[] = []

function NoDeviceResults({ storage }: { storage: DeviceStorage }) {
  return (
    <EmptyState
      title="No results from this device yet"
      action={
        <TextLink look="action" href={`${base}run/`} className="min-h-11">
          Open the Run page
          <ArrowRightIcon />
        </TextLink>
      }
    >
      <p>
        Run the benchmark on the Run page in a desktop browser, or import a dataset you exported
        there. Your results stay in this browser and are never mixed with the published ones.
      </p>
      {storage === 'tab' ? (
        <p className="mt-2">
          This browser blocks site storage, so results of this device last only while this tab is
          open.
        </p>
      ) : null}
    </EmptyState>
  )
}

function usePassSource(dataset: DatasetChoice): PassSource {
  const index = useDataIndex()
  const device = useDeviceDataset(dataset === 'device')
  if (dataset === 'device') {
    if (device.status === 'ready' && device.pass !== null) {
      return { status: 'ready', pass: deviceViewOf(device.pass) }
    }
    if (device.status === 'loading') {
      return {
        status: 'pending',
        panel: <LoadingPanel label="Loading the results of this device" />,
      }
    }
    if (device.status === 'error') {
      return {
        status: 'pending',
        panel: (
          <ErrorPanel
            title="The results of this device did not load"
            message={device.message}
            action={
              <TextLink look="action" href={`${base}run/#device`} className="min-h-11">
                Remove or replace them on the Run page
                <ArrowRightIcon />
              </TextLink>
            }
          />
        ),
      }
    }
    return { status: 'pending', panel: <NoDeviceResults storage={device.storage} /> }
  }
  if (index.status === 'ready') {
    const [pass] = index.value.passes
    if (pass !== undefined) return { status: 'ready', pass }
    return { status: 'pending', panel: <EmptyState title="No results are published yet" /> }
  }
  if (index.status === 'error') {
    return {
      status: 'pending',
      panel: (
        <ErrorPanel
          title="The results did not load"
          message={index.message}
          onRetry={retryDataIndex}
        />
      ),
    }
  }
  return { status: 'pending', panel: <LoadingPanel label="Loading the results" /> }
}

type PassBodyProps = {
  pass: PublishedPass
  dataset: DatasetChoice
  filter: TechnologyFilter
  visibleTechnologies: TechnologySelection
  palette: Palette
}

function PassBody({ pass, dataset, filter, visibleTechnologies, palette }: PassBodyProps) {
  const [requestedCpu] = useRequestedCpu()
  const cpuOptions = cpuOptionsOf(pass.scenarios)
  const cpu = effectiveCpu(requestedCpu, cpuOptions)
  const entry = mainScenarioAt(pass.scenarios, cpu)
  const alternatives = cpuOptions.flatMap((option) => {
    const other = option === cpu ? null : mainScenarioAt(pass.scenarios, option)
    return other === null ? [] : [{ pass, entry: other }]
  })

  function renderSections() {
    if (entry === null) {
      return (
        <EmptyState
          title={`This pass has no ${countText(defaultScenario.userCount)}-user runs at CPU ×${cpu} yet`}
        />
      )
    }
    if (visibleTechnologies.length === 0) return <NothingShown filter={filter} />
    return (
      <ScenarioSections
        dataset={dataset}
        request={{ pass, entry }}
        alternatives={alternatives}
        palette={palette}
        visibleTechnologies={visibleTechnologies}
        cpu={cpu}
      />
    )
  }

  return (
    <>
      <Hero pass={pass.header} entry={entry} />
      {renderSections()}
    </>
  )
}

export function ResultsPage() {
  const [dataset, chooseDataset] = useDatasetChoice()
  const source = usePassSource(dataset)
  const pass = source.status === 'ready' ? source.pass : null
  const technologies = pass === null ? noTechnologies : technologiesOfHeader(pass.header)
  const visibleTechnologies = useVisibleTechnologies(technologies)
  const filter = pass === null ? null : technologyFilterFor(technologies)
  const palette = buildPalette(technologies)
  const datasetSwitch = <DatasetSwitch value={dataset} onChange={chooseDataset} />
  const [requestedCpu, chooseCpu] = useRequestedCpu()
  const cpuOptions = pass === null ? noCpuOptions : cpuOptionsOf(pass.scenarios)
  const cpu = effectiveCpu(requestedCpu, cpuOptions)
  const hasCpuChoice = cpuOptions.length > 1
  return (
    <SiteShell
      page="results"
      toolbar={
        <ToolbarFrame
          isWideOnly={filter === null}
          isSlowed={hasCpuChoice && cpu !== defaultScenario.cpuSlowdown}
        >
          {filter === null ? (
            <div key="spacer" className="flex-1" />
          ) : (
            <ResultsTools
              key="tools"
              palette={palette}
              filter={filter}
              visible={visibleTechnologies}
            />
          )}
          {hasCpuChoice ? (
            <div key="cpu" className="py-1">
              <CpuSwitch cpu={cpu} options={cpuOptions} onChange={chooseCpu} />
            </div>
          ) : null}
          <div key="dataset" className="hidden py-1 lg:block">
            {datasetSwitch}
          </div>
        </ToolbarFrame>
      }
    >
      <div className="space-y-4 sm:space-y-6">
        <div className="lg:hidden">
          <DatasetSwitch value={dataset} onChange={chooseDataset} isFullWidth />
        </div>
        {pass === null || filter === null ? (
          <>
            <Hero pass={null} entry={null} />
            {source.status === 'pending' ? source.panel : null}
          </>
        ) : (
          <PassBody
            key={`${dataset}:${pass.header.id}`}
            pass={pass}
            dataset={dataset}
            filter={filter}
            visibleTechnologies={visibleTechnologies}
            palette={palette}
          />
        )}
      </div>
    </SiteShell>
  )
}
