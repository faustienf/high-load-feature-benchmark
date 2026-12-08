import type { SampleReader } from '../../../analysis/secondBySecond.ts'
import {
  scheduleSecondsOf,
  scoreRateAtSecond,
  secondCountOf,
} from '../../../analysis/secondBySecond.ts'
import type { PassScenario, RunSample } from '../../../results/passTypes.ts'
import { catchingUpFrom, secondCategories } from '../../charts/categories.ts'
import type { ChartCategory, ChartSeries } from '../../charts/chartTypes.ts'
import { exactSpread } from '../../charts/spreadValues.ts'
import type { Palette } from '../../palette/palette.ts'
import { directionNote } from '../metricCharts/directionNote.ts'
import type { MetricChart } from '../metricCharts/MetricCharts.tsx'
import { perSecondMetrics } from './perSecondMetrics.ts'
import type { PerSecondMetricId } from './perSecondMetrics.ts'

export type PerSecondRun = {
  technology: string
  samples: readonly RunSample[]
}

export type PerSecondView = {
  categories: readonly ChartCategory[]
  catchingUpFrom: number | undefined
  lastScheduledIndex: number
  seriesOf: (read: SampleReader) => ChartSeries[]
}

function pointsOf(samples: readonly RunSample[], read: SampleReader, secondCount: number) {
  return Array.from({ length: secondCount }, (_, index) => {
    const sample = samples[index]
    return sample === undefined ? null : exactSpread(read(sample))
  })
}

export function perSecondView(
  runs: readonly PerSecondRun[],
  scenario: PassScenario,
  palette: Palette,
): PerSecondView {
  const scheduleSeconds = scheduleSecondsOf(scenario)
  const secondCount = secondCountOf(
    runs.map(({ samples }) => samples),
    scheduleSeconds,
  )
  return {
    categories: secondCategories(secondCount, {
      scheduleSeconds,
      rateAt: (second) => scoreRateAtSecond(scenario, second),
    }),
    catchingUpFrom: catchingUpFrom(secondCount, scheduleSeconds),
    lastScheduledIndex: Math.min(scheduleSeconds, secondCount) - 1,
    seriesOf: (read) =>
      runs.map(({ technology, samples }) => ({
        style: palette.of(technology),
        points: pointsOf(samples, read, secondCount),
        finishedFrom: samples.length,
      })),
  }
}

export function perSecondCharts(
  passRuns: readonly PerSecondRun[],
  visibleTechnologies: readonly string[],
  scenario: PassScenario,
  palette: Palette,
) {
  const runs = passRuns.filter(({ technology }) => visibleTechnologies.includes(technology))
  const view = perSecondView(runs, scenario, palette)
  const passView = perSecondView(passRuns, scenario, palette)
  const charts = perSecondMetrics.map((metric): MetricChart<PerSecondMetricId> => ({
    ...metric,
    note: directionNote(metric.axis),
    series: view.seriesOf(metric.read),
    passSeries: passView.seriesOf(metric.read),
    look: { hasWhiskers: false, marksSelectedOnly: true, shadedFrom: view.catchingUpFrom },
    readoutNote: 'one run each',
  }))
  return { view, charts }
}
