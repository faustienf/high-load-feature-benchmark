import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyLabPassOf } from '../../../test/fixtures/passes/labPass.ts'
import { readDeviceDataset, removeDeviceDataset, saveDevicePass } from './deviceDataset.ts'

const browserStore = vi.hoisted(() => ({
  stored: null as unknown,
  refusesWrites: false,
  refusesDeletes: false,
}))

vi.mock('./deviceStore.ts', () => ({
  readStoredDevicePass: () => Promise.resolve(browserStore.stored),
  storeDevicePass: (pass: unknown) => {
    if (browserStore.refusesWrites) return Promise.reject(new Error('the quota is full'))
    browserStore.stored = pass
    return Promise.resolve()
  },
  removeStoredDevicePass: () => {
    if (browserStore.refusesDeletes) return Promise.reject(new Error('the database is gone'))
    browserStore.stored = null
    return Promise.resolve()
  },
}))

const olderPass = emptyLabPassOf({ startedAt: new Date('2026-12-06T10:00:00.000Z') })
const newerPass = emptyLabPassOf({ startedAt: new Date('2026-12-07T10:00:00.000Z') })

beforeEach(() => {
  vi.stubGlobal('window', { name: '' })
  browserStore.stored = null
  browserStore.refusesWrites = false
  browserStore.refusesDeletes = false
})

function openNewTab() {
  vi.stubGlobal('window', { name: '' })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('device dataset', () => {
  it('reads back the pass the browser stored', async () => {
    expect(await saveDevicePass(olderPass)).toBe('browser')
    expect(await readDeviceDataset()).toEqual({ pass: olderPass, storage: 'browser' })
  })

  it('keeps a refused write in the tab and deletes the older stored pass, so a new tab shows neither', async () => {
    await saveDevicePass(olderPass)
    browserStore.refusesWrites = true
    expect(await saveDevicePass(newerPass)).toBe('tab')
    expect(await readDeviceDataset()).toEqual({ pass: newerPass, storage: 'tab' })
    openNewTab()
    expect(await readDeviceDataset()).toEqual({ pass: null, storage: 'browser' })
  })

  it('keeps the tab copy when the browser refuses the delete as well, and a new tab opens the older stored pass', async () => {
    await saveDevicePass(olderPass)
    browserStore.refusesWrites = true
    browserStore.refusesDeletes = true
    expect(await saveDevicePass(newerPass)).toBe('tab')
    expect(await readDeviceDataset()).toEqual({ pass: newerPass, storage: 'tab' })
    openNewTab()
    expect(await readDeviceDataset()).toEqual({ pass: olderPass, storage: 'browser' })
  })

  it('drops the tab copy once the browser takes a write again, and removes both', async () => {
    browserStore.refusesWrites = true
    await saveDevicePass(olderPass)
    browserStore.refusesWrites = false
    await saveDevicePass(newerPass)
    expect(await readDeviceDataset()).toEqual({ pass: newerPass, storage: 'browser' })
    browserStore.refusesWrites = true
    await saveDevicePass(olderPass)
    await removeDeviceDataset()
    expect(await readDeviceDataset()).toEqual({ pass: null, storage: 'browser' })
  })
})
