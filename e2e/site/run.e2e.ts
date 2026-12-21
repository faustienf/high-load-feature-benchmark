import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  collectPageProblems,
  openSite,
  readHorizontalOverflow,
  scrollThrough,
  waitUntilSettled,
} from './sitePage.ts'

type RunPageWatch = {
  framesInserted: number
  runsEnded: number
  betweenRuns: number
  duringRuns: string[]
}

declare global {
  interface Window {
    __runPageWatch?: RunPageWatch
  }
}

const queueTimeoutMs = 150_000
const blockingImpacts = new Set(['serious', 'critical'])
const legacyPassFile = join(import.meta.dirname, '../../results/passes/legacy-poc/pass.json')
const blockedStorageText = 'This browser blocks site storage'

function watchRunPageMutations() {
  const watch: RunPageWatch = { framesInserted: 0, runsEnded: 0, betweenRuns: 0, duringRuns: [] }
  let isInRun = false

  function describe(record: MutationRecord) {
    const target = record.target
    const name =
      target instanceof Element
        ? `${target.tagName.toLowerCase()}.${(target.getAttribute('class') ?? '').slice(0, 40)}`
        : target.nodeName
    return `${record.type} ${name} ${record.attributeName ?? ''}`.trim()
  }

  function insertsRunFrame(record: MutationRecord) {
    return [...record.addedNodes].some(
      (node) =>
        node instanceof Element &&
        (node.matches('iframe[data-runner-frame]') ||
          node.querySelector('iframe[data-runner-frame]') !== null),
    )
  }

  function tally(records: readonly MutationRecord[]) {
    let startsRun = false
    for (const record of records) {
      if (isInRun) watch.duringRuns.push(describe(record))
      else watch.betweenRuns += 1
      if (insertsRunFrame(record)) startsRun = true
    }
    if (startsRun && !isInRun) {
      isInRun = true
      watch.framesInserted += 1
    }
  }

  const observer = new MutationObserver(tally)
  observer.observe(document, {
    subtree: true,
    childList: true,
    attributes: true,
    characterData: true,
  })
  window.addEventListener('message', (event: MessageEvent) => {
    const data: unknown = event.data
    if (typeof data !== 'object' || data === null) return
    const type: unknown = Reflect.get(data, 'type')
    if (Reflect.get(data, 'source') !== 'state-bench' || (type !== 'done' && type !== 'error')) {
      return
    }
    tally(observer.takeRecords())
    isInRun = false
    watch.runsEnded += 1
  })
  window.__runPageWatch = watch
}

function readStoredPass() {
  return new Promise<unknown>((resolve, reject) => {
    const opening = indexedDB.open('state-bench')
    opening.onerror = () => reject(opening.error ?? new Error('IndexedDB did not open'))
    opening.onsuccess = () => {
      const database = opening.result
      if (!database.objectStoreNames.contains('datasets')) {
        database.close()
        resolve(null)
        return
      }
      const reading = database.transaction('datasets').objectStore('datasets').get('this-device')
      reading.onerror = () => reject(reading.error ?? new Error('IndexedDB did not read'))
      reading.onsuccess = () => {
        database.close()
        resolve(reading.result ?? null)
      }
    }
  })
}

function blockSiteStorage() {
  Object.defineProperty(window, 'indexedDB', {
    configurable: true,
    get() {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    },
  })
}

function readFocus() {
  const focused = document.activeElement
  if (!(focused instanceof HTMLElement)) return null
  return {
    tag: focused.tagName.toLowerCase(),
    type: focused.getAttribute('type'),
    checked: focused instanceof HTMLInputElement ? focused.checked : null,
    text: (focused.textContent ?? '').slice(0, 80),
    group: focused.closest('[role=radiogroup]')?.getAttribute('aria-label') ?? null,
  }
}

function readRunFrameBox() {
  const frame = document.querySelector('iframe[data-runner-frame]')
  if (frame === null) return null
  const rect = frame.getBoundingClientRect()
  return { top: rect.top, bottom: rect.bottom, windowHeight: window.innerHeight }
}

async function chooseDataset(page: Page, name: 'Published' | 'This device') {
  await page
    .getByRole('radiogroup', { name: 'Dataset' })
    .locator('label')
    .filter({ has: page.getByRole('radio', { name }) })
    .click()
  await waitUntilSettled(page)
}

async function importFile(page: Page, name: string, text: string) {
  await page
    .locator('#device input[type=file]')
    .setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(text) })
}

async function expectNoBlockingAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).analyze()
  const blocking = results.violations
    .filter((violation) => blockingImpacts.has(violation.impact ?? ''))
    .map((violation) => ({
      rule: violation.id,
      targets: violation.nodes.map((node) => node.target),
    }))
  expect(blocking).toEqual([])
}

