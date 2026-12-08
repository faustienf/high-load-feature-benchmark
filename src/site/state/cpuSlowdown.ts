import { defaultScenario } from '../../core/scenario.ts'
import type { UrlAccess } from './browserAccess.ts'
import { readParam, withParam } from './browserAccess.ts'
import { createExternalStore } from './externalStore.ts'

export const cpuParam = 'cpu'

export type CpuState = {
  getSnapshot: () => number
  subscribe: (listener: () => void) => () => void
  choose: (cpuSlowdown: number) => void
}

export function readCpuParam(search: string) {
  const value = Number(readParam(search, cpuParam))
  return Number.isFinite(value) && value > 0 ? value : defaultScenario.cpuSlowdown
}

export function cpuParamValue(cpuSlowdown: number) {
  return cpuSlowdown === defaultScenario.cpuSlowdown ? null : String(cpuSlowdown)
}

export function effectiveCpu(requested: number, available: readonly number[]) {
  if (available.includes(requested)) return requested
  return available.includes(defaultScenario.cpuSlowdown)
    ? defaultScenario.cpuSlowdown
    : (available[0] ?? defaultScenario.cpuSlowdown)
}

export function createCpuState(url: UrlAccess): CpuState {
  const store = createExternalStore(readCpuParam(url.readSearch()))
  return {
    getSnapshot: store.getSnapshot,
    subscribe: store.subscribe,
    choose: (cpuSlowdown) => {
      url.replaceSearch(withParam(url.readSearch(), cpuParam, cpuParamValue(cpuSlowdown)))
      store.set(cpuSlowdown)
    },
  }
}
