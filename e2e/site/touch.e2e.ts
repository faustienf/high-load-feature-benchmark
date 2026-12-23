import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'
import {
  chartReadout,
  chartScaleCount,
  collectPageProblems,
  openSite,
  pointOnScale,
  waitUntilSettled,
} from './sitePage.ts'

test.use({ hasTouch: true })

type Point = { x: number; y: number }

const dragSteps = 16

const restBeforeLiftMs = 100

const edgeInset = 3

const verticalSwipePx = 180

async function touchDrag(page: Page, from: Point, to: Point) {
  const session = await page.context().newCDPSession(page)
  await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] })
  for (let step = 1; step <= dragSteps; step += 1) {
    const share = step / dragSteps
    const point = { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
    await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [point] })
  }
  await page.waitForTimeout(restBeforeLiftMs)
  await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await session.detach()
}

async function edgesOf(target: Locator) {
  await target.scrollIntoViewIfNeeded()
  const box = await target.boundingBox()
  if (box === null) throw new Error('the drag target is not rendered')
  const y = box.y + box.height / 2
  return {
    left: { x: box.x + edgeInset, y },
    right: { x: box.x + box.width - edgeInset, y },
  }
}

async function dragAcross(page: Page, target: Locator, direction: 'right' | 'left') {
  const { left, right } = await edgesOf(target)
  if (direction === 'right') await touchDrag(page, left, right)
  else await touchDrag(page, right, left)
  await waitUntilSettled(page)
}

test('a finger drag along a heatmap strip moves the selection to the block under it', async ({
  page,
}) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/', 390, 'light')
  await page.locator('#heatmap').scrollIntoViewIfNeeded()
  await waitUntilSettled(page)
  const strip = page.locator('#heatmap [role=group]:has(> button[aria-pressed])').first()
  const blocks = strip.locator(':scope > button')
  const blockCount = await blocks.count()
  expect(blockCount).toBeGreaterThan(2)

  await dragAcross(page, strip, 'right')
  await expect(blocks.nth(blockCount - 1)).toHaveAttribute('aria-pressed', 'true')
  await dragAcross(page, strip, 'left')
  await expect(blocks.first()).toHaveAttribute('aria-pressed', 'true')
  expect(await page.evaluate(() => window.scrollX)).toBe(0)
  expect(problems.errors).toEqual([])
})

test('a finger drag across the ramp chart moves the selected second', async ({ page }) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/methodology/', 390, 'light')
  const slider = page.locator('#scenario [role=slider][aria-label="Second of the run"]')
  const seconds = Number(await slider.getAttribute('aria-valuemax'))
  expect(seconds).toBeGreaterThan(2)

  await dragAcross(page, slider, 'left')
  await expect(slider).toHaveAttribute('aria-valuenow', '1')
  await dragAcross(page, slider, 'right')
  await expect(slider).toHaveAttribute('aria-valuenow', String(seconds))
  expect(await page.evaluate(() => window.scrollX)).toBe(0)
  expect(problems.errors).toEqual([])
})

test('a tap, a finger drag and the scale switch pick the app scale of a key metric chart', async ({
  page,
}) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/', 390, 'light')
  await page.locator('#key-metrics').scrollIntoViewIfNeeded()
  await waitUntilSettled(page)
  const plot = page.locator('#key-metrics [data-chart-id]')
  await plot.scrollIntoViewIfNeeded()
  const readout = await chartReadout(page, plot)
  await expect(readout).toBeVisible()
  await expect(readout).toContainText(`Scale ${chartScaleCount} ·`)

  const group = plot.locator('[data-tech]').first()
  const technology = (await group.getAttribute('data-tech')) ?? ''
  const tapped = await pointOnScale(plot, technology, 2)
  const caption = plot.locator('[data-pointed-caption]')
  await expect(caption).toHaveCount(0)
  await page.touchscreen.tap(tapped.x, tapped.y)
  await expect(readout).toContainText('Scale 2 ·')
  await expect(caption).toContainText('Scale 2')

  await dragAcross(page, plot, 'left')
  await expect(readout).toContainText('Scale 1 ·')
  await dragAcross(page, plot, 'right')
  await expect(readout).toContainText(`Scale ${chartScaleCount} ·`)

  const scales = page.locator('#key-metrics').getByRole('radiogroup', { name: 'app scale' })
  await expect(caption).toContainText(`Scale ${chartScaleCount}`)
  await scales.locator('label').nth(1).tap()
  await expect(readout).toContainText('Scale 2 ·')
  await expect(caption).toHaveCount(0)
  expect(await page.evaluate(() => window.scrollX)).toBe(0)
  expect(problems.errors).toEqual([])
})

test('a finger that scrolls the page from a key metric chart keeps its app scale', async ({
  page,
}) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/', 390, 'light')
  await page.locator('#key-metrics').scrollIntoViewIfNeeded()
  await waitUntilSettled(page)
  const plot = page.locator('#key-metrics [data-chart-id]')
  const readout = await chartReadout(page, plot)
  const { left } = await edgesOf(plot)
  const scrolledFrom = await page.evaluate(() => window.scrollY)

  await touchDrag(page, left, { x: left.x, y: left.y - verticalSwipePx })
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(scrolledFrom)
  await expect(readout).toContainText(`Scale ${chartScaleCount} ·`)
  expect(problems.errors).toEqual([])
})
