import { describe, expect, it } from 'vitest'
import type { UrlAccess } from './browserAccess.ts'
import { createDatasetState, deviceResultsPath, readDatasetParam } from './datasetChoice.ts'

function urlAt(search: string): UrlAccess & { search: () => string } {
  let current = search
  return {
    readSearch: () => current,
    replaceSearch: (next) => {
      current = next
    },
    search: () => current,
  }
}

describe('dataset choice', () => {
  it('reads This device only from data=device', () => {
    expect(readDatasetParam('?data=device')).toBe('device')
    expect(readDatasetParam('?data=other')).toBe('published')
    expect(readDatasetParam('')).toBe('published')
    expect(deviceResultsPath('/')).toBe('/?data=device')
  })

  it('writes the choice into the link and keeps the other parameters', () => {
    const url = urlAt('?tech=reatom,zustand&cpu=4')
    const state = createDatasetState(url)
    expect(state.getSnapshot()).toBe('published')
    state.choose('device')
    expect(state.getSnapshot()).toBe('device')
    expect(url.search()).toBe('?tech=reatom,zustand&cpu=4&data=device')
    state.choose('published')
    expect(url.search()).toBe('?tech=reatom,zustand&cpu=4')
  })
})
