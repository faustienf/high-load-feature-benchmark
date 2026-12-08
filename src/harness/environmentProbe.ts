export type PageProbe = {
  timeReadings: number[]
  frameTimes: number[]
  devicePixelRatio: number
  viewport: { width: number; height: number }
  crossOriginIsolated: boolean
  isGcExposed: boolean
  isPreciseMemoryInfo: boolean
}

export type ProbeSizes = {
  distinctTimes: number
  timeBudgetMs: number
  frames: number
  ballastLength: number
}

export const probeSizes: ProbeSizes = {
  distinctTimes: 200,
  timeBudgetMs: 100,
  frames: 61,
  ballastLength: 65_536,
}

type ProbedPage = {
  readonly devicePixelRatio: number
  readonly innerWidth: number
  readonly innerHeight: number
  readonly crossOriginIsolated: boolean
  requestAnimationFrame(callback: (frameAt: number) => void): number
}

export function probePage(sizes: ProbeSizes): Promise<PageProbe> {
  const page = globalThis as unknown as ProbedPage
  const startedAt = performance.now()
  const timeReadings = [startedAt]
  while (
    timeReadings.length < sizes.distinctTimes &&
    performance.now() - startedAt < sizes.timeBudgetMs
  ) {
    const now = performance.now()
    if (now !== timeReadings[timeReadings.length - 1]) timeReadings.push(now)
  }
  const readHeap = () => {
    const memory: unknown = Reflect.get(performance, 'memory')
    if (typeof memory !== 'object' || memory === null) return null
    const used: unknown = Reflect.get(memory, 'usedJSHeapSize')
    return typeof used === 'number' ? used : null
  }
  const heapBefore = readHeap()
  const ballast = Array.from({ length: sizes.ballastLength }, (_, index) => index)
  const heapAfter = readHeap()
  const isPreciseMemoryInfo =
    ballast.length > 0 && heapBefore !== null && heapAfter !== null && heapAfter !== heapBefore
  return new Promise((resolve) => {
    const frameTimes: number[] = []
    const onFrame = (frameAt: number) => {
      frameTimes.push(frameAt)
      if (frameTimes.length < sizes.frames) {
        page.requestAnimationFrame(onFrame)
        return
      }
      resolve({
        timeReadings,
        frameTimes,
        devicePixelRatio: page.devicePixelRatio,
        viewport: { width: page.innerWidth, height: page.innerHeight },
        crossOriginIsolated: page.crossOriginIsolated,
        isGcExposed: typeof Reflect.get(page, 'gc') === 'function',
        isPreciseMemoryInfo,
      })
    }
    page.requestAnimationFrame(onFrame)
  })
}
