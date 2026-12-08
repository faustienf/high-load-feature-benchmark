import { expect, test } from '@playwright/test'
import { expectCommits } from '../src/core/expectedCommits.ts'
import { readScenario } from '../src/core/scenario.ts'
import { createSchedule } from '../src/core/schedule.ts'
import { componentKinds } from '../src/core/types.ts'
import type { BenchMessage } from '../src/harness/protocol.ts'
import { captureBench, expectCleanRun, readBenchState, runUrl } from './benchPage.ts'

const smallScenario = { tech: 'reference', users: '60', seconds: '6', rate: '100' }
const deadlineTag = { tag: '@deadline' }

test.describe('lab mode', () => {
  test(
    'reports ready, a sample per second and a clean done, all with the run id',
    deadlineTag,
    async ({ page }) => {
      const bench = await captureBench(page)
      await page.goto(runUrl({ ...smallScenario, mode: 'lab', runId: 'lab-1' }))
      await bench.next('done')
      expectCleanRun(bench.messages, { runId: 'lab-1', mode: 'lab', minSamples: 6 })
      expect(await readBenchState(page)).toBe('done')
      expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('light')
      expect(bench.consoleErrors).toEqual([])
    },
  )
})

test('embed mode posts the same sequence to the parent page', deadlineTag, async ({ page }) => {
  const bench = await captureBench(page)
  await page.goto('/lab/')
  await page.evaluate(
    (src) => {
      const received: unknown[] = []
      Reflect.set(window, '__received', received)
      window.addEventListener('message', (event) => {
        if (event.origin === window.location.origin) received.push(event.data)
      })
      const frame = document.createElement('iframe')
      frame.src = src
      frame.width = '1040'
      frame.height = '760'
      document.body.append(frame)
    },
    runUrl({ ...smallScenario, mode: 'embed', runId: 'embed-1' }),
  )
  await expect
    .poll(
      () =>
        page.evaluate(() =>
          (Reflect.get(window, '__received') as { type?: string }[]).some(
            (message) => message.type === 'done',
          ),
        ),
      { timeout: 60_000 },
    )
    .toBe(true)
  const received = (await page.evaluate(() => Reflect.get(window, '__received'))) as BenchMessage[]
  const fromRun = received.filter((message) => message.runId === 'embed-1')
  expectCleanRun(fromRun, { runId: 'embed-1', mode: 'embed', minSamples: 6 })
  const runFrame = page.frames().find((frame) => frame.url().includes('mode=embed'))
  expect(await runFrame?.evaluate(() => document.documentElement.dataset.theme)).toBe('light')
  expect(bench.consoleErrors).toEqual([])
})

test.describe('count mode', () => {
  test('with realtime pacing reports ready, samples and a passing count check', async ({
    page,
  }) => {
    const bench = await captureBench(page)
    await page.goto(runUrl({ ...smallScenario, mode: 'count', runId: 'count-realtime-1' }))
    await bench.next('done')
    const done = expectCleanRun(bench.messages, {
      runId: 'count-realtime-1',
      mode: 'count',
      minSamples: 6,
    })
    expect(done.summary.pacing).toBe('realtime')
    expect(done.summary.hasDeadline).toBe(false)
    await expect(page.locator('[data-count-report]')).toHaveAttribute('data-count-report', 'pass')
    expect(await readBenchState(page)).toBe('done')
    expect(bench.consoleErrors).toEqual([])
  })

  test('with drain pacing commits exactly what the core expects', async ({ page }) => {
    const bench = await captureBench(page)
    await page.goto(runUrl({ ...smallScenario, mode: 'count', pace: 'drain', runId: 'count-1' }))
    await bench.next('done')
    const done = expectCleanRun(bench.messages, { runId: 'count-1', mode: 'count', minSamples: 0 })
    const schedule = createSchedule(
      readScenario(new URLSearchParams({ users: '60', seconds: '6', rate: '100' })),
    )
    const expected = expectCommits(schedule, 1)
    expect(done.summary.pacing).toBe('drain')
    expect(done.summary.hasDeadline).toBe(false)
    for (const kind of componentKinds) {
      expect(done.summary.renders[kind], kind).toEqual({ ...expected[kind], wastedRenders: 0 })
    }
    await expect(page.locator('[data-count-report]')).toHaveAttribute('data-count-report', 'pass')
    expect(bench.consoleErrors).toEqual([])
  })
})

