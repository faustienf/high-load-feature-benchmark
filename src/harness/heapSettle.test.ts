import { describe, expect, it } from 'vitest'
import { collectHeapBytes, settleHeap } from './heapSettle.ts'
import type { HeapSettleResult } from './heapSettle.ts'
import type { RunnerHost } from './host.ts'
import { createVirtualHost, virtualOriginMs } from './testing/virtualHost.ts'
import type { VirtualHost } from './testing/virtualHost.ts'

const mebibyte = 1024 * 1024

function settleOn(host: VirtualHost, frameHeapBytes: number | null, runner: RunnerHost = host) {
  const settled: HeapSettleResult[] = []
  const cancel = settleHeap({
    host: runner,
    frameHeapBytes,
    onSettled: (result) => settled.push(result),
  })
  host.runUntil(() => settled.length > 0, virtualOriginMs + 10_000)
  return { settled, cancel }
}

describe('heap settle', () => {
  it('reads the heap only after a garbage collection', () => {
    expect(collectHeapBytes(createVirtualHost({ hiddenAtMs: null, hasHeap: false }))).toBeNull()
    const host = createVirtualHost({ hiddenAtMs: null, hasHeap: true })
    expect(collectHeapBytes(host)).toBe(host.readHeapBytes?.())
  })

  it('settles once enough of the frame heap was freed', () => {
    const host = createVirtualHost({ hiddenAtMs: null, hasHeap: true })
    const frameHeapBytes = (host.readHeapBytes?.() ?? 0) + 6 * mebibyte
    const { settled } = settleOn(host, frameHeapBytes)
    expect(settled).toHaveLength(1)
    expect(settled[0]).toMatchObject({ isCapped: false, elapsedMs: 0 })
    expect(settled[0]?.frameHeapMb).toBe(frameHeapBytes / mebibyte)
  })

  it('caps the wait when the heap never drops', () => {
    const host = createVirtualHost({ hiddenAtMs: null, hasHeap: true })
    const { settled } = settleOn(host, host.readHeapBytes?.() ?? 0)
    expect(settled[0]?.isCapped).toBe(true)
    expect(settled[0]?.elapsedMs).toBe(3000)
  })

  it('settles a first run when two readings are steady', () => {
    const host = createVirtualHost({ hiddenAtMs: null, hasHeap: true })
    const steadyHeap: RunnerHost = { ...host, readHeapBytes: () => 80 * mebibyte }
    const { settled } = settleOn(host, null, steadyHeap)
    expect(settled[0]).toEqual({ heapMb: 80, frameHeapMb: null, isCapped: false, elapsedMs: 200 })
  })

  it('waits a fixed time without garbage collection', () => {
    const host = createVirtualHost({ hiddenAtMs: null, hasHeap: false })
    const { settled } = settleOn(host, null)
    expect(settled[0]).toEqual({ heapMb: null, frameHeapMb: null, isCapped: false, elapsedMs: 500 })
  })

  it('stops waiting when cancelled', () => {
    const host = createVirtualHost({ hiddenAtMs: null, hasHeap: false })
    const settled: HeapSettleResult[] = []
    const cancel = settleHeap({
      host,
      frameHeapBytes: null,
      onSettled: (result) => settled.push(result),
    })
    cancel()
    expect(host.runUntil(() => settled.length > 0, virtualOriginMs + 10_000)).toBe(false)
  })
})
