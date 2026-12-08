import { afterEach, describe, expect, it, vi } from 'vitest'
import { createMessenger, setBenchState } from './messenger.ts'
import { benchProtocol, benchSource, sinkName } from './protocol.ts'
import type { BenchMessageBody } from './protocol.ts'

const envelope = { runId: 'run-7', technology: 'reference', mode: 'lab' } as const
const errorBody: BenchMessageBody = { type: 'error', code: 'bad-params', message: 'mode is wrong' }

function stubWindow(options: { isEmbedded: boolean; hasSink: boolean }) {
  const parentPosts: unknown[][] = []
  const sinkCalls: unknown[] = []
  const page: Record<string, unknown> = { location: { origin: 'http://localhost:4319' } }
  page.parent = options.isEmbedded
    ? { postMessage: (...args: unknown[]) => parentPosts.push(args) }
    : page
  if (options.hasSink) page[sinkName] = (message: unknown) => sinkCalls.push(message)
  vi.stubGlobal('window', page)
  return { parentPosts, sinkCalls }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('messenger', () => {
  it('posts the enveloped message to the parent with the page origin', () => {
    const { parentPosts } = stubWindow({ isEmbedded: true, hasSink: false })
    createMessenger(envelope)(errorBody)
    expect(parentPosts).toEqual([
      [
        { source: benchSource, protocol: benchProtocol, ...envelope, ...errorBody },
        'http://localhost:4319',
      ],
    ])
  })

  it('hands the message to the driver sink when the page is top level', () => {
    const { parentPosts, sinkCalls } = stubWindow({ isEmbedded: false, hasSink: true })
    createMessenger(envelope)(errorBody)
    expect(parentPosts).toEqual([])
    expect(sinkCalls).toEqual([
      { source: benchSource, protocol: benchProtocol, ...envelope, ...errorBody },
    ])
  })

  it('stays silent when nobody listens', () => {
    const { parentPosts, sinkCalls } = stubWindow({ isEmbedded: false, hasSink: false })
    createMessenger(envelope)(errorBody)
    expect([...parentPosts, ...sinkCalls]).toEqual([])
  })
})

describe('bench state attribute', () => {
  it('writes the state on the root element', () => {
    const dataset: Record<string, string> = {}
    vi.stubGlobal('document', { documentElement: { dataset } })
    setBenchState('warming')
    expect(dataset).toEqual({ benchState: 'warming' })
  })
})
