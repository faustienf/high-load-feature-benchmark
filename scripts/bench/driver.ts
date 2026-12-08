import { createServer } from 'node:net'
import { chromium } from '@playwright/test'
import type { Browser, BrowserContext, CDPSession, Page } from '@playwright/test'
import { build, preview } from 'vite'
import { harnessFailureOf } from '../../src/analysis/runRecord.ts'
import { probePage, probeSizes } from '../../src/harness/environmentProbe.ts'
import type { PageProbe } from '../../src/harness/environmentProbe.ts'
import { isBenchMessage, sinkName } from '../../src/harness/protocol.ts'
import type { BenchMessage } from '../../src/harness/protocol.ts'
import type { LiveSample } from '../../src/harness/runner/sampleWindow.ts'
import type { HarnessSummary } from '../../src/harness/runner/summary.ts'
import { benchChromeFlags, headlessFlag } from '../../src/results/environment.ts'
import { playedScenarioProblemOf, runTimeoutMsOf } from '../../src/results/runQueue.ts'
import type { PlayedScenario, RunTicket } from '../../src/results/runQueue.ts'
import type { Viewport } from './options.ts'
import { gateUrlOf, runUrlOf } from './runUrls.ts'
import {
  calibrateIterations,
  judgeSentinel,
  sentinelLoop,
  sentinelReadingsPerCheck,
} from './sentinel.ts'

export type RunOutcome =
  | {
      kind: 'done'
      summary: HarnessSummary
      samples: LiveSample[]
      played: PlayedScenario | null
      measuredAt: string
    }
  | { kind: 'failed'; reason: string }

export type MeasuredOutcome =
  | {
      kind: 'done'
      summary: HarnessSummary
      samples: LiveSample[]
      played: PlayedScenario
      measuredAt: string
    }
  | { kind: 'failed'; reason: string }

export type SentinelBaseline = { iterations: number; baselineMs: readonly number[] }

export type MeasuredRun = { outcome: MeasuredOutcome; cpuRatio: number | null }

export type BenchBrowser = {
  browser: Browser
  name: string
  version: string
  flags: readonly string[]
}

type MessageWaiter = {
  runId: string
  samples: LiveSample[]
  played: PlayedScenario | null
  settle(outcome: RunOutcome): void
}

type FrameElement = {
  dataset: Record<string, string>
  src: string
  width: string
  height: string
  style: { cssText: string }
  remove(): void
}

type FrameDocument = {
  querySelector(selector: string): FrameElement | null
  createElement(tag: 'iframe'): FrameElement
  body: { append(element: FrameElement): void }
}

type MessageSink = {
  wait(runId: string, timeoutMs: number): Promise<{ outcome: RunOutcome }>
  fail(reason: string): void
}

const previewHost = '127.0.0.1'
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}
const gateTimeoutMs = 180_000
const runFrameSelector = 'iframe[data-bench-run]'

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer()
    probe.unref()
    probe.on('error', reject)
    probe.listen(0, previewHost, () => {
      const address = probe.address()
      const port = typeof address === 'object' && address !== null ? address.port : 0
      probe.close(() => resolve(port))
    })
  })
}

export async function buildProduction(root: string, outDir: string) {
  await build({ root, logLevel: 'warn', build: { outDir, emptyOutDir: true } })
}

export async function startIsolatedPreview(root: string, outDir: string) {
  const port = await findFreePort()
  const server = await preview({
    root,
    logLevel: 'warn',
    build: { outDir },
    preview: { host: previewHost, port, strictPort: true, open: false, headers: isolationHeaders },
  })
  return { origin: `http://${previewHost}:${port}`, close: () => server.close() }
}

export async function launchBenchBrowser(headed: boolean): Promise<BenchBrowser> {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: !headed,
    args: [...benchChromeFlags],
  })
  const flags = headed ? [...benchChromeFlags] : [...benchChromeFlags, headlessFlag]
  return { browser, name: 'Chrome', version: browser.version(), flags }
}

