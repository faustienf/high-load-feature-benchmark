export type MessagePipe = {
  post(): void
  listen(handler: (() => void) | null): void
  close(): void
}

export type RunnerHost = {
  now(): number
  createPipe(): MessagePipe
  setTimer(callback: () => void, delayMs: number): number
  clearTimer(id: number): void
  requestFrame(callback: (frameAt: number) => void): number
  cancelFrame(id: number): void
  queueMicrotask(callback: () => void): void
  isHidden(): boolean
  onVisibilityChange(listener: () => void): () => void
  readonly collectGarbage: (() => void) | null
  readonly readHeapBytes: (() => number) | null
}
