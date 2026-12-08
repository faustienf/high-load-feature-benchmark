import { useState } from 'react'
import type { ReactNode } from 'react'
import type { ChartPoints } from '../../charts/chartColumns.ts'
import type {
  ChartCategory,
  ChartSeries,
  LineChartLook,
  ValueAxis,
} from '../../charts/chartTypes.ts'
import { LineChartFigure } from '../../charts/LineChartFigure.tsx'
import { clampIndex } from '../../ui/clampIndex.ts'
import { useMediaQuery } from '../../ui/useMediaQuery.ts'
import { ViewSwitch } from '../../ui/ViewSwitch.tsx'
import { HowToRead } from '../HowToRead.tsx'
import type { MethodTarget } from '../MethodLink.tsx'

export type MetricChart<Id extends string = string> = {
  id: Id
  tab: string
  title: string
  note: string
  axis: ValueAxis
  series: readonly ChartSeries[]
  passSeries: readonly ChartPoints[]
  howToRead: string
  method?: MethodTarget
  look?: LineChartLook
  readoutNote?: string
  footnote?: string | null
  isWide?: boolean
}

type FigureProps = {
  idPrefix: string
  chart: MetricChart
  categories: readonly ChartCategory[]
  selectedIndex: number
  onSelectIndex: (index: number) => void
  hasSideReadout?: boolean
  className?: string
}

export function MetricFigure({
  idPrefix,
  chart,
  categories,
  selectedIndex,
  onSelectIndex,
  hasSideReadout,
  className,
}: FigureProps) {
  return (
    <LineChartFigure
      chartId={`${idPrefix}-${chart.id}`}
      title={chart.title}
      note={chart.note}
      axis={chart.axis}
      categories={categories}
      series={chart.series}
      passSeries={chart.passSeries}
      look={chart.look}
      selectedIndex={selectedIndex}
      onSelectIndex={onSelectIndex}
      hasSideReadout={hasSideReadout}
      readoutNote={chart.readoutNote}
      className={className}
    >
      {chart.footnote === null || chart.footnote === undefined ? null : (
        <p className="text-xs text-ink-muted">{chart.footnote}</p>
      )}
      <HowToRead method={chart.method}>
        <p>{chart.howToRead}</p>
      </HowToRead>
    </LineChartFigure>
  )
}

function shownIndex(chosen: number | null, fallback: number, count: number) {
  return clampIndex(chosen ?? fallback, count)
}

type MetricTabsProps<Id extends string> = {
  idPrefix: string
  switchLabel: string
  charts: readonly MetricChart<Id>[]
  categories: readonly ChartCategory[]
  defaultIndex?: number
  hasSideReadout?: boolean
  aside?: ReactNode
  leadOf?: (id: Id) => ReactNode
}

export function MetricTabs<Id extends string>({
  idPrefix,
  switchLabel,
  charts,
  categories,
  defaultIndex,
  hasSideReadout = false,
  aside,
  leadOf,
}: MetricTabsProps<Id>) {
  const [chosenId, setChosenId] = useState<Id | null>(null)
  const [chosenIndex, setChosenIndex] = useState<number | null>(null)
  const chart = charts.find((candidate) => candidate.id === chosenId) ?? charts[0]
  if (chart === undefined) return null
  const lead = leadOf === undefined ? null : leadOf(chart.id)
  const tabs = (
    <ViewSwitch
      label={switchLabel}
      options={charts.map((candidate) => ({ value: candidate.id, label: candidate.tab }))}
      value={chart.id}
      onChange={setChosenId}
    />
  )
  return (
    <div className="space-y-4">
      {aside === undefined ? (
        tabs
      ) : (
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="self-start">{aside}</div>
          <div className="min-w-0 md:flex-1">{tabs}</div>
        </div>
      )}
      {lead}
      <MetricFigure
        idPrefix={idPrefix}
        chart={chart}
        categories={categories}
        selectedIndex={shownIndex(
          chosenIndex,
          defaultIndex ?? categories.length - 1,
          categories.length,
        )}
        onSelectIndex={setChosenIndex}
        hasSideReadout={hasSideReadout}
        className={lead === null ? undefined : 'border-t border-line pt-6'}
      />
    </div>
  )
}

type GridCardProps = {
  idPrefix: string
  chart: MetricChart
  categories: readonly ChartCategory[]
}

function GridCard({ idPrefix, chart, categories }: GridCardProps) {
  const [chosenIndex, setChosenIndex] = useState<number | null>(null)
  const isWide = chart.isWide === true
  return (
    <MetricFigure
      idPrefix={idPrefix}
      chart={chart}
      categories={categories}
      selectedIndex={shownIndex(chosenIndex, categories.length - 1, categories.length)}
      onSelectIndex={setChosenIndex}
      hasSideReadout={isWide}
      className={`rounded-lg border border-line p-4 ${isWide ? 'col-span-2' : ''}`}
    />
  )
}

type MetricChartsProps<Id extends string> = {
  idPrefix: string
  switchLabel: string
  charts: readonly MetricChart<Id>[]
  categories: readonly ChartCategory[]
}

export function MetricCharts<Id extends string>(props: MetricChartsProps<Id>) {
  const isTwoColumns = useMediaQuery('twoColumns')
  if (!isTwoColumns) return <MetricTabs {...props} />
  const { idPrefix, charts, categories } = props
  return (
    <div className="grid grid-cols-2 gap-4">
      {charts.map((chart) => (
        <GridCard key={chart.id} idPrefix={idPrefix} chart={chart} categories={categories} />
      ))}
    </div>
  )
}
