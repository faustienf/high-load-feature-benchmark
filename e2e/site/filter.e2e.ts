import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  collectPageProblems,
  libraryChip,
  openDisclosures,
  openSite,
  readDrawnCharts,
  scrollThrough,
  toggleInFilterDialog,
  waitUntilSettled,
} from './sitePage.ts'

const hiddenKey = 'hiddenTechnologies'
const resultsParts = [
  '#glance',
  '#heatmap',
  '#factor-profile',
  '#key-metrics',
  '#user-scaling',
  '#memory',
  '#recomputes',
  '#internals',
  '#libraries',
]
const methodologyHero = 'section[aria-labelledby="methodology-title"]'
const methodologyParts = [methodologyHero, '#repeats', '#measurement', '#severity']
const filterWidths = [
  { width: 1280, hasChips: true },
  { width: 390, hasChips: false },
] as const

function chipsOf(page: Page) {
  return page.locator('ul[aria-label="Library filter"] button')
}

async function technologiesOnBar(page: Page) {
  return chipsOf(page).evaluateAll((chips) => chips.map((chip) => chip.dataset.tech ?? ''))
}

function techParam(page: Page) {
  return new URL(page.url()).searchParams.get('tech')
}

function readStoredHidden(page: Page) {
  return page.evaluate((key) => localStorage.getItem(key), hiddenKey)
}

async function chartedTechnologies(page: Page) {
  const charted = new Set<string>()
  await scrollThrough(page, async () => {
    for (const chart of await page.evaluate(readDrawnCharts)) {
      for (const technology of chart.technologies) charted.add(technology)
    }
  })
  return charted
}

async function expectInEveryPart(page: Page, parts: readonly string[], technology: string) {
  for (const part of parts) {
    await page.locator(part).first().scrollIntoViewIfNeeded()
    await waitUntilSettled(page)
    await expect(page.locator(`${part} [data-tech="${technology}"]`).first()).toBeAttached()
  }
}

async function expectGoneFromResults(page: Page, hidden: string, shown: readonly string[]) {
  let chartsSeen = 0
  await scrollThrough(page, async () => {
    for (const chart of await page.evaluate(readDrawnCharts)) {
      chartsSeen += 1
      expect(chart.technologies, chart.id).not.toContain(hidden)
      expect(chart.technologies.length, chart.id).toBeGreaterThan(0)
    }
    await expect(page.locator(`main [data-tech="${hidden}"]`)).toHaveCount(0)
  })
  expect(chartsSeen).toBeGreaterThan(0)
  await expectInEveryPart(page, resultsParts, shown[0] ?? '')
  await expect(page.locator('main table [data-tech]').first()).toBeAttached()
  const tableToggle = page.locator('#key-metrics').getByRole('button', { name: 'Table' }).first()
  await tableToggle.scrollIntoViewIfNeeded()
  await tableToggle.click()
  await expect(page.locator('#key-metrics table [data-tech]').first()).toBeAttached()
  await expect(page.locator(`main [data-tech="${hidden}"]`)).toHaveCount(0)
  await tableToggle.click()
}

async function expectGoneFromMethodology(page: Page, hidden: string, shown: readonly string[]) {
  await page.goto('/methodology/')
  await waitUntilSettled(page)
  await scrollThrough(page, async () => {
    await expect(page.locator(`main [data-tech="${hidden}"]`)).toHaveCount(0)
  })
  await expectInEveryPart(page, methodologyParts, shown[0] ?? '')
}

async function expectMethodologyShows(page: Page, technologies: readonly string[]) {
  await page.goto('/methodology/')
  await waitUntilSettled(page)
  await scrollThrough(page)
  for (const technology of technologies) {
    await expectInEveryPart(page, methodologyParts, technology)
  }
}

for (const { width, hasChips } of filterWidths) {
  test(`hiding a library at ${width} px removes it from both pages and survives a reload`, async ({
    page,
  }) => {
    const problems = collectPageProblems(page)
    await openSite(page, '/', width, 'light')
    const known = await technologiesOnBar(page)
    expect(known.length).toBeGreaterThan(2)
    const [first, hidden] = known
    if (first === undefined || hidden === undefined) throw new Error('the bar has no libraries')
    const shown = known.filter((technology) => technology !== hidden)
    await expectInEveryPart(page, resultsParts, hidden)
    expect(await chartedTechnologies(page)).toContain(hidden)
    await expectMethodologyShows(page, [hidden])

    await page.goto('/')
    await waitUntilSettled(page)
    const chip = libraryChip(page, hidden)
    await expect(chip).toBeVisible({ visible: hasChips })
    await (hasChips ? chip.click() : toggleInFilterDialog(page, hidden))
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    expect(techParam(page)).toBe(shown.join(','))
    await expectGoneFromResults(page, hidden, shown)

    await page.reload()
    await waitUntilSettled(page)
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    expect(techParam(page)).toBe(shown.join(','))
    expect(JSON.parse((await readStoredHidden(page)) ?? '[]')).toEqual([hidden])
    await expectGoneFromResults(page, hidden, shown)
    await expectGoneFromMethodology(page, hidden, shown)
    expect(problems.errors).toEqual([])
  })
}

