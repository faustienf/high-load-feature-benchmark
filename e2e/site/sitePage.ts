import { expect } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

export type Theme = 'light' | 'dark'

export type SitePath = '/' | '/methodology/' | '/run/'

export const sitePaths: readonly SitePath[] = ['/', '/methodology/', '/run/']

export const themes: readonly Theme[] = ['light', 'dark']

export const layoutWidths = [360, 390, 768, 1024, 1280] as const

const viewportHeightByWidth: Readonly<Record<number, number>> = {
  360: 780,
  390: 844,
  768: 1024,
  1024: 768,
  1280: 800,
}

export function viewportOf(width: number) {
  return { width, height: viewportHeightByWidth[width] ?? 800 }
}

export type PageProblems = { readonly errors: readonly string[] }

export function collectPageProblems(page: Page): PageProblems {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  return { errors }
}

export async function openSite(page: Page, path: string, width: number, theme: Theme) {
  await page.setViewportSize(viewportOf(width))
  await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
  await page.goto(path)
  await expect(page.locator('main#main')).toBeVisible()
  await waitUntilSettled(page)
}

function pendingContentInView() {
  const pending = [
    ...[...document.querySelectorAll('[role=status]')].filter((element) =>
      (element.textContent ?? '').startsWith('Loading'),
    ),
    ...document.querySelectorAll('[data-chart-id]:empty'),
  ]
  return pending.filter((element) => {
    const rect = element.getBoundingClientRect()
    return rect.bottom > 0 && rect.top < window.innerHeight && rect.height > 0
  }).length
}

function nextFrames() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
  })
}

export async function waitUntilSettled(page: Page) {
  await page.evaluate(nextFrames)
  await expect.poll(() => page.evaluate(pendingContentInView), { timeout: 15_000 }).toBe(0)
  await page.evaluate(nextFrames)
}

type ScrollStep = () => Promise<void>

const mostScrollSteps = 400

export async function scrollThrough(
  page: Page,
  onStep: ScrollStep = async () => {},
  stepRatio = 0.75,
) {
  let top = 0
  for (let step = 0; step < mostScrollSteps; step += 1) {
    await page.evaluate((y) => window.scrollTo(0, y), top)
    await waitUntilSettled(page)
    await onStep()
    const { scrollHeight, viewHeight } = await page.evaluate(() => ({
      scrollHeight: document.documentElement.scrollHeight,
      viewHeight: window.innerHeight,
    }))
    if (top + viewHeight >= scrollHeight - 1) return
    top = Math.min(top + Math.round(viewHeight * stepRatio), scrollHeight - viewHeight)
  }
  throw new Error('the page kept growing while scrolling through it')
}

export function libraryChip(page: Page, technology: string) {
  return page.locator(`ul[aria-label="Library filter"] [data-tech="${technology}"]`)
}

export async function toggleInFilterDialog(page: Page, technology: string) {
  const label = (await libraryChip(page, technology).textContent()) ?? ''
  await page.getByRole('button', { name: /^Filter / }).click()
  const dialog = page.getByRole('dialog', { name: 'Filter libraries' })
  await dialog.getByRole('checkbox', { name: label, exact: true }).click()
  await dialog.getByRole('button', { name: 'Done' }).click()
}

export async function revealEverything(page: Page) {
  await scrollThrough(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  await waitUntilSettled(page)
}

export async function openDisclosures(page: Page) {
  const opened = await page.evaluate(() => {
    const closed = [...document.querySelectorAll('main details:not([open])')]
    for (const details of closed) details.setAttribute('open', '')
    return closed.length
  })
  await waitUntilSettled(page)
  return opened
}

export type OverflowReport = {
  viewportWidth: number
  pageScrollWidth: number
  offenders: string[]
}

export function readHorizontalOverflow(): OverflowReport {
  const viewportWidth = document.documentElement.clientWidth
  const tolerance = 0.5

  function describe(element: Element) {
    const tag = element.tagName.toLowerCase()
    const id = element.id === '' ? '' : `#${element.id}`
    const classes = (element.getAttribute('class') ?? '').split(/\s+/).slice(0, 4).join('.')
    const section = element.closest('section[id]')?.id ?? 'outside sections'
    const rect = element.getBoundingClientRect()
    const text = (element.textContent ?? '').trim().slice(0, 40)
    return `${section} > ${tag}${id}${classes === '' ? '' : `.${classes}`} [${Math.round(rect.left)}..${Math.round(rect.right)}] "${text}"`
  }

  function isScroller(style: CSSStyleDeclaration) {
    return style.overflowX === 'auto' || style.overflowX === 'scroll'
  }

  function isWithinViewport(rect: DOMRect) {
    return rect.left >= -tolerance && rect.right <= viewportWidth + tolerance
  }

  function isVisuallyHidden(element: Element) {
    for (let node: Element | null = element; node !== null; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (style.clipPath === 'inset(50%)' || style.clip === 'rect(0px, 0px, 0px, 0px)') return true
    }
    return false
  }

  type Containment = 'scroll lane' | 'clipped' | 'scroller' | 'none'

  function containmentOf(element: Element): Containment {
    for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
      const style = getComputedStyle(parent)
      if (style.overflowX === 'visible') continue
      if (!isWithinViewport(parent.getBoundingClientRect())) continue
      if (!isScroller(style)) return 'clipped'
      return parent.hasAttribute('data-scroll-lane') ? 'scroll lane' : 'scroller'
    }
    return 'none'
  }

  const offenders: string[] = []
  for (const element of document.body.querySelectorAll('*')) {
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden') continue
    if (
      isScroller(style) &&
      !element.hasAttribute('data-scroll-lane') &&
      element.scrollWidth > element.clientWidth + 1
    ) {
      offenders.push(`scrolls sideways outside a scroll lane: ${describe(element)}`)
      continue
    }
    const rect = element.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0 || isWithinViewport(rect)) continue
    if (isVisuallyHidden(element)) continue
    const containment = containmentOf(element)
    if (containment === 'scroll lane') continue
    offenders.push(
      containment === 'clipped'
        ? `cut off at the viewport edge outside a scroll lane: ${describe(element)}`
        : `wider than the viewport: ${describe(element)}`,
    )
  }
  return {
    viewportWidth,
    pageScrollWidth: document.documentElement.scrollWidth,
    offenders,
  }
}

export type DrawnChart = { id: string; technologies: string[] }

export function readDrawnCharts(): DrawnChart[] {
  return [...document.querySelectorAll<HTMLElement>('[data-chart-id]')].map((chart) => ({
    id: chart.dataset.chartId ?? '',
    technologies: [...chart.querySelectorAll<SVGElement>('[data-tech]')].map(
      (group) => group.dataset.tech ?? '',
    ),
  }))
}

export async function chartReadout(page: Page, plot: Locator) {
  const id = await plot.getAttribute('aria-describedby')
  if (id === null) throw new Error('the chart names no readout')
  return page.locator(`[id="${id}"]`)
}

export const chartScaleCount = 4

export async function pointOnScale(plot: Locator, technology: string, scale: number) {
  const box = await plot.locator(`[data-tech="${technology}"]`).boundingBox()
  const plotBox = await plot.boundingBox()
  if (box === null || plotBox === null) throw new Error(`the chart does not draw ${technology}`)
  return {
    x: box.x + ((scale - 0.5) / chartScaleCount) * box.width,
    y: plotBox.y + plotBox.height / 4,
  }
}
