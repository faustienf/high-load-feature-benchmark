import { blockSeconds } from '../../../analysis/scoreboard.ts'
import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { scaleCategories } from '../../charts/categories.ts'
import { DotSample } from '../../charts/DotSample.tsx'
import { listText } from '../../format/listText.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { ResultsSection } from '../../results/ResultsSection.tsx'
import { Legend, LegendItem, LegendSample } from '../blocks/Legend.tsx'
import { MetricCharts } from '../metricCharts/MetricCharts.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { BlockFactorReadings } from './BlockFactorReadings.tsx'
import { GrowthFormula } from './GrowthFormula.tsx'
import { growthNotes, keyMetricChart, keyMetricsFor } from './keyMetricDefinitions.tsx'

const sampleRows = 2
const medianSample = [{ filled: 2 }, { filled: 2 }] as const
const highestRunSample = [
  { filled: 0, rings: 2 },
  { filled: 0, rings: 2 },
] as const

type KeyMetricsLegendProps = {
  scaleCount: number
  libraryColor: string | undefined
  growthTitles: readonly string[]
}

function KeyMetricsLegend({ scaleCount, libraryColor, growthTitles }: KeyMetricsLegendProps) {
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
          mark={<DotSample rows={sampleRows} columns={groupSample} lastColor={libraryColor} />}
        >
          color: picked scale, gray: others
        </LegendItem>
      )}
      {growthTitles.length === 0 ? null : (
        <LegendItem mark={<LegendSample>×n</LegendSample>}>
          <span className="sr-only">growth in {listText(growthTitles)}: </span>
          <GrowthFormula />, flatter is better
        </LegendItem>
      )}
    </Legend>
  )
}

export function KeyMetrics({ data, visibleTechnologies, palette }: SectionProps) {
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
          <KeyMetricsLegend
            scaleCount={grid.scales.length}
            libraryColor={charts[0]?.series[0]?.style.color}
            growthTitles={growthTitles}
          />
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
