import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { collectPageProblems, mountedChartCount, openSite, scrollThrough } from './sitePage.ts'

const mostChartsOnPhone = 6

type ChartLook = { id: string; instance: number; tickColor: string; gridColor: string }

function readChartLooks(): ChartLook[] {
  return [...(window.__benchCharts?.values() ?? [])].map(({ id, chart }) => ({
    id,
    instance: chart.id,
    tickColor: String(chart.options.scales?.x?.ticks?.color),
    gridColor: String(chart.options.scales?.y?.grid?.color),
  }))
}

function markCanvases() {
  for (const canvas of document.querySelectorAll('main canvas')) {
    canvas.setAttribute('data-theme-probe', '')
  }
  return document.querySelectorAll('main canvas').length
}

function markedCanvases() {
  return {
    marked: document.querySelectorAll('main canvas[data-theme-probe]').length,
    all: document.querySelectorAll('main canvas').length,
  }
}

async function repaintedFrom(page: Page, before: readonly ChartLook[]) {
  const beforeById = new Map(before.map((look) => [look.id, look]))
  return (await page.evaluate(readChartLooks)).map((look) => {
    const previous = beforeById.get(look.id)
    return {
      id: look.id,
      instance: look.instance,
      isRepainted:
        previous !== undefined &&
        look.tickColor !== previous.tickColor &&
        look.gridColor !== previous.gridColor,
    }
  })
}

function sameInstancesRepainted(before: readonly ChartLook[]) {
  return before.map(({ id, instance }) => ({ id, instance, isRepainted: true }))
}

async function chooseTheme(page: Page, name: string) {
  await page
    .locator('header label')
    .filter({ has: page.getByRole('radio', { name }) })
    .click()
}

test('a phone mounts at most six charts at once', async ({ page }) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/', 390, 'light')
  let most = 0
  await scrollThrough(
    page,
    async () => {
      const { registered, canvases } = await page.evaluate(mountedChartCount)
      most = Math.max(most, registered, canvases)
      expect(registered).toBeLessThanOrEqual(mostChartsOnPhone)
      expect(canvases).toBeLessThanOrEqual(mostChartsOnPhone)
    },
    0.25,
  )
  expect(most).toBeGreaterThan(0)
  expect(problems.errors).toEqual([])
})

test('switching the theme repaints the mounted charts without recreating them', async ({
  page,
}) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/', 1280, 'light')
  await page.locator('#key-metrics').scrollIntoViewIfNeeded()
  await expect.poll(() => page.evaluate(() => window.__benchCharts?.size ?? 0)).toBeGreaterThan(0)
  const light = await page.evaluate(readChartLooks)
  const canvasCount = await page.evaluate(markCanvases)
  expect(canvasCount).toBe(light.length)

  await chooseTheme(page, 'Dark theme')
  await expect.poll(() => repaintedFrom(page, light)).toEqual(sameInstancesRepainted(light))
  expect(await page.evaluate(markedCanvases)).toEqual({ marked: canvasCount, all: canvasCount })

  await chooseTheme(page, 'Light theme')
  await expect.poll(() => page.evaluate(readChartLooks)).toEqual(light)
  expect(await page.evaluate(markedCanvases)).toEqual({ marked: canvasCount, all: canvasCount })
  expect(problems.errors).toEqual([])
})
