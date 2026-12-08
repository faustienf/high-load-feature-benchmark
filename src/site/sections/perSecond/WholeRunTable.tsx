import type { DetailsRunPosition } from '../../../analysis/secondBySecond.ts'
import { catchUpSecondsOf } from '../../../analysis/secondBySecond.ts'
import type { RunSample } from '../../../results/passTypes.ts'
import { alignedFormatter } from '../../format/alignedFormat.ts'
import { Marker } from '../../palette/Marker.tsx'
import type { TechnologyStyle } from '../../palette/palette.ts'
import { DataTable } from '../../ui/DataTable.tsx'
import type { DataColumn } from '../../ui/DataTable.tsx'
import { perSecondMetrics } from './perSecondMetrics.ts'
import type { PerSecondMetric } from './perSecondMetrics.ts'

export type WholeRunRow = {
  style: TechnologyStyle
  samples: readonly RunSample[]
  position: DetailsRunPosition | null
}

type WholeRunTableProps = {
  caption: string
  rows: readonly WholeRunRow[]
  passSamples: readonly (readonly RunSample[])[]
  scheduleSeconds: number
}

function missing() {
  return <span className="text-ink-muted">—</span>
}

function figureColumn(
  metric: PerSecondMetric,
  passSamples: readonly (readonly RunSample[])[],
): DataColumn<WholeRunRow> {
  const format = alignedFormatter(
    passSamples.map((samples) => metric.wholeRun.of(samples)),
    metric.axis.unit,
  )
  return {
    id: metric.id,
    align: 'end',
    header: metric.wholeRun.label,
    cell: ({ samples }) => {
      const value = metric.wholeRun.of(samples)
      return value === null ? missing() : format(value)
    },
  }
}

function columnsOf(passSamples: readonly (readonly RunSample[])[], scheduleSeconds: number) {
  const columns: DataColumn<WholeRunRow>[] = [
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
    {
      id: 'run',
      header: 'Run',
      align: 'end',
      cell: ({ position }) =>
        position === null ? missing() : `${position.number} of ${position.count}`,
    },
    ...perSecondMetrics.map((metric) => figureColumn(metric, passSamples)),
    {
      id: 'catch-up',
      header: 'Catching up',
      align: 'end',
      cell: ({ samples }) => {
        const seconds = catchUpSecondsOf(samples, scheduleSeconds)
        return seconds === 0 ? missing() : `${seconds} s`
      },
    },
  ]
  return columns
}

export function WholeRunTable({ caption, rows, passSamples, scheduleSeconds }: WholeRunTableProps) {
  return (
    <DataTable
      caption={caption}
      columns={columnsOf(passSamples, scheduleSeconds)}
      rows={rows}
      rowKey={({ style }) => style.technology}
      rowTechnology={({ style }) => style.technology}
    />
  )
}