function outcomeOf(message: BenchMessage, waiter: MessageWaiter): RunOutcome | null {
  switch (message.type) {
    case 'sample':
      waiter.samples.push(message.sample)
      return null
    case 'error':
      return { kind: 'failed', reason: `${message.code}: ${message.message}` }
    case 'done':
      return {
        kind: 'done',
        summary: message.summary,
        samples: waiter.samples,
        played: waiter.played,
        measuredAt: new Date().toISOString(),
      }
    case 'ready':
      waiter.played = message.scenario
      return null
  }
}

function judgeRun(ticket: RunTicket, outcome: RunOutcome): MeasuredOutcome {
  if (outcome.kind === 'failed') return outcome
  const scenarioProblem = playedScenarioProblemOf(ticket, outcome.played)
  if (scenarioProblem !== null || outcome.played === null) {
    return { kind: 'failed', reason: scenarioProblem ?? 'the run played no scenario' }
  }
  const harnessFailure = harnessFailureOf(outcome.summary)
  if (harnessFailure !== null) return { kind: 'failed', reason: harnessFailure }
  return { ...outcome, played: outcome.played }
}

function reasonOf(error: unknown) {
  return error instanceof Error ? error.message.split('\n')[0] : String(error)
}

async function attachSink(page: Page): Promise<MessageSink> {
  let current: MessageWaiter | null = null
  await page.exposeBinding(sinkName, (_source, value: unknown) => {
    const waiter = current
    if (waiter === null || !isBenchMessage(value, { runId: waiter.runId })) return
    const outcome = outcomeOf(value, waiter)
    if (outcome !== null) waiter.settle(outcome)
  })
  page.on('crash', () => current?.settle({ kind: 'failed', reason: 'the page crashed' }))
  return {
    fail(reason) {
      current?.settle({ kind: 'failed', reason })
    },
    wait(runId, timeoutMs) {
      return new Promise((resolve) => {
        const timer = setTimeout(
          () => settle({ kind: 'failed', reason: `no done message within ${timeoutMs} ms` }),
          timeoutMs,
        )
        function settle(outcome: RunOutcome) {
          if (current?.runId !== runId) return
          clearTimeout(timer)
          current = null
          resolve({ outcome })
        }
        current = { runId, samples: [], played: null, settle }
      })
    },
  }
}

async function setCpuRate(cdp: CDPSession, rate: number) {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
}

async function sentinelReadings(page: Page, iterations: number) {
  await page.evaluate(sentinelLoop, iterations)
  const readings: number[] = []
  for (let index = 0; index < sentinelReadingsPerCheck; index += 1) {
    readings.push((await page.evaluate(sentinelLoop, iterations)).elapsedMs)
  }
  return readings
}

async function openPage(browser: Browser, viewport: Viewport) {
  const context = await browser.newContext({ viewport, colorScheme: 'light' })
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  return { context, page, cdp }
}

async function withPage<T>(
  browser: Browser,
  viewport: Viewport,
  work: (opened: { context: BrowserContext; page: Page; cdp: CDPSession }) => Promise<T>,
) {
  const opened = await openPage(browser, viewport)
  try {
    return await work(opened)
  } finally {
    await opened.context.close()
  }
}

export function probeEnvironment(browser: Browser, origin: string, viewport: Viewport) {
  return withPage(browser, viewport, async ({ page }): Promise<PageProbe> => {
    await page.goto(`${origin}/run/`)
    return page.evaluate(probePage, probeSizes)
  })
}

export function measureSentinelBaseline(
  browser: Browser,
  origin: string,
  viewport: Viewport,
  slowdowns: readonly number[],
) {
  return withPage(browser, viewport, async ({ page, cdp }) => {
    await page.goto(`${origin}/run/`)
    await setCpuRate(cdp, 1)
    const iterations = await calibrateIterations(
      async (count) => (await page.evaluate(sentinelLoop, count)).elapsedMs,
    )
    const baselineMs = await sentinelReadings(page, iterations)
    const ratios = new Map<number, number | null>()
    for (const slowdown of slowdowns) {
      await setCpuRate(cdp, slowdown)
      const verdict = judgeSentinel(slowdown, baselineMs, await sentinelReadings(page, iterations))
      if (!verdict.isAccepted) {
        throw new Error(
          `CPU throttling did not take: the sentinel loop ran ×${verdict.ratio} slower under ×${slowdown}`,
        )
      }
      ratios.set(slowdown, verdict.ratio)
    }
    return { baseline: { iterations, baselineMs } satisfies SentinelBaseline, ratios }
  })
}

