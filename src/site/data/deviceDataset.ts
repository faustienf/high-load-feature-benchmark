import type { MeasuredPass } from '../../results/passTypes.ts'
import { validateRunPass } from '../../results/validatePass.ts'
import { readStoredDevicePass, removeStoredDevicePass, storeDevicePass } from './deviceStore.ts'
import { forgetTabPass, keepTabPass, readTabPass } from './tabMemory.ts'

export type DeviceStorage = 'browser' | 'tab'

export type DeviceRead = { pass: MeasuredPass | null; storage: DeviceStorage }

function runPassOrNull(json: unknown) {
  return json === null ? null : validateRunPass(json)
}

async function readBrowserStorage(): Promise<{ stored: unknown } | null> {
  try {
    return { stored: await readStoredDevicePass() }
  } catch {
    return null
  }
}

export async function readDeviceDataset(): Promise<DeviceRead> {
  const tabPass = readTabPass()
  if (tabPass !== null) return { pass: validateRunPass(tabPass), storage: 'tab' }
  const browser = await readBrowserStorage()
  if (browser === null) return { pass: null, storage: 'tab' }
  return { pass: runPassOrNull(browser.stored), storage: 'browser' }
}

async function dropStoredPass() {
  try {
    await removeStoredDevicePass()
  } catch {
    return
  }
}

export async function saveDevicePass(pass: MeasuredPass): Promise<DeviceStorage> {
  const checked = validateRunPass(pass)
  try {
    await storeDevicePass(checked)
  } catch {
    keepTabPass(checked)
    await dropStoredPass()
    return 'tab'
  }
  forgetTabPass()
  return 'browser'
}

export function readPassFile(text: string): MeasuredPass {
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    throw new Error('the file is not JSON')
  }
  return validateRunPass(json)
}

export async function removeDeviceDataset() {
  forgetTabPass()
  await dropStoredPass()
}
