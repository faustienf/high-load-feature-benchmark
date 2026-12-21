import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'
import type { BenchMessage, BenchMessageType, RunMode } from '../src/harness/protocol.ts'

export type MessageOf<Type extends BenchMessageType> = Extract<BenchMessage, { type: Type }>

export type BenchCapture = {
  readonly messages: readonly BenchMessage[]
  readonly consoleErrors: readonly string[]
  next<Type extends BenchMessageType>(type: Type, timeoutMs?: number): Promise<MessageOf<Type>>
}

function isOfType<Type extends BenchMessageType>(type: Type) {
  return (message: BenchMessage): message is MessageOf<Type> => message.type === type
}

export async function captureBench(page: Page): Promise<BenchCapture> {
  const messages: BenchMessage[] = []
  const consoleErrors: string[] = []
  const waiters = new Set<() => void>()
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(error.message))
  await page.exposeBinding('__stateBenchSink', (_source, message: BenchMessage) => {
    messages.push(message)
    for (const wake of waiters) wake()
  })
  return {
    messages,
    consoleErrors,
    next(type, timeoutMs = 90_000) {
      const matches = isOfType(type)
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          waiters.delete(check)
          reject(new Error(`no ${type} message within ${timeoutMs} ms`))
        }, timeoutMs)
        function check() {
          const found = messages.find(matches)
          if (found === undefined) return
          clearTimeout(timer)
          waiters.delete(check)
          resolve(found)
        }
        waiters.add(check)
        check()
      })
    },
  }
}

export function runUrl(params: Record<string, string>) {
  return `/runner/?${new URLSearchParams(params).toString()}`
}

export async function readBenchState(page: Page) {
  return page.evaluate(() => document.documentElement.dataset.benchState ?? null)
}

export const toleratedUnattributedCommits = 10

function outcomeOf(done: MessageOf<'done'>) {
  const { summary } = done
  return {
    status: done.status,
    delivered: summary.delivery.delivered,
    scheduled: summary.delivery.scheduled,
    mismatchCount: summary.mismatchCount,
    firstMismatches: summary.mismatches.slice(0, 3),
    unattributedCommits: summary.unattributedCommits,
    wastedRenders: summary.totals.wastedRenders,
    hasDeadline: summary.hasDeadline,
    maxLagMs: summary.maxLagMs,
    eventTimeMs: summary.mainThread.eventTimeMs,
  }
}

export function expectCleanRun(
  messages: readonly BenchMessage[],
  envelope: {
    runId: string
    mode: RunMode
    minSamples: number
    technology?: string
    allowsFewUnattributedCommits?: boolean
  },
): MessageOf<'done'> {
  const types = messages.map((message) => message.type)
  expect(types[0]).toBe('ready')
  expect(types.at(-1)).toBe('done')
  expect(new Set(types.slice(1, -1))).toEqual(new Set(envelope.minSamples > 0 ? ['sample'] : []))
  expect(types.length - 2).toBeGreaterThanOrEqual(envelope.minSamples)
  for (const message of messages) {
    expect(message).toMatchObject({
      source: 'state-bench',
      protocol: 1,
      runId: envelope.runId,
      technology: envelope.technology ?? 'reference',
      mode: envelope.mode,
    })
  }
  const done = messages.at(-1)
  if (done?.type !== 'done') throw new Error('the run did not end with a done message')
  const outcome = outcomeOf(done)
  const unattributedCommits =
    envelope.allowsFewUnattributedCommits === true ? outcome.unattributedCommits : 0
  expect(outcome).toEqual({
    ...outcome,
    status: unattributedCommits === 0 ? 'done' : 'failed',
    delivered: outcome.scheduled,
    mismatchCount: 0,
    firstMismatches: [],
    unattributedCommits,
    wastedRenders: 0,
  })
  expect(unattributedCommits, 'commits outside every event window').toBeLessThanOrEqual(
    toleratedUnattributedCommits,
  )
  expect(done.summary.environment).toMatchObject({ buildMode: 'production', wasHidden: false })
  return done
}
