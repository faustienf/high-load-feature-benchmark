import type { SampleReader } from '../../../analysis/secondBySecond.ts'
import { eventWeightedMeanMs, peakOf } from '../../../analysis/secondBySecond.ts'
import { millisecondsPerSecond } from '../../../core/scenario.ts'
import type { RunSample } from '../../../results/passTypes.ts'
import type { ValueAxis } from '../../charts/chartTypes.ts'
import { periodMsOf } from '../../methodology/facts/streamPeriods.ts'
import type { MethodTarget } from '../MethodLink.tsx'

export const filterPeriodSeconds = periodMsOf('filter') / millisecondsPerSecond

export type PerSecondMetricId = 'event' | 'load' | 'behind' | 'latency'

export type WholeRunFigure = {
  label: string
  of: (samples: readonly RunSample[]) => number | null
}

export type PerSecondMetric = {
  id: PerSecondMetricId
  tab: string
  title: string
  axis: ValueAxis
  read: SampleReader
  wholeRun: WholeRunFigure
  howToRead: string
  method: MethodTarget
}

const readEventTime: SampleReader = (sample) => sample.eventTimeMs
const readLoad: SampleReader = (sample) => sample.loadPercent
const readBacklog: SampleReader = (sample) => sample.backlog
const readUiLatency: SampleReader = (sample) => sample.uiLatencyMs

function peakFigure(label: string, read: SampleReader): WholeRunFigure {
  return { label, of: (samples) => peakOf(samples, read) }
}

export const perSecondMetrics: readonly PerSecondMetric[] = [
  {
    id: 'event',
    tab: 'Per event',
    title: 'Main-thread time per event',
    axis: { kind: 'log', unit: 'ms', minRange: 1 },
    read: readEventTime,
    wholeRun: { label: 'Mean per event', of: eventWeightedMeanMs },
    method: 'event-time',
    howToRead: `Average main-thread time for one event in that second, from the dispatch to the end of the React commit. Every event counts, from the board and from the rest of the app. The filter changes every ${filterPeriodSeconds} s and with it the number of rows on screen, which is why the lines move in steps. Logarithmic scale.`,
  },
  {
    id: 'load',
    tab: 'Load',
    title: 'Load from events',
    axis: { kind: 'linear', unit: '%', minRange: 100 },
    read: readLoad,
    wholeRun: peakFigure('Peak load', readLoad),
    method: 'main-thread-load',
    howToRead:
      'The share of each second the main thread spends on events. Lower leaves more time for everything else on the page; at 100% the thread is busy the whole second and new events start to wait in a queue.',
  },
  {
    id: 'behind',
    tab: 'Behind',
    title: 'Events behind schedule',
    axis: { kind: 'linear', unit: 'count', minRange: 10, countNoun: 'events' },
    read: readBacklog,
    wholeRun: peakFigure('Most behind', readBacklog),
    method: 'delivered-share',
    howToRead:
      'Events that were already due but had not been delivered yet. A few waiting events are normal for every library; a line that keeps rising means the library falls further behind, a falling one means it is catching up. Only runs that fell behind have seconds after the schedule.',
  },
  {
    id: 'latency',
    tab: 'Latency',
    title: 'UI latency, worst in each second',
    axis: { kind: 'log', unit: 'ms', minRange: 100 },
    read: readUiLatency,
    wholeRun: peakFigure('Worst latency', readUiLatency),
    method: 'ui-latency',
    howToRead:
      'How late the unread counter shows its new number: from the moment the event was due to the React commit that puts it on screen, worst case in each second. Past about 100 ms the delay is easy to notice; a line that heads up means the library cannot keep up with the stream. Logarithmic scale.',
  },
]
