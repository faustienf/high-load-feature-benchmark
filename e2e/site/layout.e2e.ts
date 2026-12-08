import { expect, test } from '@playwright/test'
import {
  collectPageProblems,
  layoutWidths,
  openDisclosures,
  openSite,
  readHorizontalOverflow,
  scrollThrough,
  sitePaths,
  themes,
} from './sitePage.ts'

for (const path of sitePaths) {
  for (const theme of themes) {
    for (const width of layoutWidths) {
      test(`${path} at ${width} px in ${theme} has no sideways scroll`, async ({ page }) => {
        const problems = collectPageProblems(page)
        await openSite(page, path, width, theme)
        const offenders = new Set<string>()
        await scrollThrough(page, async () => {
          const report = await page.evaluate(readHorizontalOverflow)
          expect(report.pageScrollWidth, 'page scroll width').toBeLessThanOrEqual(
            report.viewportWidth,
          )
          for (const offender of report.offenders) offenders.add(offender)
        })
        expect(await openDisclosures(page)).toBeGreaterThan(0)
        const opened = await page.evaluate(readHorizontalOverflow)
        expect(opened.pageScrollWidth, 'page scroll width').toBeLessThanOrEqual(
          opened.viewportWidth,
        )
        for (const offender of opened.offenders) offenders.add(`with details open: ${offender}`)
        expect([...offenders]).toEqual([])
        expect(problems.errors).toEqual([])
      })
    }
  }
}
