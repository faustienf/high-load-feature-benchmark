import { Fragment } from 'react'
import type { Palette } from '../../palette/palette.ts'
import { DataTable } from '../../ui/DataTable.tsx'
import type { DataColumn } from '../../ui/DataTable.tsx'
import type { DetailsColumn } from './internalsData.ts'
import { LibraryName } from '../../palette/LibraryName.tsx'
import { MarkedValue } from './MarkGlyph.tsx'
import type { TotalsColumnSpec, TotalsMetric, TotalsReader } from './totalsMetrics.ts'
import { metricsByIdOf } from './totalsMetrics.ts'

export type TotalsLayoutProps = {
  columns: readonly DetailsColumn[]
  metrics: readonly TotalsMetric[]
  specs: readonly TotalsColumnSpec[]
  reader: TotalsReader
  palette: Palette
  scale: number
}

type SpecValueProps = {
  spec: TotalsColumnSpec
  column: DetailsColumn
  metricsById: ReadonlyMap<string, TotalsMetric>
  reader: TotalsReader
}

export function SpecValue({ spec, column, metricsById, reader }: SpecValueProps) {
  const readings = spec.metrics.flatMap((id) => {
    const metric = metricsById.get(id)
    return metric === undefined ? [] : [{ id, ...reader(metric, column) }]
  })
  return (
    <span className="inline-flex items-center justify-end gap-1">
      {readings.map((reading, index) => (
        <Fragment key={reading.id}>
          {index > 0 ? <span className="text-ink-muted">/</span> : null}
          <MarkedValue mark={reading.mark} text={reading.text} />
        </Fragment>
      ))}
    </span>
  )
}

function SpecHeader({ spec }: { spec: TotalsColumnSpec }) {
  return spec.header.map((line) => (
    <span key={line} className="block">
      {line}
    </span>
  ))
}

export function TotalsTable({ columns, metrics, specs, reader, scale }: TotalsLayoutProps) {
  const metricsById = metricsByIdOf(metrics)
  const tableColumns: DataColumn<DetailsColumn>[] = [
    {
      id: 'library',
      header: 'Library',
      cell: (column) => <LibraryName technology={column.technology} />,
    },
    ...specs.map((spec): DataColumn<DetailsColumn> => ({
      id: spec.id,
      header: <SpecHeader spec={spec} />,
      align: 'end',
      cell: (column) => (
        <SpecValue spec={spec} column={column} metricsById={metricsById} reader={reader} />
      ),
    })),
  ]
  return (
    <DataTable
      caption={`Totals of one run per library at scale ${scale}`}
      columns={tableColumns}
      rows={columns}
      rowKey={(column) => column.technology}
      rowTechnology={(column) => column.technology}
    />
  )
}
