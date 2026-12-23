import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  chartReadout,
  chartScaleCount,
  collectPageProblems,
  openSite,
  pointOnScale,
  readDrawnCharts,
  waitUntilSettled,
} from './sitePage.ts'

const plots = '#key-metrics [data-chart-id]'

type ChartPaint = { id: string; surface: string; field: string; column: string; label: string }

function readChartPaints(): ChartPaint[] {
  return [...document.querySelectorAll<HTMLElement>('[data-chart-id]')].map((chart) => {
    function paintOf(selector: string, property: string) {
      const element = chart.querySelector(selector)
      return element === null ? '' : getComputedStyle(element).getPropertyValue(property)
    }
    return {
      id: chart.dataset.chartId ?? '',
      surface: paintOf('svg', 'background-color'),
      field: paintOf('svg > path', 'stroke'),
      column: paintOf('linearGradient stop', 'stop-color'),
      label: paintOf('svg ~ span', 'color'),
    }
  })
}

function markDrawings() {
  const drawings = document.querySelectorAll('[data-chart-id] svg')
  for (const drawing of drawings) drawing.setAttribute('data-theme-probe', '')
  return drawings.length
}

function countMarkedDrawings() {
  return document.querySelectorAll('[data-chart-id] svg[data-theme-probe]').length
}

function readPlotFit(plot: Element) {
  const roundingPx = 1
  const figure = plot.closest('figure')
  if (figure === null) throw new Error('the chart is outside a figure')
  const { right } = figure.getBoundingClientRect()
  const labels = [...plot.querySelectorAll('svg ~ span')]
  return {
    hasAxisLabels: labels.length > 0,
    cutLabels: labels.filter((label) => label.getBoundingClientRect().right > right + roundingPx)
      .length,
    scrollsSideways: figure.scrollWidth > figure.clientWidth,
    isInScrollLane: plot.closest('[data-scroll-lane]') !== null,
  }
}

const wholePlot = {
  hasAxisLabels: true,
  cutLabels: 0,
  scrollsSideways: false,
  isInScrollLane: false,
}

async function openKeyMetrics(page: Page, width: number) {
  await openSite(page, '/', width, 'light')
  await page.locator('#key-metrics').scrollIntoViewIfNeeded()
  await waitUntilSettled(page)
  await expect(page.locator(plots).first()).toBeVisible()
}

async function chooseTheme(page: Page, name: string) {
  await page
    .locator('header label')
    .filter({ has: page.getByRole('radio', { name }) })
    .click()
}

test('a phone shows one key metric at a time, whole and without a sideways scroll', async ({
  page,
}) => {
  const problems = collectPageProblems(page)
  await openKeyMetrics(page, 360)
  const metrics = page.getByRole('radiogroup', { name: 'Metric' }).locator('label')
  const metricCount = await metrics.count()
  expect(metricCount).toBeGreaterThan(1)
  const shown = new Set<string>()
  for (let index = 0; index < metricCount; index += 1) {
    await metrics.nth(index).click()
    await waitUntilSettled(page)
    await expect(page.locator(plots)).toHaveCount(1)
    const [chart] = await page.evaluate(readDrawnCharts)
    expect(chart?.technologies.length, chart?.id).toBeGreaterThan(0)
    expect(await page.locator(plots).evaluate(readPlotFit), chart?.id).toEqual(wholePlot)
    for (const technology of chart?.technologies ?? []) {
      const point = await pointOnScale(page.locator(plots), technology, chartScaleCount)
      await page.mouse.move(point.x, point.y)
      const scale = page.locator('[data-pointed-caption]').getByText(`· Scale ${chartScaleCount}`, {
        exact: true,
      })
      const cutPx = await scale.evaluate((text) => text.scrollWidth - text.clientWidth)
      expect(cutPx, `${chart?.id} ${technology}`).toBe(0)
    }
    shown.add(chart?.id ?? '')
  }
  expect(shown.size).toBe(metricCount)
  expect(problems.errors).toEqual([])
})

test('a wide page shows every key metric at once, each plot whole', async ({ page }) => {
  const problems = collectPageProblems(page)
  await openKeyMetrics(page, 1280)
  const charts = await page.evaluate(readDrawnCharts)
  expect(charts.length).toBeGreaterThan(1)
  const technologies = charts[0]?.technologies ?? []
  expect(technologies.length).toBeGreaterThan(1)
  for (const [index, chart] of charts.entries()) {
    expect(chart.technologies, chart.id).toEqual(technologies)
    expect(await page.locator(plots).nth(index).evaluate(readPlotFit), chart.id).toEqual(wholePlot)
  }
  expect(problems.errors).toEqual([])
})

