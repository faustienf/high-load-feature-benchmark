import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { captureBench, runUrl } from './benchPage.ts'

type ThemeSnapshot = { theme: string | null; colorScheme: string; canvas: string }

type ThemeTrace = { firstFrame: ThemeSnapshot | null; changesAfterFirstFrame: string[] }

const lightCanvas = 'rgb(244, 243, 238)'
const darkCanvas = 'rgb(13, 14, 15)'
const boardBackground = 'rgb(243, 241, 251)'
const shortRun = { tech: 'reference', users: '60', seconds: '2', rate: '100' }

async function traceTheme(page: Page, storedTheme: string | null) {
  await page.addInitScript((stored) => {
    if (stored !== null) localStorage.setItem('theme', stored)
    const trace: ThemeTrace = { firstFrame: null, changesAfterFirstFrame: [] }
    Reflect.set(window, '__themeTrace', trace)
    new MutationObserver((records) => {
      if (trace.firstFrame === null) return
      for (const record of records) {
        if (record.target === document.documentElement) {
          trace.changesAfterFirstFrame.push(document.documentElement.dataset.theme ?? 'none')
        }
      }
    }).observe(document, { attributes: true, attributeFilter: ['data-theme'], subtree: true })
    requestAnimationFrame(() => {
      const root = document.documentElement
      const probe = document.createElement('div')
      probe.className = 'bg-canvas'
      root.append(probe)
      trace.firstFrame = {
        theme: root.dataset.theme ?? null,
        colorScheme: getComputedStyle(root).colorScheme,
        canvas: getComputedStyle(probe).backgroundColor,
      }
      probe.remove()
    })
  }, storedTheme)
}

function readTrace(page: Page) {
  return page.evaluate(() => Reflect.get(window, '__themeTrace') as ThemeTrace)
}

async function backgroundOf(page: Page, selector: string) {
  return page.locator(selector).evaluate((element) => getComputedStyle(element).backgroundColor)
}

test.describe('on a dark system', () => {
  test.use({ colorScheme: 'dark' })

  for (const mode of ['top', 'count']) {
    test(`${mode} mode is light from the first frame`, async ({ page }) => {
      await traceTheme(page, 'dark')
      const bench = await captureBench(page)
      await page.goto(runUrl({ ...shortRun, mode, runId: `theme-${mode}` }))
      await bench.next('done')
      const trace = await readTrace(page)
      expect(trace.firstFrame).toEqual({
        theme: 'light',
        colorScheme: 'light',
        canvas: lightCanvas,
      })
      expect(trace.changesAfterFirstFrame).toEqual([])
      expect(await backgroundOf(page, 'body')).toBe(lightCanvas)
      expect(await backgroundOf(page, '[data-board]')).toBe(boardBackground)
    })
  }

  test('manual mode follows the system theme around a light board', async ({ page }) => {
    await traceTheme(page, null)
    await page.goto(runUrl({ ...shortRun, autostart: '1' }))
    await expect(page.locator('[data-board]')).toBeVisible()
    const trace = await readTrace(page)
    expect(trace.firstFrame).toEqual({ theme: null, colorScheme: 'light dark', canvas: darkCanvas })
    expect(trace.changesAfterFirstFrame).toEqual([])
    expect(await backgroundOf(page, 'body')).toBe(darkCanvas)
    expect(await backgroundOf(page, '[data-board]')).toBe(boardBackground)
  })
})

test('manual mode follows a stored dark theme on a light system, the board stays light', async ({
  page,
}) => {
  await traceTheme(page, 'dark')
  await page.goto(runUrl({ ...shortRun, autostart: '1' }))
  await expect(page.locator('[data-board]')).toBeVisible()
  const trace = await readTrace(page)
  expect(trace.firstFrame).toEqual({ theme: 'dark', colorScheme: 'dark', canvas: darkCanvas })
  expect(trace.changesAfterFirstFrame).toEqual([])
  expect(await backgroundOf(page, '[data-board]')).toBe(boardBackground)
})
