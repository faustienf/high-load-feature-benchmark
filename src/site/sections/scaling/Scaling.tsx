import { buildStatsByScale } from '../../../analysis/statsByScale.ts'
import { scaleCategories } from '../../charts/categories.ts'
import { resultsSections } from '../../results/resultsSections.ts'
import { EmptyState } from '../../ui/EmptyState.tsx'
import { Section } from '../../ui/Section.tsx'
import { MetricCharts } from '../metricCharts/MetricCharts.tsx'
import type { MetricChart } from '../metricCharts/MetricCharts.tsx'
import { MethodLink } from '../MethodLink.tsx'
import type { SectionProps } from '../sectionProps.ts'
import { scalingCharts, unmeasuredNotes } from './scalingMetrics.ts'

const { id, title } = resultsSections.scaling

const lead = (
  <>
    The other costs that move with the app around the board: how fast event time climbs from the
    first scale, filter and sort work, delivery, memory and derive time. Points are{' '}
    <MethodLink to="repeats">medians of the counted runs</MethodLink>.
  </>
)

function widenFirstWhenOdd<Chart extends MetricChart>(charts: readonly Chart[]): Chart[] {
  const leadsWide = charts.length % 2 === 1
  return charts.map((chart, index) => ({ ...chart, isWide: leadsWide && index === 0 }))
}

export function Scaling({ data, visibleTechnologies, palette, cpuControl }: SectionProps) {
  const grid = buildStatsByScale(data.results, data.technologies)
  const charts = widenFirstWhenOdd(scalingCharts(grid, visibleTechnologies, palette))
  const notes = unmeasuredNotes(grid)
  const hasVisibleRows = grid.rows.some(
    (row) =>
      visibleTechnologies.includes(row.technology) && row.byScale.some((stats) => stats !== null),
  )

  function renderBody() {
    if (charts.length === 0) {
      return <p className="text-sm text-ink-muted">This scenario has no scaling metrics to show.</p>
    }
    if (!hasVisibleRows) {
      return (
        <EmptyState title="No runs for the libraries shown">
          None of the selected libraries has runs in this scenario.
        </EmptyState>
      )
    }
    return (
      <MetricCharts
        idPrefix="scaling"
        switchLabel="Metric"
        charts={charts}
        categories={scaleCategories(grid.scales)}
      />
    )
  }

  return (
    <Section id={id} title={title} lead={lead} actions={cpuControl}>
      <div className="space-y-4">
        {renderBody()}
        {notes.length === 0 ? null : (
          <div className="space-y-1 text-sm text-ink-muted">
            {notes.map((note) => (
              <p key={note}>{note}</p>
            ))}
          </div>
        )}
      </div>
    </Section>
  )
}
