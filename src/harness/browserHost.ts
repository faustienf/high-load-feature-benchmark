import type { MessagePipe, RunnerHost } from './host.ts'

function createChannelPipe(): MessagePipe {
  const channel = new MessageChannel()
  return {
    post: () => channel.port2.postMessage(null),
    listen(handler) {
      channel.port1.onmessage = handler === null ? null : () => handler()
    },
    close() {
      channel.port1.close()
      channel.port2.close()
    },
  }
}

function findGarbageCollector(): (() => void) | null {
  const collector: unknown = Reflect.get(window, 'gc')
  return typeof collector === 'function' ? () => Reflect.apply(collector, window, []) : null
}

function readUsedHeap(): number | null {
  const memory: unknown = Reflect.get(performance, 'memory')
  if (typeof memory !== 'object' || memory === null) return null
  const used: unknown = Reflect.get(memory, 'usedJSHeapSize')
  return typeof used === 'number' ? used : null
}

function findHeapReader(): (() => number) | null {
  return readUsedHeap() === null ? null : () => readUsedHeap() ?? 0
}

export function createBrowserHost(): RunnerHost {
  return {
    now: () => performance.now(),
    createPipe: createChannelPipe,
    setTimer: (callback, delayMs) => window.setTimeout(callback, delayMs),
    clearTimer: (id) => window.clearTimeout(id),
    requestFrame: (callback) => window.requestAnimationFrame(callback),
    cancelFrame: (id) => window.cancelAnimationFrame(id),
    queueMicrotask: (callback) => window.queueMicrotask(callback),
    isHidden: () => document.visibilityState === 'hidden',
    onVisibilityChange(listener) {
      document.addEventListener('visibilitychange', listener)
      return () => document.removeEventListener('visibilitychange', listener)
    },
    collectGarbage: findGarbageCollector(),
    readHeapBytes: findHeapReader(),
  }
}
