import { endLoadWindowSeconds } from '../../../analysis/runRecord.ts'
import { blockSeconds } from '../../../analysis/scoreboard.ts'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { scaleCategories } from '../../charts/categories.ts'
import { listText } from '../../format/listText.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { MetricCharts } from '../metricCharts/MetricCharts.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { growthNotes, keyMetricChart, keyMetricsFor } from './keyMetricDefinitions.ts'

function growthSentence(titles: readonly string[]) {
  if (titles.length === 0) return null
  const verb = titles.length === 1 ? 'shows' : 'show'
  return ` ${listText(titles)} also ${verb} growth: each library’s medians divided by its own first measured scale.`
}

export function KeyMetrics({ data, visibleTechnologies, palette, cpuControl }: SectionProps) {
  const grid = buildStatsByScale(data.results, data.technologies)
  const metrics = keyMetricsFor(grid)
  const charts = metrics.map((metric) => keyMetricChart(metric, grid, visibleTechnologies, palette))
  const growthTitles = charts
    .filter((chart) => chart.growth !== undefined)
    .map(({ title }) => title)
  const notes = growthNotes(metrics, grid)
  return (
    <ResultsSection
      id={resultsSections.keyMetrics.id}
      title={resultsSections.keyMetrics.title}
      lead={
        <>
          One chart for each <MethodLink to="factors">Score factor</MethodLink> as{' '}
          <MethodLink to="app-scales">the app around the board grows</MethodLink>. The Score judges
          load and UI latency per {`${blockSeconds}-second`} block ({resultsSections.heatmap.title}
          ); here they are each run's load over its last {endLoadWindowSeconds}&nbsp;s and its p95.
          Every point is the median of the counted runs; the thin bar beside it spans the lowest and
          highest run.{growthSentence(growthTitles)}
        </>
      }
      actions={cpuControl}
    >
      {charts.length === 0 ? (
        <p className="text-sm text-ink-muted">This scenario has no key metrics to show.</p>
      ) : (
        <div className="space-y-3">
          <MetricCharts
            idPrefix="key-metrics"
            switchLabel="Metric"
            charts={charts}
            categories={scaleCategories(grid.scales)}
          />
          {notes.length === 0 ? null : (
            <ul className="space-y-1 text-sm text-ink-muted">
              {notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </ResultsSection>
  )
}
