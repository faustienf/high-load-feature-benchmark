import { useSyncExternalStore } from 'react'
import type { MeasuredPass } from '../../results/passTypes.ts'
import { createExternalStore } from '../state/externalStore.ts'
import type { DeviceStorage } from './deviceDataset.ts'

export type DeviceLoad =
  | { status: 'loading' }
  | { status: 'ready'; pass: MeasuredPass | null; storage: DeviceStorage }
  | { status: 'error'; message: string }

const loading: DeviceLoad = { status: 'loading' }
const store = createExternalStore<DeviceLoad>(loading)
let hasStarted = false

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : String(error)
}

async function load() {
  hasStarted = true
  store.set(loading)
  try {
    const { readDeviceDataset } = await import('./deviceDataset.ts')
    const read = await readDeviceDataset()
    store.set({ status: 'ready', pass: read.pass, storage: read.storage })
  } catch (error) {
    store.set({ status: 'error', message: messageOf(error) })
  }
}

function subscribe(listener: () => void) {
  if (!hasStarted) void load()
  return store.subscribe(listener)
}

function subscribeToNothing() {
  return () => {}
}

export function useDeviceDataset(isWanted = true): DeviceLoad {
  return useSyncExternalStore(
    isWanted ? subscribe : subscribeToNothing,
    store.getSnapshot,
    store.getSnapshot,
  )
}

export function reloadDeviceDataset() {
  void load()
}

export function showDevicePass(pass: MeasuredPass | null, storage: DeviceStorage) {
  hasStarted = true
  store.set({ status: 'ready', pass, storage })
}
