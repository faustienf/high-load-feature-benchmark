import { expect, test } from '@playwright/test'
import { captureBench, expectCleanRun, readBenchState, runUrl } from './benchPage.ts'
import { selectedTechnologies } from './gatePlan.ts'

const smallScenario = { users: '60', rate: '100' }
const deadlineTag = { tag: '@deadline' }

for (const tech of selectedTechnologies()) {
  test.describe(`${tech} smoke`, () => {
    test(
      'a manual run starts, finishes without console errors and restarts',
      deadlineTag,
      async ({ page }) => {
        const runId = `smoke-manual-${tech}`
        const bench = await captureBench(page)
        await page.goto(runUrl({ ...smallScenario, tech, seconds: '4', runId }))
        await expect.poll(() => readBenchState(page)).toBe('idle')
        await page.getByRole('button', { name: 'Start' }).click()
        await expect(page.locator('[data-board]')).toBeVisible()
        await expect(page.getByText('Run complete')).toBeVisible({ timeout: 30_000 })
        await expect(page.locator('[data-count-report]')).not.toHaveAttribute(
          'data-count-report',
          'fail',
        )
        expect(await readBenchState(page)).toBe('done')
        expectCleanRun(bench.messages, { runId, mode: 'manual', minSamples: 4, technology: tech })
        expect(bench.consoleErrors).toEqual([])

        await page.getByRole('link', { name: 'Restart' }).click()
        await page.waitForURL(/autostart=1/)
        await expect(page.locator('[data-board]')).toBeVisible()
        await expect(page.getByText('Run complete')).toBeVisible({ timeout: 30_000 })
        expect(bench.consoleErrors).toEqual([])
      },
    )

    test(
      'a top-level run reports ready, samples and a clean done',
      deadlineTag,
      async ({ page }) => {
        const runId = `smoke-top-${tech}`
        const bench = await captureBench(page)
        await page.goto(runUrl({ ...smallScenario, tech, seconds: '6', mode: 'top', runId }))
        await bench.next('done')
        expectCleanRun(bench.messages, { runId, mode: 'top', minSamples: 6, technology: tech })
        expect(await readBenchState(page)).toBe('done')
        expect(bench.consoleErrors).toEqual([])
      },
    )
  })
}
