import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { Panel } from '../ui/Panel.tsx'
import { Segmented } from '../ui/Segmented.tsx'
import { TableToggle } from '../ui/TableToggle.tsx'
import { useElementWidth } from '../ui/useElementWidth.ts'
import { useMediaQuery } from '../ui/useMediaQuery.ts'
import { chartColumns } from './chartColumns.ts'
import type { ChartPoints } from './chartColumns.ts'
import { ChartReadout } from './ChartReadout.tsx'
import { chartRoomOf } from './chartRoom.ts'
import { ChartTable } from './ChartTable.tsx'
import type { ChartCategory, ChartSeries, ChartLook, ValueAxis } from './chartTypes.ts'
import { describeChart } from './describeChart.ts'
import { DotChart } from './DotChart.tsx'
import { shownValueText } from './shownValueText.ts'

type ChartFigureProps = {
  chartId: string
  title: string
  heading?: ReactNode
  note: ReactNode
  axis: ValueAxis
  categories: readonly ChartCategory[]
  series: readonly ChartSeries[]
  passSeries: readonly ChartPoints[]
  look?: ChartLook
  selectedIndex: number
  onSelectIndex: (index: number) => void
  readoutNote?: ReactNode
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
  if (reservesSwitchRow) return <div aria-hidden="true" className="h-7.5" />
  return null
}

type ScaleSwitchProps = {
  title: string
  categories: readonly ChartCategory[]
  selectedIndex: number
  onPick: (index: number) => void
}

function ScaleSwitch({ title, categories, selectedIndex, onPick }: ScaleSwitchProps) {
  if (categories.length < 2) return null
  return (
    <Segmented
      label={`${title} app scale`}
      prefix="Scale"
      size="compact"
      options={categories.map(({ short }, index) => ({ value: index, label: short }))}
      value={selectedIndex}
      onChange={onPick}
    />
  )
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

export function ChartFigure({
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
  readoutNote,
  viewSwitch,
  reservesSwitchRow = false,
  children,
}: ChartFigureProps) {
  const isWide = useMediaQuery('wide')
  const [isTable, setIsTable] = useState(false)
  const readout = useReadoutLiveness(selectedIndex)
  const titleId = `${chartId}-title`
  const readoutId = useId()
  const columns = chartColumns(passSeries, axis.unit, categories.length)
  const [bodyRef, bodyRem] = useElementWidth<HTMLDivElement>('rem')
  const room = chartRoomOf(
    bodyRem,
    series.map(({ style }) => style.label),
  )
  const valueText = shownValueText(
    columns(selectedIndex).value,
    series.flatMap(({ points }) => points[selectedIndex]?.median ?? []),
    axis.unit,
  )

  function startPick() {
    readout.setIsLive(true)
  }

  function pickScale(index: number) {
    readout.markChartPick(index)
    onSelectIndex(index)
  }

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
        <div ref={bodyRef} className="space-y-3">
          <div className="min-w-0">
            <p className="flex justify-between gap-3 text-xs leading-6 text-ink-muted">
              <span>{note}</span>
              {room.hasGroupLabels ? (
                <span aria-hidden="true" className="shrink-0 font-bold text-accent">
                  {categories[selectedIndex]?.label}
                </span>
              ) : null}
            </p>
            <DotChart
              chartId={chartId}
              description={describeChart(title, axis, categories, series, columns, look)}
              readoutId={readoutId}
              axis={axis}
              categories={categories}
              series={series}
              look={look}
              room={room}
              selectedIndex={selectedIndex}
              onSelectIndex={pickScale}
              onPickStart={startPick}
              valueText={valueText}
            />
          </div>
          {room.hasGroupLabels ? null : (
            <ScaleSwitch
              title={title}
              categories={categories}
              selectedIndex={selectedIndex}
              onPick={(index) => {
                startPick()
                pickScale(index)
              }}
            />
          )}
          <div className={room.hasGroupLabels ? 'sr-only' : undefined}>
            <ChartReadout
              id={readoutId}
              category={categories[selectedIndex]}
              series={series}
              columns={columns}
              index={selectedIndex}
              isLive={readout.isLive}
              valueNote={readoutNote}
            />
          </div>
        </div>
      )}
      {children}
    </Panel>
  )
}
