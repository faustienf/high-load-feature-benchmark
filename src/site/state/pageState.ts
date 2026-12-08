import { useSyncExternalStore } from 'react'
import { browserStorage, browserUrl } from './browserAccess.ts'
import type { CpuState } from './cpuSlowdown.ts'
import { createCpuState } from './cpuSlowdown.ts'
import type { DatasetState } from './datasetChoice.ts'
import { createDatasetState } from './datasetChoice.ts'
import type { FactorSelection, FactorSelectionState } from './scoreFactors.ts'
import { createFactorSelection, tidyFactorsLink } from './scoreFactors.ts'
import type { TechnologyFilter, TechnologySelection } from './technologyFilter.ts'
import { createTechnologyFilter } from './technologyFilter.ts'

let pageFilter: TechnologyFilter | null = null
let pageCpu: CpuState | null = null
let pageFactors: FactorSelectionState | null = null
let pageDataset: DatasetState | null = null

export function technologyFilterFor(known: readonly string[]): TechnologyFilter {
  if (pageFilter === null || pageFilter.known.join(',') !== known.join(',')) {
    pageFilter = createTechnologyFilter(known, browserUrl, browserStorage)
  }
  return pageFilter
}

function cpuStateOfPage(): CpuState {
  pageCpu ??= createCpuState(browserUrl)
  return pageCpu
}

function datasetStateOfPage(): DatasetState {
  pageDataset ??= createDatasetState(browserUrl)
  return pageDataset
}

export function tidyPageLinks() {
  tidyFactorsLink(browserUrl)
}

function factorSelectionOfPage(): FactorSelectionState {
  pageFactors ??= createFactorSelection(browserUrl)
  return pageFactors
}

export function useTechnologySelection(filter: TechnologyFilter): TechnologySelection {
  return useSyncExternalStore(filter.subscribe, filter.getSnapshot, filter.getSnapshot)
}

const noTechnologies: TechnologySelection = []

function readNoTechnologies() {
  return noTechnologies
}

function subscribeToNothing() {
  return () => {}
}

export function useVisibleTechnologies(known: readonly string[]): TechnologySelection {
  const filter = known.length === 0 ? null : technologyFilterFor(known)
  const subscribe = filter?.subscribe ?? subscribeToNothing
  const getSnapshot = filter?.getSnapshot ?? readNoTechnologies
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

export function showEveryTechnology(known: readonly string[]) {
  if (known.length > 0) technologyFilterFor(known).showAll()
}

export function useRequestedCpu() {
  const state = cpuStateOfPage()
  const requested = useSyncExternalStore(state.subscribe, state.getSnapshot, state.getSnapshot)
  return [requested, state.choose] as const
}

export function useDatasetChoice() {
  const state = datasetStateOfPage()
  const choice = useSyncExternalStore(state.subscribe, state.getSnapshot, state.getSnapshot)
  return [choice, state.choose] as const
}

export function useScoreFactors(): readonly [FactorSelection, FactorSelectionState] {
  const state = factorSelectionOfPage()
  const factors = useSyncExternalStore(state.subscribe, state.getSnapshot, state.getSnapshot)
  return [factors, state] as const
}
