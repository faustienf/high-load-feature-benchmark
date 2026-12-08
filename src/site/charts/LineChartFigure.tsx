import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { TableToggle } from '../ui/TableToggle.tsx'
import { chartColumns } from './chartColumns.ts'
import type { ChartPoints } from './chartColumns.ts'
import { ChartReadout } from './ChartReadout.tsx'
import { ChartTable } from './ChartTable.tsx'
import type {
  ChartCategory,
  ChartSeries,
  LineChartLook,
  ReadoutTrigger,
  ValueAxis,
} from './chartTypes.ts'
import { describeLineChart } from './describeChart.ts'
import { LazyLineChart } from './LazyLineChart.tsx'

type LineChartFigureProps = {
  chartId: string
  title: string
  note: ReactNode
  axis: ValueAxis
  categories: readonly ChartCategory[]
  series: readonly ChartSeries[]
  passSeries: readonly ChartPoints[]
  look?: LineChartLook
  selectedIndex: number
  onSelectIndex: (index: number) => void
  hasSideReadout?: boolean
  readoutNote?: string
  className?: string
  children?: ReactNode
}

const plotLayouts = {
  stacked: 'space-y-3',
  side: 'space-y-3 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-4 lg:space-y-0',
} as const

export function LineChartFigure({
  chartId,
  title,
  note,
  axis,
  categories,
  series,
  passSeries,
  look,
  selectedIndex,
  onSelectIndex,
  hasSideReadout = false,
  readoutNote,
  className,
  children,
}: LineChartFigureProps) {
  const [isTable, setIsTable] = useState(false)
  const [isReadoutLive, setIsReadoutLive] = useState(true)
  const titleId = `${chartId}-title`
  const readoutId = useId()
  const columns = chartColumns(passSeries, axis.unit, categories.length)

  return (
    <figure aria-labelledby={titleId} className={`min-w-0 space-y-3 ${className ?? ''}`}>
      <figcaption className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <h3 id={titleId} className="font-semibold tracking-tight">
            {title}
          </h3>
          <p className="text-sm text-ink-muted">{note}</p>
        </div>
        <TableToggle isTable={isTable} onToggle={() => setIsTable(!isTable)} />
      </figcaption>
      {isTable ? (
        <ChartTable caption={title} categories={categories} series={series} columns={columns} />
      ) : (
        <div className={plotLayouts[hasSideReadout ? 'side' : 'stacked']}>
          <LazyLineChart
            chartId={chartId}
            title={title}
            description={describeLineChart(title, axis, categories, series, columns)}
            readoutId={readoutId}
            axis={axis}
            categories={categories}
            series={series}
            look={look}
            selectedIndex={selectedIndex}
            onSelectIndex={onSelectIndex}
            onReadoutTrigger={(trigger: ReadoutTrigger) => setIsReadoutLive(trigger === 'announce')}
            formatValueAt={(index, value) => columns(index).value(value)}
          />
          <ChartReadout
            id={readoutId}
            label={`${title} at the selected point`}
            category={categories[selectedIndex]}
            series={series}
            columns={columns}
            index={selectedIndex}
            isLive={isReadoutLive}
            valueNote={readoutNote}
          />
        </div>
      )}
      {children}
    </figure>
  )
}
