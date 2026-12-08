import { afterEach, describe, expect, it, vi } from 'vitest'
import { watchFailures } from './failures.ts'

function dispatchOn(target: EventTarget, type: string, fields: Record<string, unknown>) {
  target.dispatchEvent(Object.assign(new Event(type), fields))
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('failure watcher', () => {
  it('reports uncaught errors and unhandled rejections until stopped', () => {
    const page = new EventTarget()
    vi.stubGlobal('window', page)
    const reasons: string[] = []
    const stop = watchFailures((reason) => reasons.push(reason))
    dispatchOn(page, 'error', { error: new TypeError('boom'), message: 'Uncaught TypeError: boom' })
    dispatchOn(page, 'error', { error: null, message: 'Script error.' })
    dispatchOn(page, 'unhandledrejection', { reason: 'lost' })
    stop()
    dispatchOn(page, 'error', { error: new Error('after stop') })
    expect(reasons).toEqual([
      'uncaught error: TypeError: boom',
      'uncaught error: Script error.',
      'unhandled rejection: lost',
    ])
  })
})