async function expectAboveStart(page: Page, selector: string) {
  const above = await page.locator(selector).boundingBox()
  const start = await page.getByRole('button', { name: /^Start/ }).boundingBox()
  if (above === null || start === null) throw new Error(`${selector} or Start is not shown`)
  expect(above.y + above.height).toBeLessThanOrEqual(start.y)
}

async function expectNoSidewaysScroll(page: Page) {
  const offenders = new Set<string>()
  await scrollThrough(page, async () => {
    const report = await page.evaluate(readHorizontalOverflow)
    expect(report.pageScrollWidth).toBeLessThanOrEqual(report.viewportWidth)
    for (const offender of report.offenders) offenders.add(offender)
  })
  expect([...offenders]).toEqual([])
}

test('a Run page queue leaves the page still while it runs, saves This device and the results page shows it', async ({
  page,
}) => {
  test.setTimeout(300_000)
  const problems = collectPageProblems(page)
  await openSite(page, '/run/?tech=reference', 1280, 'light')
  await page.locator('#queue label').filter({ hasText: '100 users' }).click()
  await expect(page.locator('input[value="users-100-cpu-1"]')).toBeChecked()
  await page
    .getByRole('radiogroup', { name: 'Runs per cell' })
    .locator('label')
    .filter({ hasText: /^1$/ })
    .click()
  await page.setViewportSize({ width: 700, height: 800 })
  await expect(page.getByText('Runs are offered on desktop browsers')).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(page.locator('input[value="users-100-cpu-1"]')).toBeChecked()
  await page.evaluate(watchRunPageMutations)
  await page.getByRole('button', { name: 'Start 1 run' }).click()
  await expect(page.locator('iframe[data-runner-frame]')).toBeAttached({ timeout: 30_000 })
  await expect
    .poll(async () => {
      const box = await page.evaluate(readRunFrameBox)
      return box !== null && box.top >= 0 && box.bottom <= box.windowHeight
    })
    .toBe(true)
  await expect(page.getByText('The queue finished: 1 run of 1.')).toBeVisible({
    timeout: queueTimeoutMs,
  })
  await expect(page.locator('#queue [role=status][tabindex="-1"]')).toBeFocused()

  const watch = await page.evaluate(() => window.__runPageWatch)
  expect(watch?.framesInserted).toBe(1)
  expect(watch?.runsEnded).toBe(1)
  expect(watch?.duringRuns).toEqual([])
  expect(watch?.betweenRuns).toBeGreaterThan(0)

  const stored = await page.evaluate(readStoredPass)
  expect(stored).toMatchObject({
    schemaVersion: 2,
    harness: 'lab',
    libraries: { reference: {} },
    build: { mode: 'production' },
    environment: {
      flags: [],
      cpuRatios: {},
      cpuModel: null,
      memoryGb: null,
      isGcExposed: false,
      isPreciseMemoryInfo: false,
      viewport: { height: 674 },
    },
    scenarios: [{ scenario: { userCount: 100, cpuSlowdown: 1 } }],
  })
  const runs = (stored as { scenarios: { resultsByScale: Record<string, unknown> }[] }).scenarios[0]
    ?.resultsByScale
  expect(runs).toMatchObject({
    '1': { reference: { failedRuns: 0, runs: [{ scenarioKey: 'users-100-cpu-1' }] } },
  })
  await expect(page.locator('#device')).toContainText('1 run')
  await expectNoBlockingAxeViolations(page)

  const downloading = page.waitForEvent('download')
  await page.locator('#device').getByRole('button', { name: 'Export JSON' }).click()
  const download = await downloading
  const exportedText = await readFile(await download.path(), 'utf8')
  const exported: unknown = JSON.parse(exportedText)
  expect(download.suggestedFilename()).toMatch(/^run-\d{4}-\d{2}-\d{2}-\d{6}\.json$/)
  expect(exported).toEqual(stored)

  const defective = JSON.parse(exportedText) as { environment: Record<string, unknown> }
  defective.environment.hostName = 'desk'
  await importFile(page, 'defective.json', JSON.stringify(defective))
  await expect(page.locator('#device [role=alert]')).toContainText(
    'pass.environment.hostName: unknown key',
  )
  await importFile(page, 'notes.json', 'not json')
  await expect(page.locator('#device [role=alert]')).toContainText('the file is not JSON')
  await importFile(page, 'pass.json', await readFile(legacyPassFile, 'utf8'))
  await expect(page.locator('#device [role=alert]')).toContainText(
    'this is the published legacy pass; This device takes only results measured on the Run page',
  )
  expect(await page.evaluate(readStoredPass)).toEqual(stored)

  await page.locator('#device').getByRole('button', { name: 'Remove' }).click()
  await page.locator('#device').getByRole('button', { name: 'Remove' }).click()
  await expect(page.getByText('Nothing is saved yet.', { exact: false })).toBeVisible()
  expect(await page.evaluate(readStoredPass)).toBeNull()
  await importFile(page, download.suggestedFilename(), exportedText)
  await expect(page.locator('#device [role=status]')).toContainText(
    'Imported 1 run, measured in Chrome',
  )
  expect(await page.evaluate(readStoredPass)).toEqual(exported)

  await page.goto('/')
  await waitUntilSettled(page)
  await chooseDataset(page, 'This device')
  expect(new URL(page.url()).searchParams.get('data')).toBe('device')
  const note = page.getByRole('note', { name: 'About these numbers' })
  await expect(note).toContainText('This device:')
  await expect(note).toContainText('compare only with other runs of this device')
  await expect(page.locator('#glance [data-tech="reference"]').first()).toBeAttached()
  await expect(page.locator('[data-tech][aria-pressed]')).toHaveCount(1)
  await page.getByRole('radio', { name: 'This device' }).focus()
  await page.keyboard.press('ArrowLeft')
  await expect(note).not.toContainText('This device:')
  expect(await page.evaluate(readFocus)).toMatchObject({ type: 'radio', checked: true })
  await page.keyboard.press('ArrowRight')
  await expect(note).toContainText('This device:')
  expect(await page.evaluate(readFocus)).toMatchObject({
    type: 'radio',
    checked: true,
    group: 'Dataset',
  })
  await page.reload()
  await waitUntilSettled(page)
  await expect(note).toContainText('This device:')
  await page.setViewportSize({ width: 390, height: 844 })
  await expectNoSidewaysScroll(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect(page.locator('main').getByRole('radiogroup', { name: 'Dataset' })).toContainText(
    'This device',
  )
  await chooseDataset(page, 'Published')
  await expect(note).not.toContainText('This device:')
  expect(new URL(page.url()).searchParams.get('data')).toBeNull()

  const blocked = await page.context().newPage()
  const blockedProblems = collectPageProblems(blocked)
  await blocked.addInitScript(blockSiteStorage)
  await openSite(blocked, '/run/', 1280, 'dark')
  await expect(blocked.locator('#queue [role=note]')).toContainText(blockedStorageText)
  await importFile(blocked, download.suggestedFilename(), exportedText)
  await expect(blocked.locator('#device [role=status]')).toContainText('It stays in this tab only.')
  await expect(blocked.locator('#device').getByRole('button', { name: 'Remove' })).toBeVisible()
  await blocked.goto('/?data=device')
  await waitUntilSettled(blocked)
  await expect(blocked.getByRole('note', { name: 'About these numbers' })).toContainText(
    'This device:',
  )
  await blocked.close()
  expect(problems.errors).toEqual([])
  expect(blockedProblems.errors).toEqual([])
})

test('with site storage blocked, the Run page and the results page say so in plain words', async ({
  page,
}) => {
  const problems = collectPageProblems(page)
  await page.addInitScript(blockSiteStorage)
  await openSite(page, '/run/', 1280, 'dark')
  await expect(page.locator('#queue [role=note]')).toContainText(blockedStorageText)
  await expectAboveStart(page, '#queue [role=note]')
  await expect(page.locator('#device [role=note]')).toContainText(blockedStorageText)
  await expect(page.locator('#device').getByRole('button', { name: 'Remove' })).toHaveCount(0)
  await importFile(page, 'pass.json', await readFile(legacyPassFile, 'utf8'))
  await expect(page.locator('#device [role=alert]')).toContainText('the published legacy pass')
  await expectNoBlockingAxeViolations(page)

  await page.goto('/?data=device')
  await waitUntilSettled(page)
  await expect(page.getByText('No results from this device yet')).toBeVisible()
  await expect(page.getByText(blockedStorageText)).toBeVisible()
  expect(problems.errors).toEqual([])
})

test('with nothing saved, This device says how to get results', async ({ page }) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/?data=device', 390, 'light')
  await expect(page.getByText('No results from this device yet')).toBeVisible()
  await expect(page.getByRole('link', { name: 'Open the Run page' })).toHaveAttribute(
    'href',
    '/run/',
  )
  await chooseDataset(page, 'Published')
  await expect(page.locator('#glance')).toBeVisible()
  expect(problems.errors).toEqual([])
})

test('a phone width offers no runs and says why', async ({ page }) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/run/', 390, 'light')
  await expect(
    page.getByRole('heading', { name: 'The benchmark runs on desktop browsers' }),
  ).toBeVisible()
  await expect(page.getByText('Runs are offered on desktop browsers')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Start/ })).toHaveCount(0)
  await expect(page.locator('#device').getByText('Import JSON')).toBeVisible()
  await expect(page.locator('#device')).toContainText(
    'exported from this page on a desktop browser',
  )
  expect(problems.errors).toEqual([])
})

test.describe('on a touch screen', () => {
  test.use({ hasTouch: true })

  test('a wide window offers no runs either', async ({ page }) => {
    await openSite(page, '/run/', 1280, 'light')
    expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true)
    await expect(page.getByText('Runs are offered on desktop browsers')).toBeVisible()
    await expect(page.getByRole('button', { name: /^Start/ })).toHaveCount(0)
  })
})
