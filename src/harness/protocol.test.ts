import { describe, expect, it } from 'vitest'
import { benchProtocol, benchSource, isBenchMessage } from './protocol.ts'
import type { BenchMessageBody } from './protocol.ts'

const envelope = { runId: 'run-7', technology: 'reference', mode: 'lab' } as const
const errorBody: BenchMessageBody = { type: 'error', code: 'bad-params', message: 'mode is wrong' }

describe('message guard', () => {
  const message = { source: benchSource, protocol: benchProtocol, ...envelope, ...errorBody }

  it('accepts a message of the expected run', () => {
    expect(isBenchMessage(message, { runId: 'run-7' })).toBe(true)
  })

  it('rejects another source, protocol, run, mode or type', () => {
    const variants = [
      { ...message, source: 'other' },
      { ...message, protocol: 2 },
      { ...message, runId: 'run-8' },
      { ...message, mode: 'preview' },
      { ...message, type: 'progress' },
      { ...message, technology: 3 },
    ]
    for (const variant of variants) expect(isBenchMessage(variant, { runId: 'run-7' })).toBe(false)
    expect(isBenchMessage(null, { runId: 'run-7' })).toBe(false)
    expect(isBenchMessage('done', { runId: 'run-7' })).toBe(false)
  })

  it('requires the payload of the message type', () => {
    const { message: _dropped, ...withoutText } = message
    expect(isBenchMessage(withoutText, { runId: 'run-7' })).toBe(false)
    const done = { ...message, type: 'done', status: 'done', summary: {} }
    expect(isBenchMessage(done, { runId: 'run-7' })).toBe(true)
    const sample = { ...message, type: 'sample' }
    expect(isBenchMessage(sample, { runId: 'run-7' })).toBe(false)
  })
})
