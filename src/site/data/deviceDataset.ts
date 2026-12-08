import type { MeasuredPass } from '../../results/passTypes.ts'
import { validateLabPass } from '../../results/validatePass.ts'
import { readStoredDevicePass, removeStoredDevicePass, storeDevicePass } from './deviceStore.ts'
import { forgetTabPass, keepTabPass, readTabPass } from './tabMemory.ts'

export type DeviceStorage = 'browser' | 'tab'

export type DeviceRead = { pass: MeasuredPass | null; storage: DeviceStorage }

function labPassOrNull(json: unknown) {
  return json === null ? null : validateLabPass(json)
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
  if (tabPass !== null) return { pass: validateLabPass(tabPass), storage: 'tab' }
  const browser = await readBrowserStorage()
  if (browser === null) return { pass: null, storage: 'tab' }
  return { pass: labPassOrNull(browser.stored), storage: 'browser' }
}

async function dropStoredPass() {
  try {
    await removeStoredDevicePass()
  } catch {
    return
  }
}

export async function saveDevicePass(pass: MeasuredPass): Promise<DeviceStorage> {
  const checked = validateLabPass(pass)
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
  return validateLabPass(json)
}

export async function removeDeviceDataset() {
  forgetTabPass()
  await dropStoredPass()
}
