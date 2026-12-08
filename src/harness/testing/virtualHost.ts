export type VirtualHostOptions = {
  hiddenAtMs: number | null
  hasHeap: boolean
}

export type VirtualPipe = {
  post(): void
  listen(handler: (() => void) | null): void
  close(): void
}

export type VirtualHost = {
  now(): number
  createPipe(): VirtualPipe
  setTimer(callback: () => void, delayMs: number): number
  clearTimer(id: number): void
  requestFrame(callback: (frameAt: number) => void): number
  cancelFrame(id: number): void
  queueMicrotask(callback: () => void): void
  isHidden(): boolean
  onVisibilityChange(listener: () => void): () => void
  readonly collectGarbage: (() => void) | null
  readonly readHeapBytes: (() => number) | null
  advance(ms: number): void
  runUntil(isDone: () => boolean, maxNowMs: number): boolean
}

type Task = {
  readyAt: number
  sequence: number
  isTimer: boolean
  run: () => void
}

type FrameCallback = (frameAt: number) => void

export const virtualOriginMs = 4096
export const virtualFrameMs = 267 / 16
export const virtualHeapBaseBytes = 64 * 1024 * 1024
export const virtualHeapBytesPerMs = 1024

function frameIndexAt(timeMs: number) {
  return Math.floor((timeMs - virtualOriginMs) / virtualFrameMs)
}

function frameTimeOf(frameIndex: number) {
  return virtualOriginMs + frameIndex * virtualFrameMs
}

function isEarlier(left: Task, right: Task) {
  return (
    left.readyAt < right.readyAt ||
    (left.readyAt === right.readyAt && left.sequence < right.sequence)
  )
}

export function createVirtualHost(options: VirtualHostOptions): VirtualHost {
  let nowMs = virtualOriginMs
  let nextSequence = 1
  let nextFrameId = 1
  let nextFrameAt = Number.NEGATIVE_INFINITY
  let isHiddenNow = false
  const tasks: Task[] = []
  const microtasks: (() => void)[] = []
  const pendingFrames = new Map<number, FrameCallback>()
  let runningFrame = new Map<number, FrameCallback>()
  const visibilityListeners = new Set<() => void>()

  function enqueue(readyAt: number, isTimer: boolean, run: () => void) {
    const sequence = nextSequence
    nextSequence += 1
    tasks.push({ readyAt, sequence, isTimer, run })
    return sequence
  }

  function earliestTaskIndex() {
    let earliest = -1
    tasks.forEach((task, index) => {
      const current = tasks[earliest]
      if (current === undefined || isEarlier(task, current)) earliest = index
    })
    return earliest
  }

  function drainMicrotasks() {
    for (let callback = microtasks.shift(); callback; callback = microtasks.shift()) callback()
  }

  function isFrameDue() {
    return pendingFrames.size > 0 && nowMs >= nextFrameAt
  }

  function frameAfterNow() {
    return frameTimeOf(frameIndexAt(nowMs) + 1)
  }

  function runFrame() {
    const frameAt = frameTimeOf(frameIndexAt(nowMs))
    runningFrame = new Map(pendingFrames)
    pendingFrames.clear()
    nextFrameAt = frameAfterNow()
    for (const callback of runningFrame.values()) {
      callback(frameAt)
      drainMicrotasks()
    }
    runningFrame = new Map()
    nextFrameAt = frameAfterNow()
  }

  function runNextReadyTask() {
    const index = earliestTaskIndex()
    const task = tasks[index]
    if (task === undefined || task.readyAt > nowMs) return false
    tasks.splice(index, 1)
    task.run()
    drainMicrotasks()
    return true
  }

  function nextWakeAt() {
    const task = tasks[earliestTaskIndex()]
    const frameAt = pendingFrames.size > 0 ? nextFrameAt : Number.POSITIVE_INFINITY
    return Math.min(task?.readyAt ?? Number.POSITIVE_INFINITY, frameAt)
  }

  function hide() {
    isHiddenNow = true
    for (const listener of visibilityListeners) listener()
  }

  if (options.hiddenAtMs !== null) enqueue(virtualOriginMs + options.hiddenAtMs, false, hide)

  return {
    now: () => nowMs,
    createPipe() {
      let handler: (() => void) | null = null
      let isClosed = false
      return {
        post() {
          if (isClosed) return
          enqueue(nowMs, false, () => {
            if (!isClosed) handler?.()
          })
        },
        listen(next) {
          handler = next
        },
        close() {
          isClosed = true
        },
      }
    },
    setTimer: (callback, delayMs) => enqueue(nowMs + Math.max(0, delayMs), true, callback),
    clearTimer(id) {
      const index = tasks.findIndex((task) => task.isTimer && task.sequence === id)
      if (index !== -1) tasks.splice(index, 1)
    },
    requestFrame(callback) {
      if (pendingFrames.size === 0 && nextFrameAt <= nowMs) nextFrameAt = frameAfterNow()
      const id = nextFrameId
      nextFrameId += 1
      pendingFrames.set(id, callback)
      return id
    },
    cancelFrame(id) {
      pendingFrames.delete(id)
      runningFrame.delete(id)
    },
    queueMicrotask(callback) {
      microtasks.push(callback)
    },
    isHidden: () => isHiddenNow,
    onVisibilityChange(listener) {
      visibilityListeners.add(listener)
      return () => visibilityListeners.delete(listener)
    },
    collectGarbage: options.hasHeap ? () => {} : null,
    readHeapBytes: options.hasHeap
      ? () => virtualHeapBaseBytes + virtualHeapBytesPerMs * Math.floor(nowMs)
      : null,
    advance(ms) {
      if (!(ms >= 0)) throw new RangeError(`cannot advance virtual time by ${ms} ms`)
      nowMs += ms
    },
    runUntil(isDone, maxNowMs) {
      drainMicrotasks()
      while (!isDone()) {
        if (isFrameDue()) runFrame()
        else if (!runNextReadyTask()) {
          const wakeAt = nextWakeAt()
          if (wakeAt > maxNowMs) return false
          nowMs = wakeAt
        }
      }
      return true
    },
  }
}
