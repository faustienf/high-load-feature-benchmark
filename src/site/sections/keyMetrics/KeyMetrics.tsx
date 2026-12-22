import { blockSeconds } from '../../../analysis/scoreboard.ts'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { scaleCategories } from '../../charts/categories.ts'
import { DotSample } from '../../charts/DotSample.tsx'
import { resultsSections } from '../../results/resultsSections.ts'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { valueFill } from '../../ui/meterStyle.ts'
import { Legend, LegendItem } from '../blocks/Legend.tsx'
import { MetricCharts } from '../metricCharts/MetricCharts.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { BlockFactorReadings } from './BlockFactorReadings.tsx'
import { keyMetricChart, keyMetricsFor } from './keyMetricDefinitions.tsx'

const sampleRows = 2
const medianSample = [{ filled: 2 }, { filled: 2 }] as const
const highestRunSample = [
  { filled: 0, rings: 2 },
  { filled: 0, rings: 2 },
] as const

function KeyMetricsLegend({ scaleCount }: { scaleCount: number }) {
  const groupSample = Array.from({ length: scaleCount }, () => ({ filled: sampleRows }))
  return (
    <Legend>
      <LegendItem mark={<DotSample rows={sampleRows} columns={medianSample} />}>
        up to the median
      </LegendItem>
      <LegendItem mark={<DotSample rows={sampleRows} columns={highestRunSample} />}>
        on to the highest run
      </LegendItem>
      {scaleCount < 2 ? null : (
        <LegendItem
          mark={<DotSample rows={sampleRows} columns={groupSample} lastColor={valueFill} />}
        >
          color: picked scale, gray: others
        </LegendItem>
      )}
    </Legend>
  )
}

export function KeyMetrics({ data, visibleTechnologies, palette }: SectionProps) {
  const grid = buildStatsByScale(data.results, data.technologies)
  const metrics = keyMetricsFor(grid)
  const charts = metrics.map((metric) => keyMetricChart(metric, grid, visibleTechnologies, palette))
  return (
    <ResultsSection
      id={resultsSections.keyMetrics.id}
      title={resultsSections.keyMetrics.title}
      lead={
        <>
          One chart for each <MethodLink to="factors">Score factor</MethodLink> as{' '}
          <MethodLink to="app-scales">the app around the board grows</MethodLink>. Here{' '}
          <BlockFactorReadings durationMs={data.scenario.durationMs} />; the Score judges both per{' '}
          {`${blockSeconds}-second`} block ({resultsSections.heatmap.title}).
        </>
      }
    >
      {charts.length === 0 ? (
        <p className="text-sm text-ink-muted">This scenario has no key metrics to show.</p>
      ) : (
        <div className="space-y-3">
          <KeyMetricsLegend scaleCount={grid.scales.length} />
          <MetricCharts
            idPrefix="key-metrics"
            switchLabel="Metric"
            charts={charts}
            categories={scaleCategories(grid.scales)}
          />
        </div>
      )}
    </ResultsSection>
  )
}
