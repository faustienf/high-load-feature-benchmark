import type { AppSize } from '../core/appLoad.ts'
import type { ComponentKind, DerivedName } from '../core/types.ts'

export type PassScenario = {
  durationMs: number
  startScoreRate: number
  endScoreRate: number
  userCount: number
  cpuSlowdown: number
}

export type RunSample = {
  events: number
  eventTimeMs: number | null
  loadPercent: number
  backlog: number
  uiLatencyMs: number | null
}

export type RenderCounts = {
  mounts: number
  renders: number
  wastedRenders: number
}

export type CountTotals = RenderCounts & {
  events: number
  sideEffects: number
  recomputes: number
}

export type ActualVsReference = {
  actual: number
  reference: number
}

type EventTimeMetric = 'boardEventTimeMs' | 'appEventTimeMs' | 'filterSortEventTimeMs'

export type EventCost = { windowMs: number } & Readonly<Record<EventTimeMetric, number | null>>

export type LatencyPercentiles = Readonly<Record<'p50' | 'p95' | 'max', number>>

type EnvironmentFlag = 'isGcExposed' | 'isPreciseMemoryInfo' | 'isHighlighting' | 'wasHidden'

export type RunEnvironment = { buildMode: string } & Readonly<Record<EnvironmentFlag, boolean>>

export type MismatchReport = {
  mismatchCount: number
  mismatches: readonly string[]
}

export type RunSummary = MismatchReport & {
  totals: CountTotals
  renders: Readonly<Record<ComponentKind, RenderCounts>>
  recomputes: Readonly<Record<DerivedName, ActualVsReference>>
  sideEffects: ActualVsReference
  delivery: { delivered: number; scheduled: number; deliveredBoardEvents: number }
  mainThread: { eventTimeMs: number | null; peakLoadPercent: number }
  eventCost: EventCost
  mount: { timeMs: number; heapMb: number | null } | null
  deriveMs: number
  app: AppSize
  maxLagMs: number
  uiLatencyMs: LatencyPercentiles | null
  environment: RunEnvironment
}

export type RunDetails = {
  samples: readonly RunSample[]
  summary: RunSummary
}

export type OptionalRunMetric =
  | 'boardEventTimeMs'
  | 'appEventTimeMs'
  | 'filterSortEventTimeMs'
  | 'endLoadPercent'
  | 'mountTimeMs'
  | 'mountHeapMb'
  | 'deriveMs'
  | 'uiLatencyP95Ms'

export type RunResult = Readonly<Record<OptionalRunMetric, number | null>> &
  MismatchReport & {
    delivered: number
    scheduled: number
    wasHidden: boolean
    measuredAt: string
    details: RunDetails | null
    scenarioKey?: string
  }

export type ScaleCell = {
  runs: readonly RunResult[]
  failedRuns: number
}

export type CellsByTechnology = Readonly<Record<string, ScaleCell>>

export type ResultsByScale = Readonly<Record<string, CellsByTechnology>>

export type ScenarioResults = {
  scenario: PassScenario
  savedAt: string
  resultsByScale: ResultsByScale
}

export type PassBuild = {
  mode: string
  react: string
  reactCompiler: boolean
}

export type LegacyEnvironment = {
  browser: string
  os: string
  machine: string
}

export type Viewport = {
  width: number
  height: number
}

export type MeasuredEnvironment = {
  browser: string
  flags: readonly string[]
  os: string
  cpuModel: string | null
  memoryGb: number | null
  viewport: Viewport
  devicePixelRatio: number
  crossOriginIsolated: boolean
  timerResolutionMs: number
  isGcExposed: boolean
  isPreciseMemoryInfo: boolean
  rafHz: number
  cpuRatios: Readonly<Record<string, number>>
}

export type PassEnvironment = LegacyEnvironment | MeasuredEnvironment

export type PackageVersions = Readonly<Record<string, string>>

export type PassVersions = {
  workload: number
  harness: number
  analysis: number
}

export type PassSource = {
  commit: string | null
  isDraft: boolean
}

type PassBody = {
  id: string
  label: string
  harness: string
  note: string
  build: PassBuild
  libraries: Readonly<Record<string, PackageVersions>>
  scenarios: readonly ScenarioResults[]
}

export type LegacyPass = PassBody & {
  schemaVersion: 1
  environment: LegacyEnvironment
}

export type MeasuredPass = PassBody & {
  schemaVersion: 2
  versions: PassVersions
  workloadFingerprint: string
  source: PassSource
  environment: MeasuredEnvironment
}

export type Pass = LegacyPass | MeasuredPass
