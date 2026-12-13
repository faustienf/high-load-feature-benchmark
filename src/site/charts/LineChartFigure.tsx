import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { Panel } from '../ui/Panel.tsx'
import { TableToggle } from '../ui/TableToggle.tsx'
import { useMediaQuery } from '../ui/useMediaQuery.ts'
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
import { ChartPane } from './ChartPane.tsx'

type LineChartFigureProps = {
  chartId: string
  title: string
  heading?: ReactNode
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
  viewSwitch?: ReactNode
  reservesSwitchRow?: boolean
  children?: ReactNode
}

type BodySwitchRowProps = {
  viewSwitch: ReactNode
  reservesSwitchRow: boolean
}

function BodySwitchRow({ viewSwitch, reservesSwitchRow }: BodySwitchRowProps) {
  if (viewSwitch !== undefined) return <div>{viewSwitch}</div>
  if (reservesSwitchRow) return <div aria-hidden="true" className="h-8" />
  return null
}

function useReadoutLiveness(selectedIndex: number) {
  const [isLive, setIsLive] = useState(true)
  const [shownIndex, setShownIndex] = useState(selectedIndex)
  const [pickedIndex, setPickedIndex] = useState<number | null>(null)
  if (shownIndex !== selectedIndex) {
    setShownIndex(selectedIndex)
    setPickedIndex(null)
    if (pickedIndex !== selectedIndex) setIsLive(false)
  }
  return { isLive, setIsLive, markChartPick: setPickedIndex }
}

const plotLayouts = {
  stacked: 'space-y-3',
  side: 'space-y-3 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start lg:gap-4 lg:space-y-0',
} as const

export function LineChartFigure({
  chartId,
  title,
  heading = title,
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
  viewSwitch,
  reservesSwitchRow = false,
  children,
}: LineChartFigureProps) {
  const isWide = useMediaQuery('wide')
  const [isTable, setIsTable] = useState(false)
  const readout = useReadoutLiveness(selectedIndex)
  const titleId = `${chartId}-title`
  const readoutId = useId()
  const columns = chartColumns(passSeries, axis.unit, categories.length)

  return (
    <Panel
      as="figure"
      titleId={titleId}
      title={heading}
      headingLevel={3}
      actions={
        <>
          {isWide ? viewSwitch : null}
          <TableToggle isTable={isTable} onToggle={() => setIsTable(!isTable)} />
        </>
      }
      actionHeight="compact"
      bodyClassName="space-y-3 p-3"
    >
      {isWide ? null : (
        <BodySwitchRow viewSwitch={viewSwitch} reservesSwitchRow={reservesSwitchRow} />
      )}
      {isTable ? (
        <>
          <p className="text-xs leading-6 text-ink-muted">{note}</p>
          <ChartTable caption={title} categories={categories} series={series} columns={columns} />
          {look?.limitLines === undefined ? null : (
            <p className="text-xs leading-5 text-ink-muted">{look.limitLines.summary}</p>
          )}
        </>
      ) : (
        <div className={plotLayouts[hasSideReadout ? 'side' : 'stacked']}>
          <ChartPane note={note}>
            <LazyLineChart
              chartId={chartId}
              title={title}
              description={describeLineChart(title, axis, categories, series, columns, look)}
              readoutId={readoutId}
              axis={axis}
              categories={categories}
              series={series}
              look={look}
              selectedIndex={selectedIndex}
              onSelectIndex={(index) => {
                readout.markChartPick(index)
                onSelectIndex(index)
              }}
              onReadoutTrigger={(trigger: ReadoutTrigger) =>
                readout.setIsLive(trigger === 'announce')
              }
              formatValueAt={(index, value) => columns(index).value(value)}
            />
          </ChartPane>
          <ChartReadout
            id={readoutId}
            label={`${title} at the selected point`}
            category={categories[selectedIndex]}
            series={series}
            columns={columns}
            index={selectedIndex}
            isLive={readout.isLive}
            valueNote={readoutNote}
          />
        </div>
      )}
      {children}
    </Panel>
  )
}
