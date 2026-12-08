import type { AppSize } from '../core/appLoad.ts'
import type { Scenario } from '../core/types.ts'
import type { MountReading } from './mount.ts'
import type { HarnessSummary, LiveSample, RunStatus } from './runner/createRunner.ts'

export const benchSource = 'state-bench'
export const benchProtocol = 1
export const sinkName = '__stateBenchSink'

export const runModes = ['lab', 'embed', 'count', 'manual'] as const
export type RunMode = (typeof runModes)[number]

export type BenchState =
  'idle' | 'loading' | 'mounting' | 'warming' | 'running' | 'finishing' | 'done' | 'failed'

export type RunErrorCode =
  'bad-params' | 'unknown-technology' | 'load-failed' | 'render-error' | 'uncaught-error'

export type BenchEnvelope = {
  source: typeof benchSource
  protocol: typeof benchProtocol
  runId: string
  technology: string
  mode: RunMode
}

export type BenchMessageBody =
  | { type: 'ready'; scenario: Scenario; app: AppSize; mount: MountReading | null }
  | { type: 'sample'; sample: LiveSample }
  | { type: 'done'; status: RunStatus; summary: HarnessSummary }
  | { type: 'error'; code: RunErrorCode; message: string }

export type BenchMessage = BenchEnvelope & BenchMessageBody

export type BenchMessageType = BenchMessageBody['type']

const payloadKeysByType: Readonly<Record<BenchMessageType, readonly string[]>> = {
  ready: ['scenario', 'app', 'mount'],
  sample: ['sample'],
  done: ['status', 'summary'],
  error: ['code', 'message'],
}

function isMessageType(value: unknown): value is BenchMessageType {
  return typeof value === 'string' && Object.hasOwn(payloadKeysByType, value)
}

function isRunMode(value: unknown): value is RunMode {
  return runModes.some((mode) => mode === value)
}

export function isBenchMessage(value: unknown, expected: { runId: string }): value is BenchMessage {
  if (typeof value !== 'object' || value === null) return false
  const field = (key: string): unknown => Reflect.get(value, key)
  const type = field('type')
  return (
    field('source') === benchSource &&
    field('protocol') === benchProtocol &&
    field('runId') === expected.runId &&
    typeof field('technology') === 'string' &&
    isRunMode(field('mode')) &&
    isMessageType(type) &&
    payloadKeysByType[type].every((key) => Object.hasOwn(value, key))
  )
}
