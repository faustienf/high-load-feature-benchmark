import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { scaleCategories } from '../../charts/categories.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { Section } from '../../ui/Section.tsx'
import { MetricCharts } from '../metricCharts/MetricCharts.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { keyMetricChart, keyMetricsFor } from './keyMetricDefinitions.ts'

export function KeyMetrics({ data, visibleTechnologies, palette, cpu, cpuControl }: SectionProps) {
  const grid = buildStatsByScale(data.results, data.technologies)
  const charts = keyMetricsFor(cpu, grid).map((metric) =>
    keyMetricChart(metric, grid, visibleTechnologies, palette),
  )
  return (
    <Section
      id={resultsSections.keyMetrics.id}
      title={resultsSections.keyMetrics.title}
      lead={
        <>
          How each library's costs move as{' '}
          <MethodLink to="app-scales">the app around the board grows</MethodLink>. Every point is
          the median of the counted runs; the thin bar beside it spans the lowest and highest run.
        </>
      }
      actions={cpuControl}
    >
      {charts.length === 0 ? (
        <p className="text-sm text-ink-muted">This scenario has no key metrics to show.</p>
      ) : (
        <MetricCharts
          idPrefix="key-metrics"
          switchLabel="Metric"
          charts={charts}
          categories={scaleCategories(grid.scales)}
        />
      )}
    </Section>
  )
}
