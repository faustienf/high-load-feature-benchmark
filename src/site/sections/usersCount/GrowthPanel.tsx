import { useId } from 'react'
import type { AlignedColumn } from '../../format/alignedFormat.ts'
import { Marker } from '../../palette/Marker.tsx'
import type { GrowthAxis } from './growthAxis.ts'
import { growthAxisOf, positionOn, tickLabelsOf } from './growthAxis.ts'
import type { EndpointFormat, GrowthFormats, GrowthRow } from './growthText.ts'
import { endpointsText, measuredGrowths } from './growthText.ts'
import type { GrowthMetric } from './userCountMetrics.ts'

function percent(value: number) {
  return `${value}%`
}

function Track({ axis, row }: { axis: GrowthAxis; row: GrowthRow }) {
  const { growth, style } = row
  return (
    <div aria-hidden="true" className="relative mx-2 mt-1 h-4">
      {axis.ticks.map((tick) => (
        <span
          key={tick}
          className={`absolute inset-y-0 w-px ${tick === 0 ? 'bg-line-strong' : 'bg-line'}`}
          style={{ left: percent(positionOn(axis, tick)) }}
        />
      ))}
      {growth === null || growth.min === growth.max ? null : (
        <>
          <span
            className="absolute top-1/2 h-1 -translate-y-1/2 opacity-60"
            style={{
              left: percent(positionOn(axis, growth.min)),
              width: percent(positionOn(axis, growth.max) - positionOn(axis, growth.min)),
              backgroundColor: style.color,
            }}
          />
          {[growth.min, growth.max].map((end, index) => (
            <span
              key={index}
              className="absolute inset-y-0 w-0.5 -translate-x-1/2 opacity-60"
              style={{ left: percent(positionOn(axis, end)), backgroundColor: style.color }}
            />
          ))}
        </>
      )}
      {growth === null ? null : (
        <span
          className="absolute top-1/2 grid -translate-1/2 place-items-center"
          style={{ left: percent(positionOn(axis, growth.median)) }}
        >
          <Marker slot={style} className="size-2.5 bg-chart-surface" />
        </span>
      )}
    </div>
  )
}

type GrowthRowViewProps = {
  row: GrowthRow
  axis: GrowthAxis
  growthFormat: AlignedColumn
  formatEnd: EndpointFormat
}

function GrowthValue({
  growth,
  growthFormat,
}: Pick<GrowthRow, 'growth'> & { growthFormat: AlignedColumn }) {
  if (growth === null) return <span className="text-ink-muted">no reading</span>
  const text = growthFormat.spread(growth.median, growth.min, growth.max)
  const runs = text.range === null ? 'the same in every run' : `across runs ${text.range}`
  return (
    <span className="font-bold whitespace-nowrap">
      {text.value}
      <span className="sr-only">{` per 100 users; ${runs}`}</span>
    </span>
  )
}

function GrowthRowView({ row, axis, growthFormat, formatEnd }: GrowthRowViewProps) {
  const { style, growth } = row
  return (
    <li data-tech={style.technology} className="py-2">
      <p className="flex items-baseline justify-between gap-3 text-sm">
        <span className="flex min-w-0 items-center gap-2 self-center">
          <Marker slot={style} />
          <span className="min-w-0 break-words">{style.label}</span>
        </span>
        <GrowthValue growth={growth} growthFormat={growthFormat} />
      </p>
      <Track axis={axis} row={row} />
      <p className="mt-0.5 text-xs text-ink-muted">
        {growth === null ? 'Not measured at two user counts' : endpointsText(growth, formatEnd)}
      </p>
    </li>
  )
}

function AxisLabels({ axis, unit }: { axis: GrowthAxis; unit: string }) {
  const labels = tickLabelsOf(axis, unit)
  const last = labels.length - 1
  return (
    <div aria-hidden="true" className="relative mx-2 h-4 text-xs text-ink-muted">
      {axis.ticks.map((tick, index) => {
        const shift = index === 0 ? '' : index === last ? '-translate-x-full' : '-translate-x-1/2'
        return (
          <span
            key={tick}
            className={`absolute top-0 whitespace-nowrap ${shift}`}
            style={{ left: percent(positionOn(axis, tick)) }}
          >
            {labels[index]}
          </span>
        )
      })}
    </div>
  )
}

type GrowthPanelProps = {
  metric: GrowthMetric
  rows: readonly GrowthRow[]
  formats: GrowthFormats
  hasTitle?: boolean
  className?: string
}

export function GrowthPanel({
  metric,
  rows,
  formats,
  hasTitle = true,
  className,
}: GrowthPanelProps) {
  const titleId = useId()
  const axis = growthAxisOf(
    measuredGrowths(rows).flatMap((growth) => [growth.min, growth.median, growth.max]),
  )
  return (
    <figure aria-labelledby={titleId} className={`min-w-0 ${className ?? ''}`}>
      <figcaption className="space-y-0.5">
        <h4 id={titleId} className={hasTitle ? 'text-sm font-bold' : 'sr-only'}>
          {metric.title}
        </h4>
        <p className="text-xs leading-6 text-ink-muted">
          {metric.unit} per 100 users · lower is better ↓
        </p>
      </figcaption>
      <ul className="mt-1 divide-y divide-line border-b border-line">
        {rows.map((row) => (
          <GrowthRowView
            key={row.style.technology}
            row={row}
            axis={axis}
            growthFormat={formats.growth}
            formatEnd={formats.end}
          />
        ))}
      </ul>
      <div className="mt-1.5">
        <AxisLabels axis={axis} unit={metric.unit} />
      </div>
    </figure>
  )
}