test('with no library shown, both pages offer Show all', async ({ page }) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/', 1280, 'light')
  const known = await technologiesOnBar(page)
  await page.getByRole('button', { name: /^Filter libraries/ }).click()
  const sheet = page.getByRole('dialog', { name: 'Filter libraries' })
  await sheet.getByRole('button', { name: 'None', exact: true }).click()
  await sheet.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('No libraries shown', { exact: true })).toBeVisible()
  await expect(page.locator('[data-chart-id]')).toHaveCount(0)

  await page.goto('/methodology/')
  await waitUntilSettled(page)
  await expect(
    page
      .locator(methodologyHero)
      .getByText('No libraries shown: the library filter on the results page hides every library.'),
  ).toBeVisible()
  await scrollThrough(page)
  expect(await page.getByRole('button', { name: 'Show all' }).count()).toBeGreaterThan(0)

  await page.goto('/')
  await waitUntilSettled(page)
  await page.getByRole('button', { name: 'Show all' }).click()
  await expect(page.locator('#glance')).toBeVisible()
  for (const technology of known) {
    await expect(page.locator(`[data-tech="${technology}"][aria-pressed]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  }
  expect(techParam(page)).toBeNull()
  expect(await readStoredHidden(page)).toBeNull()
  expect(problems.errors).toEqual([])
})

test("a shared ?tech= link leaves the visitor's own choice alone", async ({ page }) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/', 1280, 'light')
  const known = await technologiesOnBar(page)
  const [first, second, ownHidden] = known
  if (first === undefined || second === undefined || ownHidden === undefined) {
    throw new Error('the bar has fewer than three libraries')
  }
  await page.locator(`[data-tech="${ownHidden}"][aria-pressed]`).click()
  const stored = await readStoredHidden(page)
  expect(JSON.parse(stored ?? '[]')).toEqual([ownHidden])

  await page.goto(`/?tech=${first},${second}`)
  await waitUntilSettled(page)
  for (const technology of known) {
    const isLinked = technology === first || technology === second
    await expect(page.locator(`[data-tech="${technology}"][aria-pressed]`)).toHaveAttribute(
      'aria-pressed',
      String(isLinked),
    )
  }
  await expect(page.locator('#glance tr[data-tech]')).toHaveCount(2)
  expect(await readStoredHidden(page)).toBe(stored)
  await page.reload()
  await waitUntilSettled(page)
  expect(await readStoredHidden(page)).toBe(stored)

  await page.goto(`/methodology/?tech=${first},${second}`)
  await waitUntilSettled(page)
  await expect(page.locator(`${methodologyHero} [data-tech]`)).toHaveCount(2)
  expect(await readStoredHidden(page)).toBe(stored)

  await page.goto('/')
  await waitUntilSettled(page)
  await expect(page.locator(`[data-tech="${ownHidden}"][aria-pressed]`)).toHaveAttribute(
    'aria-pressed',
    'false',
  )
  await expect(page.locator('#glance tr[data-tech]')).toHaveCount(known.length - 1)
  expect(problems.errors).toEqual([])
})

type LibraryCells = Record<string, string[]>

function readLibraryCells(technology: string): LibraryCells {
  const noValue = '–'
  const textOf = (element: Element | null | undefined) =>
    element instanceof HTMLElement ? element.innerText.replace(/\s+/g, ' ').trim() : ''

  function cellText(element: Element) {
    if (element.tagName === 'TR') return textOf(element)
    const text = textOf(element)
    if (text === noValue) return null
    return `${textOf(element.closest('tr')?.firstElementChild)}: ${text}`
  }

  const cells: LibraryCells = {}
  for (const table of document.querySelectorAll('main table')) {
    if (!table.checkVisibility({ visibilityProperty: true })) continue
    const caption = textOf(table.querySelector('caption'))
    const texts = [
      ...table.querySelectorAll(`tr[data-tech="${technology}"], td[data-tech="${technology}"]`),
    ]
      .map(cellText)
      .filter((text) => text !== null)
    if (texts.length > 0) cells[caption] = texts
  }
  for (const list of document.querySelectorAll('main ul[aria-label]:has(> li[data-tech])')) {
    if (!list.checkVisibility({ visibilityProperty: true })) continue
    const texts = [...list.querySelectorAll(`li[data-tech="${technology}"]`)].map(textOf)
    if (texts.length > 0) cells[list.getAttribute('aria-label') ?? ''] = texts
  }
  return cells
}

async function tableTextsOf(page: Page, technology: string) {
  const texts: LibraryCells = {}
  await scrollThrough(page, async () => {
    const toggles = page
      .locator('main')
      .getByRole('button', { name: 'Table', exact: true, pressed: false })
    for (const toggle of await toggles.all()) {
      if (await toggle.isVisible()) await toggle.click()
    }
    await openDisclosures(page)
    Object.assign(texts, await page.evaluate(readLibraryCells, technology))
  })
  return texts
}

test('a library prints every number in its tables and strips the same with or without the others', async ({
  page,
}) => {
  const problems = collectPageProblems(page)
  await openSite(page, '/', 1280, 'light')
  const known = await technologiesOnBar(page)
  const technology = known.at(-1)
  if (technology === undefined) throw new Error('the bar has no libraries')
  const withEveryLibrary = await tableTextsOf(page, technology)
  expect(Object.keys(withEveryLibrary).length).toBeGreaterThan(4)
  for (const caption of [/^Main-thread load/, /^Event time growth/, /^KB per component/]) {
    expect(Object.keys(withEveryLibrary)).toContainEqual(expect.stringMatching(caption))
  }

  await page.goto(`/?tech=${technology}`)
  await waitUntilSettled(page)
  const alone = await tableTextsOf(page, technology)
  expect(alone).toEqual(withEveryLibrary)
  expect(problems.errors).toEqual([])
})
