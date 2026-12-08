import type { Palette } from '../../palette/palette.ts'
import { Disclosure } from '../../ui/Disclosure.tsx'
import { useMediaQuery } from '../../ui/useMediaQuery.ts'
import type { DetailsColumn } from './internalsData.ts'
import { MarksKey } from './MarkGlyph.tsx'
import type { TotalsMetric, TotalsReader } from './totalsMetrics.ts'
import { marksShown, totalsView } from './totalsMetrics.ts'
import { TotalsBars } from './TotalsBars.tsx'
import { TotalsTable } from './TotalsTable.tsx'

function hasMissing(
  metrics: readonly TotalsMetric[],
  columns: readonly DetailsColumn[],
  reader: TotalsReader,
) {
  return metrics.some((metric) => columns.some((column) => reader(metric, column).value === null))
}

function Definitions({ metrics }: { metrics: readonly TotalsMetric[] }) {
  return (
    <Disclosure summary="What each total means">
      <dl className="grid max-w-prose gap-x-6 gap-y-2 pt-1 sm:grid-cols-[auto_minmax(0,1fr)]">
        {metrics.map((metric) => (
          <div key={metric.id} className="grid gap-0.5 sm:col-span-2 sm:grid-cols-subgrid">
            <dt className="font-medium">{metric.label}</dt>
            <dd className="text-ink-muted">{metric.note}</dd>
          </div>
        ))}
      </dl>
    </Disclosure>
  )
}

type TotalsProps = {
  columns: readonly DetailsColumn[]
  measuredColumns: readonly DetailsColumn[]
  palette: Palette
  scale: number
}

export function Totals({ columns, measuredColumns, palette, scale }: TotalsProps) {
  const isWide = useMediaQuery('wide')
  const { metrics, specs, reader } = totalsView(measuredColumns)
  const layoutProps = { columns, metrics, specs, reader, palette, scale }
  const isHeapExcluded = columns.some((column) => column.isHeapExcluded)
  const isAnyMissing = hasMissing(metrics, columns, reader)
  return (
    <div className="space-y-3">
      {isWide ? (
        <>
          <TotalsTable {...layoutProps} />
          <MarksKey marks={marksShown(metrics, columns, reader)} />
        </>
      ) : (
        <TotalsBars {...layoutProps} />
      )}
      {isAnyMissing || isHeapExcluded ? (
        <ul className="space-y-1 text-xs text-ink-muted">
          {isAnyMissing ? <li>A dash means the run has no such reading.</li> : null}
          {isHeapExcluded ? (
            <li>
              A heap reading far below the other runs of its cell is treated as a failed measurement
              and left out of the medians.
            </li>
          ) : null}
        </ul>
      ) : null}
      {isWide ? <Definitions metrics={metrics} /> : null}
    </div>
  )
}
