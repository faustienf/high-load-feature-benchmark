import { useId, useState } from 'react'
import { Marker } from '../../palette/Marker.tsx'
import type { TechnologyStyle } from '../../palette/palette.ts'
import { ChevronRightIcon } from '../../ui/sectionIcons.tsx'
import type { DetailsColumn } from './internalsData.ts'
import { MarkedValue, MarksKey } from './MarkGlyph.tsx'
import type {
  TotalsColumnSpec,
  TotalsMetric,
  TotalsMetricId,
  TotalsReader,
} from './totalsMetrics.ts'
import { barShareOf, marksShown, metricsByIdOf } from './totalsMetrics.ts'
import type { TotalsLayoutProps } from './TotalsTable.tsx'
import { SpecValue } from './TotalsTable.tsx'

const percent = 100

function Bar({ share, style }: { share: number | null; style: TechnologyStyle }) {
  if (share === null) {
    return <span aria-hidden="true" className="col-span-2 h-1.5 rounded-full hatched" />
  }
  return (
    <span
      aria-hidden="true"
      className="col-span-2 h-1.5 overflow-hidden rounded-full bg-surface-raised"
    >
      <span
        className="block h-full rounded-full"
        style={{ width: `${share * percent}%`, backgroundColor: style.color }}
      />
    </span>
  )
}

type KeyValuesProps = {
  column: DetailsColumn
  specs: readonly TotalsColumnSpec[]
  metricsById: ReadonlyMap<string, TotalsMetric>
  reader: TotalsReader
}

function KeyValues({ column, specs, metricsById, reader }: KeyValuesProps) {
  return (
    <div className="space-y-2 border-t border-line px-3 py-3">
      <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-2 text-sm leading-5">
        {specs.map((spec) => (
          <div key={spec.id} className="col-span-2 grid grid-cols-subgrid">
            <dt className="text-ink-muted">{spec.label}</dt>
            <dd className="text-right">
              <SpecValue spec={spec} column={column} metricsById={metricsById} reader={reader} />
            </dd>
          </div>
        ))}
      </dl>
      <MarksKey marks={marksShown([...metricsById.values()], [column], reader)} />
    </div>
  )
}

type BarRowProps = KeyValuesProps & {
  metric: TotalsMetric
  columns: readonly DetailsColumn[]
  style: TechnologyStyle
}

function BarRow({ metric, column, columns, style, specs, metricsById, reader }: BarRowProps) {
  const reading = reader(metric, column)
  return (
    <li data-tech={column.technology}>
      <details className="group/row">
        <summary className="grid min-h-11 cursor-pointer list-none grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2 gap-y-2 px-3 py-2.5 select-none hover:bg-surface-raised [&::-webkit-details-marker]:hidden">
          <span className="inline-flex h-6 items-center gap-1.5">
            <ChevronRightIcon className="size-3.5 shrink-0 text-ink-muted group-open/row:rotate-90 motion-safe:transition-transform" />
            <Marker slot={style} />
          </span>
          <span className="min-w-0 leading-6">
            <span className="block font-medium break-words">{style.label}</span>
            <span className="block">
              <MarkedValue mark={reading.mark} text={reading.text} />
            </span>
          </span>
          <Bar share={barShareOf(metric, column, columns)} style={style} />
        </summary>
        <KeyValues column={column} specs={specs} metricsById={metricsById} reader={reader} />
      </details>
    </li>
  )
}

function defaultMetricId(columns: readonly DetailsColumn[]): TotalsMetricId {
  const isAnyUndelivered = columns.some(
    ({ summary }) => summary.delivery.delivered < summary.delivery.scheduled,
  )
  return isAnyUndelivered ? 'delivered' : 'mainThread'
}

export function TotalsBars({ columns, metrics, specs, reader, palette, scale }: TotalsLayoutProps) {
  const selectId = useId()
  const noteId = useId()
  const [chosenId, setChosenId] = useState<TotalsMetricId | null>(null)
  const metricsById = metricsByIdOf(metrics)
  const metric = metricsById.get(chosenId ?? defaultMetricId(columns)) ?? metrics[0]
  if (metric === undefined) return null
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <label htmlFor={selectId} className="block text-sm font-medium">
          Metric
        </label>
        <select
          id={selectId}
          value={metric.id}
          aria-describedby={noteId}
          onChange={(event) => {
            const next = metricsById.get(event.target.value)
            if (next !== undefined) setChosenId(next.id)
          }}
          className="block min-h-11 w-full rounded-lg border border-line-strong bg-surface px-3 text-sm text-ink"
        >
          {metrics.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
        <p id={noteId} className="text-xs text-ink-muted">
          {metric.note}
        </p>
      </div>
      <ul
        aria-label={`${metric.label} at scale ${scale}, one run per library. Open a row for all of its totals.`}
        className="divide-y divide-line rounded-lg border border-line"
      >
        {columns.map((column) => (
          <BarRow
            key={column.technology}
            metric={metric}
            column={column}
            columns={columns}
            style={palette.of(column.technology)}
            specs={specs}
            metricsById={metricsById}
            reader={reader}
          />
        ))}
      </ul>
      <MarksKey marks={marksShown([metric], columns, reader)} />
    </div>
  )
}