test('switching the theme recolors the charts in place', async ({ page }) => {
  const problems = collectPageProblems(page)
  await openKeyMetrics(page, 1280)
  const light = await page.evaluate(readChartPaints)
  expect(light.length).toBeGreaterThan(0)
  const drawingCount = await page.evaluate(markDrawings)
  expect(drawingCount).toBe(light.length)

  await chooseTheme(page, 'Dark theme')
  await expect
    .poll(async () => {
      const dark = await page.evaluate(readChartPaints)
      return light.filter(({ surface, field, column, label }, index) => {
        const now = dark[index]
        return (
          now?.surface !== surface &&
          now?.field !== field &&
          now?.column !== column &&
          now?.label !== label
        )
      }).length
    })
    .toBe(light.length)
  expect(await page.evaluate(countMarkedDrawings)).toBe(drawingCount)

  await chooseTheme(page, 'Light theme')
  await expect.poll(() => page.evaluate(readChartPaints)).toEqual(light)
  expect(await page.evaluate(countMarkedDrawings)).toBe(drawingCount)
  expect(problems.errors).toEqual([])
})

test('a click and a drag pick the app scale of one chart, hovering does not', async ({ page }) => {
  const problems = collectPageProblems(page)
  await openKeyMetrics(page, 1280)
  const plot = page.locator(plots).first()
  await plot.scrollIntoViewIfNeeded()
  const readout = await chartReadout(page, plot)
  const otherReadout = await chartReadout(page, page.locator(plots).nth(1))
  const lastScale = `Scale ${chartScaleCount} ·`
  await expect(readout).toContainText(lastScale)
  const [first, second] = (await page.evaluate(readDrawnCharts))[0]?.technologies ?? []
  if (first === undefined || second === undefined) throw new Error('the chart draws one library')
  const figure = page.locator('#key-metrics figure').first()
  const values = await figure.innerText()

  const scaleOne = await pointOnScale(plot, first, 1)
  await page.mouse.move(scaleOne.x, scaleOne.y)
  await expect(readout).toContainText(lastScale)

  const scaleTwo = await pointOnScale(plot, second, 2)
  await page.mouse.click(scaleTwo.x, scaleTwo.y)
  await expect(readout).toContainText('Scale 2 ·')
  await plot.evaluate((element, { x, y }) => {
    const init = { bubbles: true, clientX: x, clientY: y, pointerType: 'mouse' }
    element.dispatchEvent(new PointerEvent('click', init))
  }, scaleOne)
  await expect(readout, 'the release picks nothing the press did not').toContainText('Scale 2 ·')
  expect(await figure.innerText()).not.toBe(values)
  await expect(otherReadout).toContainText(lastScale)

  const scaleThree = await pointOnScale(plot, second, 3)
  const plotTop = (await plot.boundingBox())?.y ?? 0
  await page.mouse.down()
  await page.mouse.move(scaleThree.x, scaleThree.y, { steps: 4 })
  await expect(readout).toContainText('Scale 3 ·')
  await page.mouse.move(scaleThree.x, plotTop - 40, { steps: 4 })
  await page.mouse.up()
  await page.mouse.move(scaleOne.x, scaleOne.y, { steps: 4 })
  await expect(readout).toContainText('Scale 3 ·')
  expect(problems.errors).toEqual([])
})

test('hovering a dot reads its level on the axis and the numbers of its column', async ({
  page,
}) => {
  const problems = collectPageProblems(page)
  await openKeyMetrics(page, 1280)
  const plot = page.locator(plots).first()
  await plot.scrollIntoViewIfNeeded()
  const caption = plot.locator('[data-pointed-caption]')
  const level = plot.locator('svg ~ span.text-accent')
  const [first, second] = (await page.evaluate(readDrawnCharts))[0]?.technologies ?? []
  if (first === undefined || second === undefined) throw new Error('the chart draws one library')
  await expect(caption).toHaveCount(0)

  const high = await pointOnScale(plot, first, 1)
  await page.mouse.move(high.x, high.y)
  await expect(caption).toContainText('Scale 1')
  await expect(level).toHaveText(/^≈/)
  const captionOfFirst = await caption.innerText()
  const highLevel = await level.innerText()

  await page.mouse.move(high.x, high.y + 60)
  await expect(level).not.toHaveText(highLevel)
  expect(await caption.innerText()).toBe(captionOfFirst)

  const other = await pointOnScale(plot, second, 3)
  await page.mouse.move(other.x, other.y)
  await expect(caption).toContainText('Scale 3')
  expect(await plot.evaluate(readPlotFit)).toEqual(wholePlot)

  await page.mouse.down()
  await page.mouse.move(other.x, other.y - 300, { steps: 4 })
  await page.mouse.up()
  await expect(caption).toHaveCount(0)
  await expect(level).toHaveCount(0)
  expect(problems.errors).toEqual([])
})

test('the arrow keys pick the app scale and stop at both ends', async ({ page }) => {
  const problems = collectPageProblems(page)
  await openKeyMetrics(page, 1280)
  const plot = page.locator(plots).first()
  const readout = await chartReadout(page, plot)
  await plot.focus()
  const steps = [
    { key: 'ArrowRight', scale: chartScaleCount },
    { key: 'ArrowLeft', scale: chartScaleCount - 1 },
    { key: 'Home', scale: 1 },
    { key: 'ArrowLeft', scale: 1 },
    { key: 'ArrowRight', scale: 2 },
    { key: 'End', scale: chartScaleCount },
  ]
  for (const { key, scale } of steps) {
    await page.keyboard.press(key)
    await expect(readout, key).toContainText(`Scale ${scale} ·`)
  }
  await expect(plot).toBeFocused()
  expect(problems.errors).toEqual([])
})
