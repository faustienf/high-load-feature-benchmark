import type { UrlAccess } from './browserAccess.ts'
import { readParam, withParam } from './browserAccess.ts'
import { createExternalStore } from './externalStore.ts'

export const datasetParam = 'data'

export type DatasetChoice = 'published' | 'device'

const deviceValue = 'device'

export type DatasetState = {
  getSnapshot: () => DatasetChoice
  subscribe: (listener: () => void) => () => void
  choose: (choice: DatasetChoice) => void
}

export function readDatasetParam(search: string): DatasetChoice {
  return readParam(search, datasetParam) === deviceValue ? 'device' : 'published'
}

export function datasetParamValue(choice: DatasetChoice) {
  return choice === 'device' ? deviceValue : null
}

export function deviceResultsPath(base: string) {
  return `${base}?${datasetParam}=${deviceValue}`
}

export function createDatasetState(url: UrlAccess): DatasetState {
  const store = createExternalStore(readDatasetParam(url.readSearch()))
  return {
    getSnapshot: store.getSnapshot,
    subscribe: store.subscribe,
    choose: (choice) => {
      url.replaceSearch(withParam(url.readSearch(), datasetParam, datasetParamValue(choice)))
      store.set(choice)
    },
  }
}