test.describe('manual mode', () => {
  test(
    'starts on a click, shows live status, then the summary and a passing count check',
    deadlineTag,
    async ({ page }) => {
      const bench = await captureBench(page)
      await page.goto(runUrl({ ...smallScenario, seconds: '4', runId: 'manual-1' }))
      await expect.poll(() => readBenchState(page)).toBe('idle')
      expect(bench.messages).toEqual([])
      await page.getByRole('button', { name: 'Start' }).click()
      await expect(page.locator('[data-board]')).toBeVisible()
      await expect(page.getByText(/second \d+ of 4/)).toBeVisible({ timeout: 15_000 })
      await expect(page.getByText('Run complete')).toBeVisible({ timeout: 30_000 })
      await expect(page.locator('[data-count-report]')).toHaveAttribute('data-count-report', 'pass')
      expect(await readBenchState(page)).toBe('done')
      expectCleanRun(bench.messages, { runId: 'manual-1', mode: 'manual', minSamples: 4 })
      expect(bench.consoleErrors).toEqual([])
      await page.getByRole('link', { name: 'Restart' }).click()
      await page.waitForURL(/autostart=1/)
      await expect(page.locator('[data-board]')).toBeVisible()
    },
  )

  test('fits a 360 px screen without horizontal scrolling', deadlineTag, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 })
    await page.goto(runUrl({ ...smallScenario, seconds: '2', autostart: '1' }))
    await expect(page.locator('[data-board]')).toBeVisible()
    await expect(page.getByText('Run complete')).toBeVisible({ timeout: 30_000 })
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(overflow).toBe(0)
  })
})

test.describe('errors', () => {
  type ErrorCase = { name: string; params: Record<string, string>; code: string }
  const cases: ErrorCase[] = [
    { name: 'no technology', params: { mode: 'lab' }, code: 'bad-params' },
    {
      name: 'an unknown technology',
      params: { tech: 'nope', mode: 'lab' },
      code: 'unknown-technology',
    },
    { name: 'a bad mode', params: { tech: 'reference', mode: 'fast' }, code: 'bad-params' },
    {
      name: 'drain pacing outside count mode',
      params: { tech: 'reference', mode: 'lab', pace: 'drain' },
      code: 'bad-params',
    },
    {
      name: 'a user count that is not a number',
      params: { tech: 'reference', mode: 'lab', users: 'abc' },
      code: 'bad-params',
    },
    {
      name: 'a scale above the largest app',
      params: { tech: 'reference', mode: 'count', scale: '9' },
      code: 'bad-params',
    },
    {
      name: 'a zero-second run',
      params: { tech: 'reference', mode: 'embed', seconds: '0' },
      code: 'bad-params',
    },
    {
      name: 'a CPU slowdown above the limit',
      params: { tech: 'reference', mode: 'lab', cpu: '21' },
      code: 'bad-params',
    },
    {
      name: 'a user count above the limit',
      params: { tech: 'reference', mode: 'lab', users: '40000000' },
      code: 'bad-params',
    },
    {
      name: 'a run longer than the limit',
      params: { tech: 'reference', mode: 'count', seconds: '301' },
      code: 'bad-params',
    },
    {
      name: 'a score rate above the limit',
      params: { tech: 'reference', mode: 'embed', rate: '5001' },
      code: 'bad-params',
    },
  ]
  for (const { name, params, code } of cases) {
    test(`${name} fails with ${code}`, async ({ page }) => {
      const bench = await captureBench(page)
      await page.goto(runUrl({ ...params, runId: 'error-1' }))
      const error = await bench.next('error', 10_000)
      expect(error.code).toBe(code)
      expect(error.runId).toBe('error-1')
      expect(await readBenchState(page)).toBe('failed')
      expect(bench.messages.map((message) => message.type)).toEqual(['error'])
    })
  }

  test(
    'an uncaught error before the stream fails the run at once',
    deadlineTag,
    async ({ page }) => {
      const bench = await captureBench(page)
      await page.goto(runUrl({ tech: 'reference', users: '60', mode: 'lab', runId: 'early-1' }))
      const ready = await bench.next('ready')
      expect(ready.scenario.durationMs).toBe(30_000)
      await page.evaluate(() => {
        setTimeout(() => {
          throw new Error('thrown while warming')
        })
      })
      const done = await bench.next('done', 5_000)
      expect(done.status).toBe('failed')
      expect(done.summary.delivery.delivered).toBe(0)
      expect(done.summary.mismatches).toContain('uncaught error: Error: thrown while warming')
      expect(bench.messages.map((message) => message.type)).toEqual(['ready', 'done'])
      expect(await readBenchState(page)).toBe('failed')
    },
  )

  test(
    'an uncaught error mid-run fails the run through the normal finish',
    deadlineTag,
    async ({ page }) => {
      const bench = await captureBench(page)
      await page.goto(runUrl({ ...smallScenario, mode: 'lab', runId: 'uncaught-1' }))
      await bench.next('sample')
      await page.evaluate(() => {
        setTimeout(() => {
          throw new Error('thrown on purpose')
        })
      })
      const done = await bench.next('done')
      expect(done.status).toBe('failed')
      expect(
        done.summary.mismatches.some((mismatch) => mismatch.includes('thrown on purpose')),
      ).toBe(true)
      expect(await readBenchState(page)).toBe('failed')
    },
  )
})
