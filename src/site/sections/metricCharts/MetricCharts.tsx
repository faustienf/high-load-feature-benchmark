import { useState } from 'react'
import type { ReactNode } from 'react'
import type { CurrentFactor } from '../../../analysis/scoringRules.ts'
import type { ChartPoints } from '../../charts/chartColumns.ts'
import type { ChartCategory, ChartSeries, ChartLook, ValueAxis } from '../../charts/chartTypes.ts'
import { ChartFigure } from '../../charts/ChartFigure.tsx'
import { clampIndex } from '../../ui/clampIndex.ts'
import { useMediaQuery } from '../../ui/useMediaQuery.ts'
import { ViewSwitch } from '../../ui/ViewSwitch.tsx'
import { FactorTerm } from '../heatmap/FactorSymbol.tsx'
import { HowToRead } from '../HowToRead.tsx'
import type { MethodTarget } from '../MethodLink.tsx'
import { DotStepLimit } from './ColumnsReading.tsx'

export type MetricChart<Id extends string = string> = {
  id: Id
  title: string
  tab: string
  note: ReactNode
  tableNote: string
  axis: ValueAxis
  series: readonly ChartSeries[]
  passSeries: readonly ChartPoints[]
  howToRead: ReactNode
  look?: ChartLook
  footnote?: string | null
  factor?: CurrentFactor
  method?: MethodTarget
}

type FigureProps = {
  idPrefix: string
  chart: MetricChart
  categories: readonly ChartCategory[]
  selectedIndex: number
  onSelectIndex: (index: number) => void
}

function MetricFigure({ idPrefix, chart, categories, selectedIndex, onSelectIndex }: FigureProps) {
  return (
    <ChartFigure
      chartId={`${idPrefix}-${chart.id}`}
      title={chart.title}
      heading={
        chart.factor === undefined ? (
          chart.title
        ) : (
          <FactorTerm factor={chart.factor} name={chart.title} />
        )
      }
      note={chart.note}
      tableNote={chart.tableNote}
      axis={chart.axis}
      categories={categories}
      series={chart.series}
      passSeries={chart.passSeries}
      look={chart.look}
      selectedIndex={selectedIndex}
      onSelectIndex={onSelectIndex}
    >
      {chart.footnote === null || chart.footnote === undefined ? null : (
        <p className="text-xs text-ink-muted">{chart.footnote}</p>
      )}
      <HowToRead method={chart.method}>
        {chart.howToRead}
        <DotStepLimit axisKind={chart.axis.kind} />
      </HowToRead>
    </ChartFigure>
  )
}

function TabLabel({ tab, factor }: Pick<MetricChart, 'tab' | 'factor'>) {
  if (factor === undefined) return tab
  return <FactorTerm factor={factor} name={tab} nameClassName="sr-only" />
}

function useChosenIndex(count: number) {
  const lastIndex = count - 1
  const [choice, setChoice] = useState<{ index: number | null; from: number }>({
    index: null,
    from: lastIndex,
  })
  if (choice.from !== lastIndex) setChoice({ index: null, from: lastIndex })
  const chosen = choice.from === lastIndex ? choice.index : null
  const select = (index: number) => setChoice({ index, from: lastIndex })
  return [clampIndex(chosen ?? lastIndex, count), select] as const
}

type MetricTabsProps<Id extends string> = {
  idPrefix: string
  switchLabel: string
  charts: readonly MetricChart<Id>[]
  categories: readonly ChartCategory[]
}

function MetricTabs<Id extends string>({
  idPrefix,
  switchLabel,
  charts,
  categories,
}: MetricTabsProps<Id>) {
  const [chosenId, setChosenId] = useState<Id | null>(null)
  const [selectedIndex, setSelectedIndex] = useChosenIndex(categories.length)
  const chart = charts.find((candidate) => candidate.id === chosenId) ?? charts[0]
  if (chart === undefined) return null
  return (
    <div className="space-y-3">
      <ViewSwitch
        label={switchLabel}
        options={charts.map((candidate) => ({
          value: candidate.id,
          label: <TabLabel tab={candidate.tab} factor={candidate.factor} />,
        }))}
        value={chart.id}
        onChange={setChosenId}
      />
      <MetricFigure
        idPrefix={idPrefix}
        chart={chart}
        categories={categories}
        selectedIndex={selectedIndex}
        onSelectIndex={setSelectedIndex}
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
  const [selectedIndex, setSelectedIndex] = useChosenIndex(categories.length)
  return (
    <MetricFigure
      idPrefix={idPrefix}
      chart={chart}
      categories={categories}
      selectedIndex={selectedIndex}
      onSelectIndex={setSelectedIndex}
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
    <div className="grid grid-cols-2 gap-x-8 gap-y-6">
      {charts.map((chart) => (
        <GridCard key={chart.id} idPrefix={idPrefix} chart={chart} categories={categories} />
      ))}
    </div>
  )
}
