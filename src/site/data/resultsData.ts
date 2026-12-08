import { useSyncExternalStore } from 'react'
import type { Loadable } from './loadableCache.ts'
import { createLoadableCache } from './loadableCache.ts'
import type { DataIndex, PublishedPass, ScenarioEntry } from './publishedData.ts'
import { dataDirectory, indexFile, readDataIndex, readScenarioResults } from './publishedData.ts'
import { userCountEntriesOf, userCountSweepCpu } from './scenarioChoice.ts'
import type { ScenarioData } from './scenarioData.ts'
import { analyzeScenario } from './scenarioData.ts'

export type ScenarioRequest = { pass: PublishedPass; entry: ScenarioEntry }

export type ShownScenario =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; value: ScenarioData; isStale: boolean }

function dataUrl(file: string) {
  return `${import.meta.env.BASE_URL}${dataDirectory}/${file}`
}

async function fetchJson(file: string): Promise<unknown> {
  const response = await fetch(dataUrl(file))
  if (!response.ok) throw new Error(`${file} answered ${response.status} ${response.statusText}`)
  return response.json()
}

const indexCache = createLoadableCache(
  () => indexFile,
  async (): Promise<DataIndex> => readDataIndex(await fetchJson(indexFile)),
)

const scenarioCache = createLoadableCache(
  ({ entry }: ScenarioRequest) => entry.file,
  async ({ pass, entry }: ScenarioRequest): Promise<ScenarioData> => {
    const results = entry.results ?? readScenarioResults(entry, await fetchJson(entry.file))
    return analyzeScenario(pass.header, entry, results)
  },
)

const nothingReady = { status: 'loading' } as const

function firstReady(requests: readonly ScenarioRequest[]): Loadable<ScenarioData> {
  for (const request of requests) {
    const loadable = scenarioCache.peek(request)
    if (loadable?.status === 'ready') return loadable
  }
  return nothingReady
}

export function useDataIndex(): Loadable<DataIndex> {
  return useSyncExternalStore(indexCache.subscribe, () => indexCache.read(null))
}

export function retryDataIndex() {
  indexCache.retry(null)
}

export function useShownScenario(
  request: ScenarioRequest,
  alternatives: readonly ScenarioRequest[],
): ShownScenario {
  const wanted = useSyncExternalStore(scenarioCache.subscribe, () => scenarioCache.read(request))
  const fallback = useSyncExternalStore(scenarioCache.subscribe, () => firstReady(alternatives))
  if (wanted.status === 'ready') return { status: 'ready', value: wanted.value, isStale: false }
  if (wanted.status === 'loading' && fallback.status === 'ready') {
    return { status: 'ready', value: fallback.value, isStale: true }
  }
  return wanted
}

export function prefetchScenarios(requests: readonly ScenarioRequest[]) {
  for (const request of requests) scenarioCache.read(request)
}

export function retryScenario(request: ScenarioRequest) {
  scenarioCache.retry(request)
}

export function useScenarioList(
  requests: readonly ScenarioRequest[],
): Loadable<readonly ScenarioData[]> {
  return useSyncExternalStore(scenarioCache.subscribe, () => scenarioCache.readAll(requests))
}

export function retryScenarios(requests: readonly ScenarioRequest[]) {
  for (const request of requests) scenarioCache.retry(request)
}

function userCountRequests(published: PublishedPass, cpuSlowdown: number): ScenarioRequest[] {
  return userCountEntriesOf(published.scenarios, cpuSlowdown).map((entry) => ({
    pass: published,
    entry,
  }))
}

export function useUserCountScenarios(
  published: PublishedPass,
  cpuSlowdown = userCountSweepCpu,
): Loadable<readonly ScenarioData[]> {
  return useScenarioList(userCountRequests(published, cpuSlowdown))
}

export function retryUserCountScenarios(published: PublishedPass, cpuSlowdown = userCountSweepCpu) {
  retryScenarios(userCountRequests(published, cpuSlowdown))
}
