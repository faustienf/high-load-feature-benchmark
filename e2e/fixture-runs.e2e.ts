import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { build, preview } from 'vite'
import type { PreviewServer } from 'vite'
import { expectCommits } from '../src/core/expectedCommits.ts'
import { readScenario } from '../src/core/scenario.ts'
import { createSchedule } from '../src/core/schedule.ts'
import { componentKinds } from '../src/core/types.ts'
import type { RunPacing } from '../src/harness/runner/pacing.ts'
import {
  captureBench,
  expectCleanRun,
  readBenchState,
  toleratedUnattributedCommits,
} from './benchPage.ts'
import type { BenchCapture, MessageOf } from './benchPage.ts'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const configFile = fileURLToPath(new URL('../vite.config.ts', import.meta.url))
const fixturePage = 'test/fixtures/runner-page/index.html'
const previewHost = '127.0.0.1'
const smallScenario = { users: '60', seconds: '6', rate: '100' }
const deadlineTag = { tag: '@deadline' }
const smallSchedule = createSchedule(readScenario(new URLSearchParams(smallScenario)))

type FixtureRun = { tech: string; pace: RunPacing; runId: string }

const fixtureSite: { server: PreviewServer | null; origin: string } = { server: null, origin: '' }

test.describe.configure({ mode: 'serial' })

async function buildProductionFixturePage(outDir: string) {
  const inheritedNodeEnv = process.env.NODE_ENV
  process.env.NODE_ENV = 'production'
  try {
    await build({
      configFile,
      root: repoRoot,
      logLevel: 'warn',
      build: {
        outDir,
        emptyOutDir: true,
        rolldownOptions: { input: fileURLToPath(new URL(`../${fixturePage}`, import.meta.url)) },
      },
    })
  } finally {
    if (inheritedNodeEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = inheritedNodeEnv
  }
}

test.beforeAll(async () => {
  test.setTimeout(180_000)
  const outDir = test.info().outputPath('fixture-runner-page')
  await buildProductionFixturePage(outDir)
  const server = await preview({
    configFile,
    root: repoRoot,
    logLevel: 'warn',
    build: { outDir },
    preview: { host: previewHost, port: 0 },
  })
  const address = server.httpServer.address()
  if (typeof address !== 'object' || address === null) throw new Error('the preview has no port')
  fixtureSite.server = server
  fixtureSite.origin = `http://${previewHost}:${address.port}`
})

test.afterAll(async () => {
  await fixtureSite.server?.close()
})

async function runFixture(page: Page, run: FixtureRun): Promise<BenchCapture> {
  const bench = await captureBench(page)
  const params = new URLSearchParams({
    ...smallScenario,
    tech: run.tech,
    mode: 'count',
    pace: run.pace,
    runId: run.runId,
    autostart: '1',
  })
  await page.goto(`${fixtureSite.origin}/${fixturePage}?${params.toString()}`)
  await bench.next('done')
  expect(bench.consoleErrors).toEqual([])
  return bench
}

function lastDone(bench: BenchCapture): MessageOf<'done'> {
  const done = bench.messages.at(-1)
  if (done?.type !== 'done') throw new Error('the run did not end with a done message')
  return done
}

test.describe('a binding that re-renders through useReducer from a store listener', () => {
  for (const pace of ['drain', 'realtime'] as const) {
    test(
      `has nearly every commit credited to its event in a ${pace} count run`,
      deadlineTag,
      async ({ page }) => {
        const run: FixtureRun = { tech: 'reducer-listener', pace, runId: `fixture-${pace}` }
        const bench = await runFixture(page, run)
        const done = expectCleanRun(bench.messages, {
          runId: run.runId,
          mode: 'count',
          minSamples: pace === 'drain' ? 0 : 4,
          technology: run.tech,
          allowsFewUnattributedCommits: true,
        })
        const expectedCommits = expectCommits(smallSchedule, 1)
        for (const kind of componentKinds) {
          expect(done.summary.renders[kind], kind).toEqual({
            ...expectedCommits[kind],
            wastedRenders: 0,
          })
        }
        expect(await readBenchState(page)).toBe(done.status)
      },
    )
  }
})

test.describe('a store that notifies on its own timer one millisecond later', () => {
  test(
    'fails a drain count run with more unattributed commits than the gate tolerates',
    deadlineTag,
    async ({ page }) => {
      const bench = await runFixture(page, {
        tech: 'late-timer',
        pace: 'drain',
        runId: 'fixture-late-drain',
      })
      const done = lastDone(bench)
      expect(done.status).toBe('failed')
      expect(done.summary.mismatchCount).toBe(0)
      expect(done.summary.unattributedCommits).toBeGreaterThan(toleratedUnattributedCommits)
      await expect(page.locator('[data-count-report]')).toHaveAttribute('data-count-report', 'fail')
    },
  )
})
