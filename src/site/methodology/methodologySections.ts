export type MethodologySection = {
  id: string
  title: string
  kicker: string
  summary: string
}

export const methodologySections = {
  purpose: {
    id: 'purpose',
    kicker: 'Why',
    title: 'What it compares and why',
    summary: 'A live board inside a large app, sharing one store',
  },
  scenario: {
    id: 'scenario',
    kicker: 'Input',
    title: 'The scenario',
    summary: 'Users, events, the ramp, seeds and checkpoints',
  },
  appLoad: {
    id: 'app-load',
    kicker: 'App',
    title: 'The rest of the app',
    summary: 'Features, hidden subscribers and side effects',
  },
  measurement: {
    id: 'measurement',
    kicker: 'Metrics',
    title: 'How a run is measured',
    summary:
      'Mount time, filter & sort, event time, UI latency, main-thread load, lost events, heap and counts',
  },
  repeats: {
    id: 'repeats',
    kicker: 'Statistics',
    title: 'Repeats and noise',
    summary: 'Medians, the details run and how far numbers move',
  },
  severity: {
    id: 'severity',
    kicker: 'Scoring',
    title: 'Severity and Score',
    summary: 'Factors, anchors and how the heatmap gets its colors',
  },
  headroom: {
    id: 'headroom',
    kicker: 'Headroom',
    title: 'Headroom bands',
    summary: 'How much main thread is left at the end of the ramp',
  },
  fairness: {
    id: 'fairness',
    kicker: 'Rules',
    title: 'Fairness rules',
    summary: 'What every port does the same way',
  },
  limitations: {
    id: 'limitations',
    kicker: 'Caveats',
    title: 'Limitations',
    summary: 'What these numbers cannot tell you',
  },
  legacyPass: {
    id: 'legacy-pass',
    kicker: 'Data',
    title: 'The legacy pass',
    summary: 'Where the current numbers come from',
  },
} as const satisfies Readonly<Record<string, MethodologySection>>

export const methodologyOrder: readonly MethodologySection[] = [
  methodologySections.purpose,
  methodologySections.scenario,
  methodologySections.appLoad,
  methodologySections.measurement,
  methodologySections.repeats,
  methodologySections.severity,
  methodologySections.headroom,
  methodologySections.fairness,
  methodologySections.limitations,
  methodologySections.legacyPass,
]

export const methodologyAnchors = {
  users: 'users',
  events: 'events',
  ramp: 'ramp',
  phases: 'phases',
  seeds: 'seeds',
  checkpoints: 'checkpoints',
  appScales: 'app-scales',
  hiddenComponents: 'hidden-components',
  sideEffects: 'side-effects',
  runTimeline: 'run-timeline',
  eventTime: 'event-time',
  mainThreadLoad: 'main-thread-load',
  deliveredShare: 'delivered-share',
  uiLatency: 'ui-latency',
  mountTime: 'mount-time',
  retainedHeap: 'retained-heap',
  deriveTime: 'derive-time',
  renderCounting: 'render-counting',
  correctness: 'correctness-checks',
  countGate: 'count-gate',
  cpuSlowdown: 'cpu-slowdown',
  detailsRun: 'details-run',
  noise: 'noise',
  blocks: 'blocks',
  anchors: 'anchors',
  ratios: 'ratios',
  score: 'score',
  scoreCaveats: 'score-caveats',
  eventLife: 'event-life',
  lostEvents: 'lost-events',
  recomputes: 'recomputes',
  factors: 'factors',
  twoJudgements: 'two-judgements',
  scoreExample: 'score-example',
  runSpread: 'run-spread',
} as const

export type MethodologyAnchor = (typeof methodologyAnchors)[keyof typeof methodologyAnchors]

export type MethodologySectionId =
  (typeof methodologySections)[keyof typeof methodologySections]['id']

export function methodologyLink(target: MethodologyAnchor | MethodologySectionId) {
  return `${import.meta.env.BASE_URL}methodology/#${target}`
}
