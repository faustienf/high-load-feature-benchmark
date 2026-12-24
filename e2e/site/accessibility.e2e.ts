import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  collectPageProblems,
  openDisclosures,
  openSite,
  revealEverything,
  sitePaths,
  themes,
  toggleInFilterDialog,
  waitUntilSettled,
} from './sitePage.ts'
import type { SitePath } from './sitePage.ts'

const axeWidths = [360, 1280] as const
const blockingImpacts = new Set(['serious', 'critical'])

type TargetReport = {
  undersized: string[]
  inlineInText: string[]
  toolbarControls: number
  shortToolbarControls: string[]
}

const inlineTargetsInText: Readonly<Record<SitePath, readonly string[]>> = {
  '/': [],
  '/methodology/': [],
  '/run/': [],
}

const hasToolbar: Readonly<Record<SitePath, boolean>> = {
  '/': true,
  '/methodology/': true,
  '/run/': false,
}

async function blockingViolationsOf(page: Page) {
  const results = await new AxeBuilder({ page }).analyze()
  return results.violations
    .filter((violation) => blockingImpacts.has(violation.impact ?? ''))
    .map((violation) => ({
      rule: violation.id,
      impact: violation.impact,
      help: violation.help,
      targets: violation.nodes.slice(0, 8).map((node) => ({
        target: node.target.join(' '),
        summary: node.failureSummary,
      })),
    }))
}

async function expectNoBlockingViolations(page: Page) {
  await revealEverything(page)
  await openDisclosures(page)
  expect(await blockingViolationsOf(page)).toEqual([])
}

function readTargetSizes(): TargetReport {
  const minimum = 24
  const toolbarMinimum = 44
  const interactive =
    'a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=link], [role=tab], [tabindex]:not([tabindex="-1"])'

  function isVisuallyHidden(element: Element) {
    const rect = element.getBoundingClientRect()
    return rect.width <= 1 && rect.height <= 1
  }

  function targetOf(element: Element) {
    if (element instanceof HTMLInputElement && isVisuallyHidden(element)) {
      return element.closest('label') ?? element
    }
    return element
  }

  function isRendered(element: Element) {
    const rect = element.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return false
    const style = getComputedStyle(element)
    return style.visibility !== 'hidden' && element.checkVisibility()
  }

  function isInlineInText(element: Element) {
    if (getComputedStyle(element).display !== 'inline') return false
    const block = element.parentElement
    if (block === null) return false
    const ownText = (element.textContent ?? '').trim()
    return (block.textContent ?? '').trim().length > ownText.length
  }

  function nameOf(element: Element) {
    const name =
      element.getAttribute('aria-label') ?? (element.textContent ?? '').trim().slice(0, 40)
    const section = element.closest('section[id]')?.id ?? 'outside sections'
    return `${section} > ${element.tagName.toLowerCase()} "${name}"`
  }

  function describe(element: Element, rect: DOMRect) {
    return `${nameOf(element)} ${Math.round(rect.width)}x${Math.round(rect.height)}`
  }

  const targets = [
    ...new Set([...document.querySelectorAll(interactive)].map(targetOf).filter(isRendered)),
  ]
  const rects = new Map(targets.map((target) => [target, target.getBoundingClientRect()]))
  const lineBoxes = new Map(targets.map((target) => [target, [...target.getClientRects()]]))

  function centerOf(rect: DOMRect) {
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
  }

  function circleTouchesRect(center: { x: number; y: number }, rect: DOMRect) {
    const nearestX = Math.max(rect.left, Math.min(center.x, rect.right))
    const nearestY = Math.max(rect.top, Math.min(center.y, rect.bottom))
    return Math.hypot(center.x - nearestX, center.y - nearestY) < minimum / 2
  }

  function isUndersized(rect: DOMRect) {
    return rect.width < minimum - 0.5 || rect.height < minimum - 0.5
  }

  function isSpacedApart(target: Element, rect: DOMRect) {
    const center = centerOf(rect)
    for (const [other, otherRect] of rects) {
      if (other === target || other.contains(target) || target.contains(other)) continue
      const boxes = lineBoxes.get(other) ?? [otherRect]
      if (boxes.some((box) => circleTouchesRect(center, box))) return false
      if (isUndersized(otherRect)) {
        const otherCenter = centerOf(otherRect)
        if (Math.hypot(center.x - otherCenter.x, center.y - otherCenter.y) < minimum) return false
      }
    }
    return true
  }

  const undersized: string[] = []
  const inlineInText: string[] = []
  for (const [target, rect] of rects) {
    if (!isUndersized(rect) || isSpacedApart(target, rect)) continue
    if (isInlineInText(target)) inlineInText.push(nameOf(target))
    else undersized.push(describe(target, rect))
  }

  const toolbar = document.querySelector('[role=region][aria-label="Page tools"]')
  const toolbarTargets = targets.filter((target) => toolbar?.contains(target) === true)
  const shortToolbarControls = toolbarTargets.flatMap((target) => {
    const rect = target.getBoundingClientRect()
    return rect.height < toolbarMinimum - 0.5 ? [describe(target, rect)] : []
  })

  return { undersized, inlineInText, toolbarControls: toolbarTargets.length, shortToolbarControls }
}

for (const path of sitePaths) {
  for (const theme of themes) {
    for (const width of axeWidths) {
      test(`${path} at ${width} px in ${theme} has no serious axe violations`, async ({ page }) => {
        const problems = collectPageProblems(page)
        await openSite(page, path, width, theme)
        await expectNoBlockingViolations(page)
        expect(problems.errors).toEqual([])
      })
    }
  }

  test(`${path} at 390 px has targets of at least 24 px and a 44 px toolbar`, async ({ page }) => {
    await openSite(page, path, 390, 'light')
    await revealEverything(page)
    await openDisclosures(page)
    const report = await page.evaluate(readTargetSizes)
    expect(report.undersized).toEqual([])
    expect(report.inlineInText).toEqual(inlineTargetsInText[path])
    expect(report.toolbarControls > 0).toBe(hasToolbar[path])
    expect(report.shortToolbarControls).toEqual([])
  })
}

for (const width of axeWidths) {
  test(`/ and /methodology/ at ${width} px with a library hidden have no serious axe violations`, async ({
    page,
  }) => {
    const problems = collectPageProblems(page)
    await openSite(page, '/', width, 'light')
    const chip = page.locator('ul[aria-label="Library filter"] button').nth(1)
    const technology = (await chip.getAttribute('data-tech')) ?? ''
    await ((await chip.isVisible()) ? chip.click() : toggleInFilterDialog(page, technology))
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    const filterButton = page.getByRole('button', { name: /^Filter \d+\/\d+ libraries, / })
    await expect(filterButton).toBeVisible()
    await expectNoBlockingViolations(page)

    await page.goto('/methodology/')
    await waitUntilSettled(page)
    await expectNoBlockingViolations(page)
    expect(problems.errors).toEqual([])
  })
}