export function runCountGate(
  browser: Browser,
  origin: string,
  viewport: Viewport,
  technology: string,
  isRealtimeOnly: boolean,
) {
  return withPage(browser, viewport, async ({ page }): Promise<string | null> => {
    const sink = await attachSink(page)
    const finished = sink.wait(`gate-${technology}`, gateTimeoutMs)
    await page.goto(gateUrlOf(origin, technology, isRealtimeOnly)).catch((error: unknown) => {
      sink.fail(`the gate page did not load: ${reasonOf(error)}`)
    })
    const { outcome } = await finished
    if (outcome.kind === 'failed') return outcome.reason
    const report = page.locator('[data-count-report]')
    await report.waitFor()
    const status = await report.getAttribute('data-count-report')
    return status === 'pass' ? null : `the count check reports ${status ?? 'nothing'}`
  })
}

async function checkSlowdownAfterRun(
  page: Page,
  run: MeasuredOutcome,
  slowdown: number,
  sentinel: SentinelBaseline | null,
): Promise<MeasuredRun> {
  if (run.kind === 'failed' || slowdown === 1 || sentinel === null) {
    return { outcome: run, cpuRatio: null }
  }
  const verdict = judgeSentinel(
    slowdown,
    sentinel.baselineMs,
    await sentinelReadings(page, sentinel.iterations),
  )
  if (verdict.isAccepted) return { outcome: run, cpuRatio: verdict.ratio }
  return {
    outcome: {
      kind: 'failed',
      reason: `the sentinel loop ran ×${verdict.ratio} slower after the run, not ×${slowdown}`,
    },
    cpuRatio: null,
  }
}

export function runTopLevel(
  browser: Browser,
  origin: string,
  viewport: Viewport,
  ticket: RunTicket,
  sentinel: SentinelBaseline | null,
) {
  return withPage(browser, viewport, async ({ page, cdp }) => {
    const sink = await attachSink(page)
    await setCpuRate(cdp, ticket.scenario.cpuSlowdown)
    const finished = sink.wait(ticket.runId, runTimeoutMsOf(ticket))
    await page.goto(runUrlOf(origin, ticket, 'lab')).catch((error: unknown) => {
      sink.fail(`the run page did not load: ${reasonOf(error)}`)
    })
    const { outcome } = await finished
    return checkSlowdownAfterRun(
      page,
      judgeRun(ticket, outcome),
      ticket.scenario.cpuSlowdown,
      sentinel,
    )
  })
}

export async function openIframeHost(browser: Browser, origin: string, viewport: Viewport) {
  const opened = await openPage(browser, viewport)
  const sink = await attachSink(opened.page)
  await opened.page.goto(`${origin}/lab/`)
  return {
    async run(ticket: RunTicket, sentinel: SentinelBaseline | null): Promise<MeasuredRun> {
      const { page, cdp } = opened
      await setCpuRate(cdp, ticket.scenario.cpuSlowdown)
      const finished = sink.wait(ticket.runId, runTimeoutMsOf(ticket))
      await page.evaluate(
        ({ src, size, selector }) => {
          const { document } = globalThis as unknown as { document: FrameDocument }
          document.querySelector(selector)?.remove()
          const frame = document.createElement('iframe')
          frame.dataset.benchRun = ''
          frame.src = src
          frame.width = String(size.width)
          frame.height = String(size.height)
          frame.style.cssText = 'position:fixed;top:0;left:0;border:0;z-index:2147483647'
          document.body.append(frame)
        },
        { src: runUrlOf(origin, ticket, 'embed'), size: viewport, selector: runFrameSelector },
      )
      const { outcome } = await finished
      const measured = await checkSlowdownAfterRun(
        page,
        judgeRun(ticket, outcome),
        ticket.scenario.cpuSlowdown,
        sentinel,
      )
      await page.evaluate((selector) => {
        const { document } = globalThis as unknown as { document: FrameDocument }
        document.querySelector(selector)?.remove()
      }, runFrameSelector)
      return measured
    },
    close: () => opened.context.close(),
  }
}
