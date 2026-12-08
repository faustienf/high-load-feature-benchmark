import { expect, test } from '@playwright/test'
import { captureBench, runUrl } from './benchPage.ts'

test.use({
  launchOptions: {
    args: [
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      '--js-flags=--expose-gc',
      '--enable-precise-memory-info',
    ],
  },
})

test(
  'lab mode with gc and precise memory measures the mount heap',
  { tag: '@deadline' },
  async ({ page }) => {
    const bench = await captureBench(page)
    await page.goto(
      runUrl({
        tech: 'reference',
        mode: 'lab',
        users: '60',
        seconds: '6',
        rate: '100',
        runId: 'heap-1',
      }),
    )
    const done = await bench.next('done')
    expect(done.status).toBe('done')
    expect(done.summary.environment).toMatchObject({ isGcExposed: true, isPreciseMemoryInfo: true })
    expect(done.summary.mount?.heapMb).not.toBeNull()
  },
)
