import type { Loadable } from '../../data/loadableCache.ts'
import type { PublishedPass } from '../../data/publishedData.ts'
import {
  retryDataIndex,
  retryScenarios,
  useDataIndex,
  useScenarioList,
} from '../../data/resultsData.ts'
import type { ScenarioRequest } from '../../data/resultsData.ts'
import { cpuOptionsOf, mainScenarioAt } from '../../data/scenarioChoice.ts'
import type { ScenarioData } from '../../data/scenarioData.ts'
import { technologiesOfHeader } from '../../data/scenarioData.ts'
import type { Palette } from '../../palette/palette.ts'
import { buildPalette } from '../../palette/palette.ts'
import { useVisibleTechnologies } from '../../state/pageState.ts'

export type ShownPass = {
  pass: PublishedPass
  passTechnologies: readonly string[]
  technologies: readonly string[]
  palette: Palette
  cpuOptions: readonly number[]
}

const noTechnologies: readonly string[] = []

const loading = { status: 'loading' } as const

const noPass = { status: 'error', message: 'No published pass yet.' } as const

const noScenario = { status: 'error', message: 'The pass has no default scenario here.' } as const

export function useShownPass(): Loadable<ShownPass> {
  const index = useDataIndex()
  const pass = index.status === 'ready' ? index.value.passes[0] : undefined
  const passTechnologies = pass === undefined ? noTechnologies : technologiesOfHeader(pass.header)
  const technologies = useVisibleTechnologies(passTechnologies)
  if (index.status !== 'ready') return index
  if (pass === undefined) return noPass
  return {
    status: 'ready',
    value: {
      pass,
      passTechnologies,
      technologies,
      palette: buildPalette(technologies),
      cpuOptions: cpuOptionsOf(pass.scenarios),
    },
  }
}

function requestsAt(pass: PublishedPass, cpuSlowdowns: readonly number[]): ScenarioRequest[] {
  return cpuSlowdowns.flatMap((cpu) => {
    const entry = mainScenarioAt(pass.scenarios, cpu)
    return entry === null ? [] : [{ pass, entry }]
  })
}

export type ShownScenarios = ShownPass & { scenarios: readonly ScenarioData[] }

export type CpuPick = (options: readonly number[]) => readonly number[]

export const everyCpu: CpuPick = (options) => options

export const fullSpeedCpu: CpuPick = (options) => options.slice(0, 1)

export const slowestCpu: CpuPick = (options) => options.slice(-1)

function requestsFor(shown: Loadable<ShownPass>, pickCpus: CpuPick) {
  if (shown.status !== 'ready') return []
  return requestsAt(shown.value.pass, pickCpus(shown.value.cpuOptions))
}

export function useMainScenarios(pickCpus: CpuPick): Loadable<ShownScenarios> {
  const shown = useShownPass()
  const requests = requestsFor(shown, pickCpus)
  const list = useScenarioList(requests)
  if (shown.status !== 'ready') return shown
  if (requests.length === 0) return noScenario
  if (list.status !== 'ready') return list.status === 'loading' ? loading : list
  return { status: 'ready', value: { ...shown.value, scenarios: list.value } }
}

export function scenarioAtCpu(scenarios: readonly ScenarioData[], cpuSlowdown: number) {
  return scenarios.find((data) => data.scenario.cpuSlowdown === cpuSlowdown) ?? null
}

export function retryMainScenarios(shown: Loadable<ShownPass>, pickCpus: CpuPick) {
  if (shown.status === 'ready') retryScenarios(requestsFor(shown, pickCpus))
  else retryDataIndex()
}
