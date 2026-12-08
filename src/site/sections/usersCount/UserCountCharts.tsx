import type { UserCountRow } from '../../../analysis/userCountSweep.ts'
import { userCountCategories } from '../../charts/categories.ts'
import type { Palette } from '../../palette/palette.ts'
import { MetricTabs } from '../metricCharts/MetricCharts.tsx'
import { GrowthBlock } from './GrowthBlock.tsx'
import type { GrowthMetric, UserCountMetric, UserCountMetricId } from './userCountMetrics.ts'
import { userCountChartOf } from './userCountMetrics.ts'

type UserCountChartsProps = {
  userCounts: readonly number[]
  rows: readonly UserCountRow[]
  passRows: readonly UserCountRow[]
  metrics: readonly UserCountMetric[]
  growthMetrics: readonly GrowthMetric[]
  palette: Palette
}

export function WideUserCountCharts({
  userCounts,
  rows,
  passRows,
  metrics,
  growthMetrics,
  palette,
}: UserCountChartsProps) {
  return (
    <>
      {growthMetrics.length === 0 ? null : (
        <GrowthBlock
          userCounts={userCounts}
          rows={rows}
          passRows={passRows}
          metrics={growthMetrics}
          palette={palette}
        />
      )}
      <div className={growthMetrics.length === 0 ? undefined : 'border-t border-line pt-8'}>
        <MetricTabs
          idPrefix="users-count"
          switchLabel="Metric by user count"
          charts={metrics.map((metric) => userCountChartOf(metric, rows, passRows, palette))}
          categories={userCountCategories(userCounts)}
          hasSideReadout
        />
      </div>
    </>
  )
}

export function NarrowUserCountCharts({
  userCounts,
  rows,
  passRows,
  metrics,
  growthMetrics,
  palette,
}: UserCountChartsProps) {
  function growthBlockOf(id: UserCountMetricId) {
    const growthMetric = growthMetrics.find((candidate) => candidate.id === id)
    if (growthMetric === undefined) return null
    return (
      <GrowthBlock
        userCounts={userCounts}
        rows={rows}
        passRows={passRows}
        metrics={[growthMetric]}
        palette={palette}
      />
    )
  }

  return (
    <MetricTabs
      idPrefix="users-count"
      switchLabel="Metric"
      charts={metrics.map((metric) => userCountChartOf(metric, rows, passRows, palette))}
      categories={userCountCategories(userCounts)}
      leadOf={growthBlockOf}
    />
  )
}
