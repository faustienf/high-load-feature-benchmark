import { describe, expect, it } from 'vitest'
import {
  createVirtualHost,
  virtualFrameMs,
  virtualHeapBaseBytes,
  virtualOriginMs,
} from './virtualHost.ts'

const plainHost = { hiddenAtMs: null, hasHeap: false }

describe('virtual host', () => {
  it('runs ready tasks by ready time, then by the order they were queued', () => {
    const host = createVirtualHost(plainHost)
    const order: string[] = []
    host.setTimer(() => order.push('timer 5'), 5)
    const pipe = host.createPipe()
    pipe.listen(() => order.push('pipe'))
    host.setTimer(() => order.push('timer 0'), 0)
    pipe.post()
    host.setTimer(() => order.push('timer -3'), -3)
    host.runUntil(() => order.length === 4, virtualOriginMs + 100)
    expect(order).toEqual(['timer 0', 'pipe', 'timer -3', 'timer 5'])
    expect(host.now()).toBe(virtualOriginMs + 5)
  })

  it('drains microtasks after every task and at the start of a run', () => {
    const host = createVirtualHost(plainHost)
    const order: string[] = []
    host.queueMicrotask(() => order.push('early microtask'))
    host.setTimer(() => {
      order.push('first task')
      host.queueMicrotask(() => order.push('microtask of first'))
    }, 0)
    host.setTimer(() => order.push('second task'), 0)
    host.runUntil(() => order.length === 4, virtualOriginMs + 10)
    expect(order).toEqual(['early microtask', 'first task', 'microtask of first', 'second task'])
  })

  it('gives frames the latest boundary and skips the frames it missed', () => {
    const host = createVirtualHost(plainHost)
    const frames: number[] = []
    host.requestFrame((frameAt) => {
      frames.push(frameAt)
      host.advance(40)
      host.requestFrame((nextAt) => frames.push(nextAt))
    })
    host.runUntil(() => frames.length === 2, virtualOriginMs + 1000)
    expect(frames[0]).toBe(virtualOriginMs + virtualFrameMs)
    expect(frames[1]).toBe(virtualOriginMs + 4 * virtualFrameMs)
  })

  it('runs a due frame before a ready task and makes requests inside a frame wait', () => {
    const host = createVirtualHost(plainHost)
    const order: string[] = []
    host.requestFrame(() => {
      order.push('frame')
      host.requestFrame(() => order.push('next frame'))
      host.setTimer(() => order.push('task queued in frame'), 0)
    })
    host.advance(virtualFrameMs)
    host.setTimer(() => order.push('task'), 0)
    host.runUntil(() => order.length === 4, virtualOriginMs + 1000)
    expect(order).toEqual(['frame', 'task', 'task queued in frame', 'next frame'])
  })

  it('jumps idle time to the next timer and gives up past the limit', () => {
    const host = createVirtualHost(plainHost)
    let isDone = false
    host.setTimer(() => {
      isDone = true
    }, 250)
    expect(host.runUntil(() => isDone, virtualOriginMs + 100)).toBe(false)
    expect(host.now()).toBe(virtualOriginMs)
    expect(host.runUntil(() => isDone, virtualOriginMs + 300)).toBe(true)
    expect(host.now()).toBe(virtualOriginMs + 250)
  })

  it('drops posts to a closed pipe and clears timers by id', () => {
    const host = createVirtualHost(plainHost)
    const order: string[] = []
    const pipe = host.createPipe()
    pipe.listen(() => order.push('pipe'))
    pipe.post()
    pipe.close()
    pipe.post()
    host.clearTimer(host.setTimer(() => order.push('cleared'), 0))
    host.setTimer(() => order.push('kept'), 1)
    host.runUntil(() => order.length > 0, virtualOriginMs + 10)
    expect(order).toEqual(['kept'])
  })

  it('flips to hidden in a task and notifies listeners', () => {
    const host = createVirtualHost({ hiddenAtMs: 30, hasHeap: false })
    const seen: boolean[] = []
    const stop = host.onVisibilityChange(() => seen.push(host.isHidden()))
    expect(host.isHidden()).toBe(false)
    host.runUntil(() => host.isHidden(), virtualOriginMs + 100)
    expect(host.now()).toBe(virtualOriginMs + 30)
    expect(seen).toEqual([true])
    stop()
  })

  it('simulates the heap only when the case enables it', () => {
    expect(createVirtualHost(plainHost).readHeapBytes).toBeNull()
    const host = createVirtualHost({ hiddenAtMs: null, hasHeap: true })
    host.advance(10.75)
    expect(host.readHeapBytes?.()).toBe(virtualHeapBaseBytes + 1024 * (virtualOriginMs + 10))
    expect(host.collectGarbage).toBeTypeOf('function')
  })

  it('refuses to move time backwards', () => {
    expect(() => createVirtualHost(plainHost).advance(-1)).toThrow(RangeError)
  })
})
