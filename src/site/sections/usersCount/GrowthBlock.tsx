import { useState } from 'react'
import type { UserCountRow } from '../../../analysis/userCountSweep.ts'
import { plotPlateLook } from '../../charts/plotPlate.ts'
import { Marker } from '../../palette/Marker.tsx'
import type { Palette, TechnologyStyle } from '../../palette/palette.ts'
import { DataTable } from '../../ui/DataTable.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { TableToggle } from '../../ui/TableToggle.tsx'
import type { DataColumn } from '../../ui/DataTable.tsx'
import { GrowthPanel } from './GrowthPanel.tsx'
import type { GrowthFormats, GrowthPoints, GrowthRow } from './growthText.ts'
import { endpointsText, growthFormatsOf } from './growthText.ts'
import type { GrowthMetric } from './userCountMetrics.ts'
import { growthOf, pointsOf } from './userCountMetrics.ts'

type GrowthBlockProps = {
  userCounts: readonly number[]
  rows: readonly UserCountRow[]
  passRows: readonly UserCountRow[]
  metrics: readonly GrowthMetric[]
  palette: Palette
}

type TableRow = {
  style: TechnologyStyle
  byMetric: readonly GrowthRow[]
}

function growthPointsOf(
  metric: GrowthMetric,
  userCounts: readonly number[],
  row: UserCountRow,
): GrowthPoints {
  return { growth: growthOf(userCounts, row, metric), points: pointsOf(row, metric.read) }
}

function rowsFor(
  metric: GrowthMetric,
  userCounts: readonly number[],
  rows: readonly UserCountRow[],
  palette: Palette,
): GrowthRow[] {
  return rows.map((row) => ({
    style: palette.of(row.technology),
    ...growthPointsOf(metric, userCounts, row),
  }))
}

function passFormatsFor(
  metric: GrowthMetric,
  userCounts: readonly number[],
  passRows: readonly UserCountRow[],
): GrowthFormats {
  return growthFormatsOf(
    passRows.map((row) => growthPointsOf(metric, userCounts, row)),
    userCounts,
    metric.unit,
  )
}

type GrowthTableProps = {
  metrics: readonly GrowthMetric[]
  panels: readonly (readonly GrowthRow[])[]
  formats: readonly GrowthFormats[]
}

function tableColumns({
  metrics,
  formats,
}: Pick<GrowthTableProps, 'metrics' | 'formats'>): DataColumn<TableRow>[] {
  return [
    {
      id: 'library',
      header: 'Library',
      cell: ({ style }) => (
        <span className="inline-flex items-center gap-2">
          <Marker slot={style} />
          {style.label}
        </span>
      ),
    },
    ...metrics.map((metric, index): DataColumn<TableRow> => {
      const metricFormats = formats[index]
      return {
        id: metric.id,
        align: 'end',
        header: (
          <>
            <span className="block">{metric.title}</span>
            <span className="block font-normal">{metric.unit} per 100 users</span>
          </>
        ),
        cell: ({ byMetric }) => {
          const growth = byMetric[index]?.growth ?? null
          if (growth === null || metricFormats === undefined) {
            return <span className="text-ink-muted">—</span>
          }
          const text = metricFormats.growth.spread(growth.median, growth.min, growth.max)
          return (
            <>
              <span className="block font-bold">{text.value}</span>
              {text.range === null ? null : (
                <span className="block text-xs text-ink-muted">{text.range}</span>
              )}
              <span className="block text-xs text-ink-muted">
                {endpointsText(growth, metricFormats.end)}
              </span>
            </>
          )
        },
      }
    }),
  ]
}

function GrowthTable({ metrics, panels, formats }: GrowthTableProps) {
  const tableRows = (panels[0] ?? []).map(({ style }, rowIndex) => ({
    style,
    byMetric: panels.flatMap((panel) => {
      const row = panel[rowIndex]
      return row === undefined ? [] : [row]
    }),
  }))
  return (
    <DataTable
      caption="Growth per 100 users"
      columns={tableColumns({ metrics, formats })}
      rows={tableRows}
      rowKey={({ style }) => style.technology}
      rowTechnology={({ style }) => style.technology}
    />
  )
}

export function GrowthBlock({ userCounts, rows, passRows, metrics, palette }: GrowthBlockProps) {
  const [isTable, setIsTable] = useState(false)
  const panels = metrics.map((metric) => rowsFor(metric, userCounts, rows, palette))
  const formats = metrics.map((metric) => passFormatsFor(metric, userCounts, passRows))
  const [onlyMetric] = metrics
  const [onlyFormats] = formats
  const isSingle = metrics.length === 1 && onlyMetric !== undefined && onlyFormats !== undefined
  return (
    <Panel
      title={
        <>
          Growth per 100 users
          {isSingle ? <span className="sr-only">, {onlyMetric.title}</span> : null}
        </>
      }
      headingLevel={3}
      actions={<TableToggle isTable={isTable} onToggle={() => setIsTable(!isTable)} />}
      actionHeight="compact"
      bodyClassName="space-y-3 p-3"
    >
      <p className="max-w-prose text-sm leading-6 text-ink-muted">
        How much each value grows with every 100 more users, between the fewest and the most users
        measured. The square comes from the medians; the line is the widest estimate from the lowest
        and highest runs, so overlapping lines are within the noise.
      </p>
      {isTable ? (
        <GrowthTable metrics={metrics} panels={panels} formats={formats} />
      ) : isSingle ? (
        <GrowthPanel
          metric={onlyMetric}
          rows={panels[0] ?? []}
          formats={onlyFormats}
          hasTitle={false}
          className={`px-3 pt-2 pb-1.5 ${plotPlateLook}`}
        />
      ) : (
        <div className={`grid grid-cols-3 divide-x divide-line ${plotPlateLook}`}>
          {metrics.map((metric, index) => {
            const metricFormats = formats[index]
            return metricFormats === undefined ? null : (
              <GrowthPanel
                key={metric.id}
                metric={metric}
                rows={panels[index] ?? []}
                formats={metricFormats}
                className="px-3 pt-2 pb-1.5"
              />
            )
          })}
        </div>
      )}
    </Panel>
  )
}
